/**
 * Softens named rectangles in an image until any lettering in them is gone.
 *
 *   node scripts/dev/_blur.mjs <in> <out> <rects.json>
 *
 * Each rect is [left, top, width, height] in pixels of the source.
 *
 * Two details make the difference between this and a censor box. The region
 * is pixelated a little before it is blurred, because a gaussian alone can
 * leave a readable ghost of large lettering; and the patch is composited
 * through a feathered mask, so it falls off into the sharp image around it
 * rather than ending on a straight line. The result reads as a shallow depth
 * of field, which is what a photograph of a crowded ice bucket would have
 * anyway.
 */
import sharp from 'sharp';
import { readFileSync } from 'node:fs';

const [input, output, rectsFile] = process.argv.slice(2);
const rects = JSON.parse(readFileSync(rectsFile, 'utf8'));

const base = sharp(input);
const { width: W, height: H } = await base.metadata();
const source = await base.png().toBuffer();

/**
 * A mask whose ALPHA runs from opaque at the centre to clear at the rim.
 *
 * Two things matter here. The alpha is what does the work: `dest-in`
 * composites against the mask's alpha and ignores its colour, so a mask that
 * is merely white-on-black leaves the patch fully opaque and the blur ends on
 * a hard line. And the shape is an ellipse rather than a rectangle, because a
 * soft-edged rectangle still reads as a redaction box; an ellipse reads as a
 * lens that happens to be out of focus there.
 */
async function featherMask(width, height, feather) {
  // A rounded rectangle, not an ellipse and not a box. An ellipse inscribed
  // in a wide, flat region leaves the ends of the lettering outside its
  // opaque core, and the words come back; a hard rectangle covers everything
  // but reads as a redaction. Rounded corners the size of the feather give
  // full coverage with an edge that still looks like a lens.
  const inset = feather * 0.35;
  const w = Math.max(2, width - inset * 2);
  const h = Math.max(2, height - inset * 2);
  const r = Math.min(w, h) / 2.4;
  const svg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
      `<rect x="${inset}" y="${inset}" width="${w}" height="${h}" rx="${r}" ry="${r}" fill="#ffffff"/></svg>`,
  );
  return sharp(svg).blur(Math.max(1, feather / 2.2)).png().toBuffer();
}

const layers = [];
for (const [l, t, w, h] of rects) {
  // The rect names the lettering. The patch is grown by the feather on every
  // side, so the fully opaque core still covers that lettering and only the
  // grown margin fades — otherwise the falloff lands on the words themselves
  // and they come back.
  const pad = Math.max(12, Math.round(Math.min(w, h) * 0.45));
  const left = Math.max(0, Math.round(l) - pad);
  const top = Math.max(0, Math.round(t) - pad);
  const width = Math.min(Math.round(w) + pad * 2 - (Math.max(0, pad - Math.round(l))), W - left);
  const height = Math.min(Math.round(h) + pad * 2 - (Math.max(0, pad - Math.round(t))), H - top);
  if (width < 8 || height < 8) throw new Error(`degenerate rect ${[l, t, w, h]}`);

  const short = Math.min(width, height);
  const cells = Math.max(3, Math.round(short / 7));
  const blurred = await sharp(source)
    .extract({ left, top, width, height })
    .resize(Math.max(3, Math.round((width / height) * cells)), cells, { fit: 'fill' })
    .resize(width, height, { fit: 'fill', kernel: 'cubic' })
    .blur(Math.max(5, short / 5))
    .ensureAlpha()
    .png()
    .toBuffer();

  const feather = Math.max(8, pad);
  const patch = await sharp(blurred)
    .composite([{ input: await featherMask(width, height, feather), blend: 'dest-in' }])
    .png()
    .toBuffer();

  layers.push({ input: patch, left, top });
}

await sharp(source).composite(layers).webp({ quality: 90 }).toFile(output);
console.log(`${output}: ${rects.length} regions softened`);
