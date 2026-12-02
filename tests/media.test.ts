import { deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import {
  MAX_BYTES,
  MediaRejected,
  dimensionWarning,
  inspect,
  requiredDimensions,
} from '@/lib/media/inspect';

/**
 * Upload inspection.
 *
 * The thing these tests are really protecting is the rule that the bytes decide
 * what a file is. Everything a browser tells us about an upload — the name, the
 * extension, the content type — is attacker-controlled, so the cases that
 * matter most here are the ones where a file lies about itself.
 */

// --------------------------------------------------------------- builders

function png(width = 8, height = 8): Uint8Array {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 2;

  const chunk = (type: string, data: Buffer) => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    // The CRC is not checked by the inspector, so a placeholder is honest here.
    return Buffer.concat([length, Buffer.from(type, 'ascii'), data, Buffer.alloc(4)]);
  };

  return new Uint8Array(
    Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      chunk('IHDR', header),
      chunk('IDAT', deflateSync(Buffer.alloc((width * 3 + 1) * height))),
      chunk('IEND', Buffer.alloc(0)),
    ]),
  );
}

/** A minimal JPEG: SOI, an APP0 segment to skip over, then a SOF0 frame. */
function jpeg(width = 1600, height = 900): Uint8Array {
  const app0 = Buffer.alloc(18);
  app0.writeUInt16BE(0xffe0, 0);
  app0.writeUInt16BE(16, 2);
  app0.write('JFIF\0', 4, 'ascii');

  const sof0 = Buffer.alloc(11);
  sof0.writeUInt16BE(0xffc0, 0);
  sof0.writeUInt16BE(9, 2);
  sof0[4] = 8;
  sof0.writeUInt16BE(height, 5);
  sof0.writeUInt16BE(width, 7);

  return new Uint8Array(Buffer.concat([Buffer.from([0xff, 0xd8]), app0, sof0, Buffer.from([0xff, 0xd9])]));
}

function webpLossy(width = 640, height = 480): Uint8Array {
  const buffer = Buffer.alloc(40);
  buffer.write('RIFF', 0, 'ascii');
  buffer.writeUInt32LE(32, 4);
  buffer.write('WEBP', 8, 'ascii');
  buffer.write('VP8 ', 12, 'ascii');
  buffer.writeUInt16LE(width, 26);
  buffer.writeUInt16LE(height, 28);
  return new Uint8Array(buffer);
}

function svg(body = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 200"></svg>'): Uint8Array {
  return new Uint8Array(Buffer.from(body, 'utf8'));
}

// --------------------------------------------------------------- tests

describe('deciding what a file is', () => {
  it('recognises a PNG and reads its size from the IHDR chunk', () => {
    const result = inspect(png(2400, 1350), 'VENUE');
    expect(result.contentType).toBe('image/png');
    expect(result.width).toBe(2400);
    expect(result.height).toBe(1350);
  });

  it('walks a JPEG’s segments to find the frame header', () => {
    const result = inspect(jpeg(1600, 900), 'VENUE');
    expect(result.contentType).toBe('image/jpeg');
    expect(result.width).toBe(1600);
    expect(result.height).toBe(900);
  });

  it('recognises a lossy WebP', () => {
    const result = inspect(webpLossy(640, 480), 'VENUE');
    expect(result.contentType).toBe('image/webp');
    expect(result.width).toBe(640);
    expect(result.height).toBe(480);
  });

  it('takes an SVG’s size from its viewBox', () => {
    const result = inspect(svg(), 'LOGO');
    expect(result.contentType).toBe('image/svg+xml');
    expect(result.width).toBe(600);
    expect(result.height).toBe(200);
  });

  it('hashes the bytes, and a different file hashes differently', () => {
    const a = inspect(png(8, 8), 'VENUE');
    const b = inspect(png(16, 16), 'VENUE');
    expect(a.checksum).toMatch(/^[0-9a-f]{64}$/);
    expect(a.checksum).not.toBe(b.checksum);
    expect(inspect(png(8, 8), 'VENUE').checksum).toBe(a.checksum);
  });
});

