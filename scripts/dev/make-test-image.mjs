/** Development only: writes a synthetic PNG for testing the upload path. */
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { crc32 } from 'node:zlib';

const width = Number(process.argv[2] ?? 1200);
const height = Number(process.argv[3] ?? 675);
const out = process.argv[4] ?? 'test-image.png';

const raw = Buffer.alloc((width * 3 + 1) * height);
let p = 0;
for (let y = 0; y < height; y += 1) {
  raw[p++] = 0; // filter: none
  for (let x = 0; x < width; x += 1) {
    const checker = ((x >> 5) + (y >> 5)) % 2 === 0;
    raw[p++] = checker ? 0x11 : 0xc5;
    raw[p++] = checker ? 0x11 : 0xb2;
    raw[p++] = checker ? 0x11 : 0x94;
  }
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body) >>> 0);
  return Buffer.concat([length, body, crc]);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(width, 0);
ihdr.writeUInt32BE(height, 4);
ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

writeFileSync(out, Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
]));
console.log(`${out}: ${width}x${height}`);
