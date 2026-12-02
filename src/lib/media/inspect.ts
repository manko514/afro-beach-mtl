import { createHash } from 'node:crypto';

/**
 * Looking at an uploaded file properly.
 *
 * The declared content type is whatever the browser chose to send, which means
 * it is whatever an attacker chose to send. So the type is decided here, from
 * the bytes, and a file whose header does not match anything we accept is
 * refused — not stored and quietly mislabelled.
 *
 * Dimensions are parsed from the header for the same reason, and because the
 * asset register asks for minimum pixel sizes: being able to tell the organiser
 * "this is 1600×900, the spec asks for at least 2400×1350" the moment they drop
 * the file in is worth sixty lines of byte-reading.
 */

export type MediaKind = 'image/jpeg' | 'image/png' | 'image/webp' | 'image/avif' | 'image/svg+xml' | 'application/pdf';

export type Inspection = {
  contentType: MediaKind;
  byteSize: number;
  width: number | null;
  height: number | null;
  checksum: string;
};

export class MediaRejected extends Error {
  readonly status = 422;
}

/** 8 MB. Large enough for a 2400px press photograph, small enough to refuse a video. */
export const MAX_BYTES = 8 * 1024 * 1024;

/** Vector and document types are only accepted where they make sense. */
const VECTOR_ONLY_CATEGORIES = new Set(['LOGO', 'SPONSOR']);
const DOCUMENT_CATEGORIES = new Set(['FLOOR_PLAN']);

function startsWith(bytes: Uint8Array, signature: number[], offset = 0): boolean {
  if (bytes.length < offset + signature.length) return false;
  return signature.every((byte, index) => bytes[offset + index] === byte);
}

function sniff(bytes: Uint8Array): MediaKind | null {
  // JPEG: FF D8 FF
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  // PNG: 89 'P' 'N' 'G' 0D 0A 1A 0A
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  // RIFF....WEBP
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)) {
    return 'image/webp';
  }
  // ....ftypavif — the brand sits at offset 8 of the ISO-BMFF box.
  if (startsWith(bytes, [0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x66], 4)) return 'image/avif';
  // %PDF-
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) return 'application/pdf';

  // SVG has no magic number. Look at the first few hundred bytes of text and
  // require an actual svg element, rather than trusting the extension.
  const head = Buffer.from(bytes.subarray(0, 1024)).toString('utf8').trimStart();
  if (/^<(\?xml[^>]*\?>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE[^>]*>\s*)?<?svg[\s>]/i.test(head) || /^<svg[\s>]/i.test(head)) {
    return 'image/svg+xml';
  }

  return null;
}

/** PNG stores width and height as big-endian 32-bit integers in the IHDR chunk. */
function pngSize(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 24) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

/**
 * JPEG keeps its dimensions in a start-of-frame marker, which can be anywhere
 * after the header depending on how many other segments precede it, so the
 * segment chain has to be walked.
 */
function jpegSize(bytes: Uint8Array): { width: number; height: number } | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 2;
  while (offset + 9 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = bytes[offset + 1]!;
    // SOF0–SOF15, excluding the four that are not frame headers.
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: view.getUint16(offset + 5), width: view.getUint16(offset + 7) };
    }
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    const length = view.getUint16(offset + 2);
    if (length < 2) return null;
    offset += 2 + length;
  }
  return null;
}

/** WebP comes in three flavours and each stores its size differently. */
function webpSize(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 30) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const format = Buffer.from(bytes.subarray(12, 16)).toString('ascii');

  if (format === 'VP8 ') {
    return { width: view.getUint16(26, true) & 0x3fff, height: view.getUint16(28, true) & 0x3fff };
  }
  if (format === 'VP8L') {
    const bits = view.getUint32(21, true);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  if (format === 'VP8X') {
    const width = 1 + (bytes[24]! | (bytes[25]! << 8) | (bytes[26]! << 16));
    const height = 1 + (bytes[27]! | (bytes[28]! << 8) | (bytes[29]! << 16));
    return { width, height };
  }
  return null;
}