describe('files that lie about themselves', () => {
  it('refuses a shell script however it is named', () => {
    const script = new Uint8Array(Buffer.from('#!/bin/sh\nrm -rf /\n'));
    expect(() => inspect(script, 'VENUE')).toThrow(MediaRejected);
  });

  it('refuses an HTML document dressed as an image', () => {
    const html = new Uint8Array(Buffer.from('<html><script>alert(1)</script></html>'));
    expect(() => inspect(html, 'LOGO')).toThrow(MediaRejected);
  });

  it('refuses a PNG header with nothing behind it only if it is truncated past reading', () => {
    // A PNG signature alone still reads as a PNG; what matters is that we do
    // not crash on it and do not claim a size we could not read.
    const stub = new Uint8Array(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    const result = inspect(stub, 'VENUE');
    expect(result.contentType).toBe('image/png');
    expect(result.width).toBeNull();
  });

  it('refuses an empty file', () => {
    expect(() => inspect(new Uint8Array(0), 'VENUE')).toThrow(/empty/);
  });

  it('refuses a file over the size limit', () => {
    const huge = new Uint8Array(MAX_BYTES + 1);
    huge.set([0xff, 0xd8, 0xff]);
    expect(() => inspect(huge, 'VENUE')).toThrow(/limit/);
  });
});

describe('what each kind of asset may be', () => {
  it('accepts an SVG for a logo but not for a photograph', () => {
    // The precondition: this exact file is accepted somewhere, so the refusal
    // below is about the category and not about the file being malformed.
    expect(inspect(svg(), 'LOGO').contentType).toBe('image/svg+xml');
    expect(() => inspect(svg(), 'VENUE')).toThrow(/only accepted for a logo/);
    expect(() => inspect(svg(), 'ARTIST')).toThrow(/only accepted for a logo/);
  });

  it('accepts a PDF for the floor plan but not for anything else', () => {
    const pdf = new Uint8Array(Buffer.from('%PDF-1.7\n%âãÏÓ\n', 'latin1'));
    expect(inspect(pdf, 'FLOOR_PLAN').contentType).toBe('application/pdf');
    expect(() => inspect(pdf, 'VENUE')).toThrow(/only accepted for the floor plan/);
  });

  it('accepts a photograph for every category', () => {
    for (const category of ['VENUE', 'ARTIST', 'BOTTLE_SERVICE', 'LOGO', 'SPONSOR', 'FLOOR_PLAN']) {
      expect(inspect(jpeg(), category).contentType).toBe('image/jpeg');
    }
  });
});

describe('checking a file against the register’s specification', () => {
  it('reads a minimum size out of the prose', () => {
    expect(requiredDimensions('Alora Beach Resort, landscape, at least 2400x1350. Beachfront…')).toEqual({
      width: 2400,
      height: 1350,
    });
    expect(requiredDimensions('Portrait orientation, at least 1200x1500, with permission.')).toEqual({
      width: 1200,
      height: 1500,
    });
    expect(requiredDimensions('Landscape, at least 1600px wide.')).toEqual({ width: 1600, height: null });
    expect(requiredDimensions('A logo, SVG preferred.')).toBeNull();
  });

  it('warns when the file is smaller than asked for', () => {
    const warning = dimensionWarning({ width: 1200, height: 675 }, 'at least 2400x1350');
    expect(warning).toContain('1200×675');
    expect(warning).toContain('2400×1350');
  });

  it('says nothing when the file meets or exceeds the specification', () => {
    expect(dimensionWarning({ width: 2400, height: 1350 }, 'at least 2400x1350')).toBeNull();
    expect(dimensionWarning({ width: 4000, height: 3000 }, 'at least 2400x1350')).toBeNull();
    expect(dimensionWarning({ width: 1600, height: 900 }, 'at least 1600px wide')).toBeNull();
  });

  it('says nothing when there is no size to compare', () => {
    expect(dimensionWarning({ width: null, height: null }, 'at least 2400x1350')).toBeNull();
    expect(dimensionWarning({ width: 100, height: 100 }, 'SVG preferred')).toBeNull();
  });
});
