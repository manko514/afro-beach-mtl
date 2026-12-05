/**
 * Erases the lettering in named rectangles without blurring anything.
 *
 *   node scripts/dev/erase-regions.mjs <in> <out.webp> <rects.json>
 *
 * Each rect is [left, top, width, height] in pixels of the source.
 *
 * The fill is a vertical interpolation: for every column of a rectangle the
 * pixel immediately above it and the pixel immediately below it are read, and
 * the column between them is run from one to the other. On a bottle or a can
 * — a cylinder, lit from one side — that reproduces the horizontal shading
 * and the highlight exactly, because each column keeps its own colour, and it
 * meets the untouched image at the top and bottom with no seam at all. What
 * it does not reproduce is lettering, which is the point.
 *
 * A little grain goes back on top, because a perfectly smooth gradient in the
 * middle of a photograph reads as a patch, and the left and right edges are
 * blended over a few pixels so the column either side of the rectangle does
 * not step.
 */
import sharp from 'sharp';
import { readFileSync } from 'node:fs';

const [input, output, rectsFile] = process.argv.slice(2);
const rects = JSON.parse(readFileSync(rectsFile, 'utf8'));

const image = sharp(input).removeAlpha();
const { data, info } = await image.raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H, channels: C } = info;
const at = (x, y) => (y * W + x) * C;

/** Deterministic grain, so re-running the script gives the same file. */
let seed = 20261204;
const noise = () => {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return ((seed % 2001) / 1000 - 1) * 2.5;
};

const EDGE = 5;

for (const [rl, rt, rw, rh] of rects) {
  const pad = 4;
  const left = Math.max(1, Math.round(rl) - pad);
  const top = Math.max(1, Math.round(rt) - pad);
  const right = Math.min(W - 2, Math.round(rl + rw) + pad);
  const bottom = Math.min(H - 2, Math.round(rt + rh) + pad);
  const h = bottom - top + 1;

  /** Median of three rows, so one stray speck cannot streak a whole column. */
  const anchor = (x, y, step) => {
    const out = [];
    for (let c = 0; c < C; c += 1) {
      const samples = [0, 1, 2]
        .map((n) => {
          const yy = Math.max(0, Math.min(H - 1, y + n * step));
          return data[at(x, yy) + c];
        })
        .sort((a, b) => a - b);
      out.push(samples[1]);
    }
    return out;
  };

  for (let x = left; x <= right; x += 1) {
    const above = anchor(x, top - 1, -1);
    const below = anchor(x, bottom + 1, 1);
    // How much of the fill to apply: full in the middle, tapering over EDGE
    // pixels at each end so the rectangle has no vertical seam.
    const fromLeft = x - left;
    const fromRight = right - x;
    const strength = Math.min(1, Math.min(fromLeft, fromRight) / EDGE);

    for (let y = top; y <= bottom; y += 1) {
      const t = (y - top + 1) / (h + 1);
      const target = at(x, y);
      const grain = noise();
      for (let c = 0; c < C; c += 1) {
        const filled = above[c] * (1 - t) + below[c] * t + grain;
        const value = data[target + c] * (1 - strength) + filled * strength;
        data[target + c] = Math.max(0, Math.min(255, Math.round(value)));
      }
    }
  }
}

await sharp(data, { raw: { width: W, height: H, channels: C } }).webp({ quality: 92 }).toFile(output);
console.log(`${output}: ${rects.length} regions erased`);
