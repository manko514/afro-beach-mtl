/**
 * Crops an image to a 4:5 portrait for an artist card.
 *
 * Supplied artwork is usually a landscape flyer, and an artist card is a
 * portrait frame. Letting CSS crop it leaves whatever happens to be beside the
 * person in shot — on the Ogee flyer, half a telephone number. So the file is
 * cut once, deliberately, around the person.
 *
 *   node --import tsx scripts/dev/crop-image.ts <in> <out> <left> <top> <width> <height>
 */
import sharp from 'sharp';

const [input, output, left, top, width, height] = process.argv.slice(2);
if (!input || !output) throw new Error('Usage: crop-image.ts <in> <out> <left> <top> <width> <height>');

const region = {
  left: Number(left),
  top: Number(top),
  width: Number(width),
  height: Number(height),
};

const meta = await sharp(input).metadata();
await sharp(input).extract(region).webp({ quality: 88 }).toFile(output);
const out = await sharp(output).metadata();

console.log(
  `${meta.width}x${meta.height} → ${out.width}x${out.height} ` +
    `(ratio ${(out.width! / out.height!).toFixed(2)}) → ${output}`,
);