/** SVG carries its size as attributes, which is as close as it gets to pixels. */
function svgSize(bytes: Uint8Array): { width: number; height: number } | null {
  const head = Buffer.from(bytes.subarray(0, 4096)).toString('utf8');
  const viewBox = /viewBox\s*=\s*["']\s*[-\d.]+[,\s]+[-\d.]+[,\s]+([\d.]+)[,\s]+([\d.]+)/i.exec(head);
  if (viewBox) {
    return { width: Math.round(Number(viewBox[1])), height: Math.round(Number(viewBox[2])) };
  }
  const width = /\bwidth\s*=\s*["']?([\d.]+)/i.exec(head);
  const height = /\bheight\s*=\s*["']?([\d.]+)/i.exec(head);
  if (width && height) return { width: Math.round(Number(width[1])), height: Math.round(Number(height[1])) };
  return null;
}

/**
 * Decides what a file is and refuses it if we will not serve it.
 *
 * `category` is the asset-register category, which decides whether a vector or
 * a PDF is sensible: a floor plan may be a PDF, a logo may be an SVG, and a
 * photograph of the venue may be neither.
 */
export function inspect(bytes: Uint8Array, category: string): Inspection {
  if (bytes.length === 0) throw new MediaRejected('That file is empty.');
  if (bytes.length > MAX_BYTES) {
    throw new MediaRejected(
      `That file is ${(bytes.length / 1024 / 1024).toFixed(1)} MB. The limit is ${MAX_BYTES / 1024 / 1024} MB — export it at a lower quality or a smaller size.`,
    );
  }

  const contentType = sniff(bytes);
  if (!contentType) {
    throw new MediaRejected(
      'That file is not a JPEG, PNG, WebP, AVIF, SVG or PDF. The name and the type the browser reported are ignored here — the file itself is what is checked.',
    );
  }

  if (contentType === 'image/svg+xml' && !VECTOR_ONLY_CATEGORIES.has(category)) {
    throw new MediaRejected('An SVG is only accepted for a logo or a partner mark. Supply a photograph as JPEG, PNG or WebP.');
  }
  if (contentType === 'application/pdf' && !DOCUMENT_CATEGORIES.has(category)) {
    throw new MediaRejected('A PDF is only accepted for the floor plan.');
  }

  const size =
    contentType === 'image/png'
      ? pngSize(bytes)
      : contentType === 'image/jpeg'
        ? jpegSize(bytes)
        : contentType === 'image/webp'
          ? webpSize(bytes)
          : contentType === 'image/svg+xml'
            ? svgSize(bytes)
            : null;

  return {
    contentType,
    byteSize: bytes.length,
    width: size?.width ?? null,
    height: size?.height ?? null,
    checksum: createHash('sha256').update(bytes).digest('hex'),
  };
}

/**
 * Reads the minimum pixel size out of a register entry's prose, so an upload
 * that is too small can say so. The specs are written for a person first —
 * "at least 2400x1350" — and this picks that up without a second field to keep
 * in step with the sentence.
 */
export function requiredDimensions(spec: string): { width: number; height: number | null } | null {
  const pair = /at least\s+(\d{3,5})\s*[x×]\s*(\d{3,5})/i.exec(spec);
  if (pair) return { width: Number(pair[1]), height: Number(pair[2]) };
  const single = /at least\s+(\d{3,5})px wide/i.exec(spec);
  if (single) return { width: Number(single[1]), height: null };
  return null;
}

/** A human sentence about whether the file meets the spec, or null if it does. */
export function dimensionWarning(
  inspection: Pick<Inspection, 'width' | 'height'>,
  spec: string,
): string | null {
  const required = requiredDimensions(spec);
  if (!required || inspection.width === null) return null;

  const tooNarrow = inspection.width < required.width;
  const tooShort = required.height !== null && inspection.height !== null && inspection.height < required.height;
  if (!tooNarrow && !tooShort) return null;

  const have = inspection.height === null ? `${inspection.width}px wide` : `${inspection.width}×${inspection.height}`;
  const want = required.height === null ? `${required.width}px wide` : `${required.width}×${required.height}`;
  return `This file is ${have}; the register asks for at least ${want}. It will be stored, but it may look soft on a large screen.`;
}
