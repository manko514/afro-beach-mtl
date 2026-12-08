/**
 * Drawing the countdown flyer into a canvas, for the admin export tool.
 *
 * The hero slide draws the same picture as SVG. Both read their measurements
 * from `countdown-art.ts`, so an exported flyer and the one on the site cannot
 * drift apart. What differs here is only the output: a bitmap at whatever size
 * the destination wants, including a square, which the web page never needs.
 */

import {
  ART_H,
  ART_W,
  CREAM,
  DAY_LABEL_BASELINE,
  DAY_LABEL_SIZE,
  DAY_LABEL_TRACKING,
  EDGE_BOTTOM,
  EDGE_TOP,
  LABEL_BASELINE,
  LABEL_CENTRE,
  LABEL_SHADOW_Y,
  LABEL_SIZE,
  LABEL_TRACKING,
  NUMBER_BASELINE,
  NUMBER_CENTRE,
  NUMBER_SHADOW_Y,
  NUMBER_SIZE,
  NUMBER_STRETCH,
  SHADOW,
  TEAL,
  splitNumber,
} from './countdown-art';
import { countdownCopy } from './countdown';

export type ExportFormat = {
  id: string;
  name: string;
  /** What the file is for, shown beside the button. */
  note: string;
  width: number;
  height: number;
};

/*
  Instagram's landscape slot is 1.91:1 and the artwork is 16:9, so the
  landscape crop takes 21 pixels off the top and bottom — above the logo and
  below the dial bar, where there is nothing but sky and sand.

  The square is the one that cannot be cropped: at 1:1 a centre crop would cut
  the ends off the dial bar, which is the flyer's only call to action. So the
  square is not a crop. The artwork is fitted to the full width and the bands
  above and below are filled with the deep teal sampled from its own top and
  bottom edges, which continues the picture rather than framing it.
*/
export const EXPORT_FORMATS: ExportFormat[] = [
  { id: 'flyer', name: 'Flyer', note: 'The artwork at its native size.', width: ART_W, height: ART_H },
  { id: 'hi-res', name: 'High resolution', note: 'Twice native, for print and large screens.', width: ART_W * 2, height: ART_H * 2 },
  { id: 'ig-landscape', name: 'Instagram landscape', note: '1.91:1, the in-feed landscape slot.', width: 1080, height: 566 },
  { id: 'ig-square', name: 'Instagram square', note: '1:1, extended rather than cropped.', width: 1080, height: 1080 },
];

/** Where the artwork sits inside a given canvas, and how big. */
function placement(format: ExportFormat) {
  const scale = format.width / ART_W;
  const drawn = ART_H * scale;
  return { scale, drawn, top: (format.height - drawn) / 2 };
}

type DrawOptions = {
  plate: CanvasImageSource;
  days: number;
  /** The font family the browser actually resolved `--font-poster` to. */
  fontFamily: string;
};

/**
 * Paint one export. The canvas is resized to the format and everything is
 * drawn in artwork coordinates, scaled once, so no measurement is duplicated.
 */
export function drawCountdown(
  canvas: HTMLCanvasElement,
  format: ExportFormat,
  { plate, days, fontFamily }: DrawOptions,
): void {
  canvas.width = format.width;
  canvas.height = format.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const { scale, drawn, top } = placement(format);

  // Extend the picture into any band the artwork does not reach, using the
  // colours sampled from its own edges. At 1.91:1 there is no band; at 1:1
  // there are two, and this is what stops the square being a crop.
  if (top > 0.5) {
    const sky = ctx.createLinearGradient(0, 0, 0, top + 1);
    sky.addColorStop(0, 'rgb(3, 52, 62)');
    sky.addColorStop(1, EDGE_TOP);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, format.width, Math.ceil(top) + 1);

    const sand = ctx.createLinearGradient(0, top + drawn - 1, 0, format.height);
    sand.addColorStop(0, EDGE_BOTTOM);
    sand.addColorStop(1, 'rgb(0, 44, 54)');
    ctx.fillStyle = sand;
    ctx.fillRect(0, Math.floor(top + drawn) - 1, format.width, format.height);
  }

  ctx.drawImage(plate, 0, top, format.width, drawn);

  ctx.save();
  ctx.translate(0, top);
  ctx.scale(scale, scale);
  paintType(ctx, days, fontFamily);
  ctx.restore();
}

/** The type, in artwork coordinates. The caller has already scaled. */
function paintType(ctx: CanvasRenderingContext2D, days: number, fontFamily: string): void {
  const copy = countdownCopy(days);
  if (!copy) return;

  ctx.textBaseline = 'alphabetic';

  if (copy.number) {
    const { teal, cream } = splitNumber(copy.number);
    ctx.save();
    ctx.translate(NUMBER_CENTRE, 0);
    ctx.scale(NUMBER_STRETCH, 1);
    ctx.translate(-NUMBER_CENTRE, 0);
    ctx.font = `700 ${NUMBER_SIZE}px ${fontFamily}`;
    ctx.textAlign = 'left';
    const tealWidth = teal ? ctx.measureText(teal).width : 0;
    const left = NUMBER_CENTRE - (tealWidth + ctx.measureText(cream).width) / 2;

    // The shadow is a flat offset copy, not a blur — that is how the original
    // was drawn, and a blur would read as a different artwork.
    ctx.fillStyle = SHADOW;
    if (teal) ctx.fillText(teal, left, NUMBER_BASELINE + NUMBER_SHADOW_Y);
    ctx.fillText(cream, left + tealWidth, NUMBER_BASELINE + NUMBER_SHADOW_Y);

    if (teal) {
      ctx.fillStyle = TEAL;
      ctx.fillText(teal, left, NUMBER_BASELINE);
    }
    ctx.fillStyle = CREAM;
    ctx.fillText(cream, left + tealWidth, NUMBER_BASELINE);
    ctx.restore();
  }

  const size = copy.number ? LABEL_SIZE : DAY_LABEL_SIZE;
  const baseline = copy.number ? LABEL_BASELINE : DAY_LABEL_BASELINE;
  const tracking = copy.number ? LABEL_TRACKING : DAY_LABEL_TRACKING;
  ctx.save();
  ctx.font = `700 ${size}px ${fontFamily}`;
  ctx.textAlign = 'center';
  // letterSpacing is not in every lib.dom yet; the browsers we target have it.
  (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${tracking}px`;
  ctx.fillStyle = SHADOW;
  ctx.fillText(copy.label, LABEL_CENTRE, baseline + LABEL_SHADOW_Y);
  ctx.fillStyle = CREAM;
  ctx.fillText(copy.label, LABEL_CENTRE, baseline);
  ctx.restore();
}

/** `countdown-17-days-2026-12-08-ig-square.png`, so the files sort and explain themselves. */
export function exportFilename(days: number, isoDate: string, format: ExportFormat): string {
  const copy = countdownCopy(days);
  const stem = copy?.number ? `${copy.number}-${copy.label.toLowerCase().replace(/\s+/g, '-')}` : 'event-day';
  return `countdown-${stem}-${isoDate}-${format.id}.png`;
}
