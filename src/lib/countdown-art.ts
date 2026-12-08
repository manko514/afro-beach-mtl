/**
 * The measurements of the countdown flyer, in the flyer's own pixels.
 *
 * These live apart from the component because two different renderers draw the
 * same picture: the hero slide draws it as SVG over the plate, and the admin
 * export tool draws it into a canvas at whatever size Instagram wants. If the
 * numbers were written out twice the two would drift, and the exported flyer
 * would stop matching the one on the site.
 *
 * Every value was measured off the supplied artwork
 * (`public/media/countdown-20-days-2026-12-04.png`) by isolating its two ink
 * colours, not chosen by eye.
 */

/** The artwork's native size. Every coordinate in this file is in these units. */
export const ART_W = 1672;
export const ART_H = 941;

/*
  Sampled from the flyer: the teal digit is rgb(46, 220, 216) and the cream one
  rgb(248, 238, 214). The drop shadow is the artwork's deep navy, offset
  straight down with no blur, which is how the original was drawn.
*/
export const TEAL = '#2edcd8';
export const CREAM = '#f8eed6';
export const SHADOW = '#042a38';

/*
  The "20" occupied x 560-1100, y 221-557: 540 wide, 336 tall, centred on
  x 830, on a baseline at y 555. Poppins caps at 0.70 em, so 444 reproduces the
  330-pixel cap of the flat-topped digit.

  Its digits are the one thing that does not match. The artwork's face is 6.8%
  wider per unit of height (540/330 against Poppins' 548/358), and the
  original's two digits touch, so the width cannot be made up with tracking
  without opening a gap the original does not have. A 1.062 horizontal scale
  about the centre fixes width and pairing together, and is not detectable by
  eye on a geometric sans.
*/
export const NUMBER_BASELINE = 555;
export const NUMBER_SIZE = 444;
export const NUMBER_CENTRE = 830;
export const NUMBER_STRETCH = 1.062;
export const NUMBER_SHADOW_Y = 12;

/*
  "DAYS TO GO" occupied x 611-1065, 49 tall, on a baseline at y 615, centred on
  x 838. 70px gives the 49-pixel cap; 454 of ink across ten characters needs a
  shade more tracking than the default.
*/
export const LABEL_BASELINE = 615;
export const LABEL_CENTRE = 838;
export const LABEL_SIZE = 70;
export const LABEL_TRACKING = 3.2;
export const LABEL_SHADOW_Y = 6;

/* On the day itself there is no number, so the words take the number's place. */
export const DAY_LABEL_BASELINE = 500;
export const DAY_LABEL_SIZE = 104;
export const DAY_LABEL_TRACKING = 1;

/*
  The dial bar across the foot of the artwork, measured the same way. On the
  site this is the only part of the picture that does anything when clicked.
*/
export const DIAL_BAR = { x: 160, y: 778, w: 1352, h: 108 };

/** The deep teal at the top and bottom edges, for extending the picture. */
export const EDGE_TOP = 'rgb(6, 93, 106)';
export const EDGE_BOTTOM = 'rgb(1, 79, 94)';

/**
 * How the number is coloured: everything but the last digit teal, the last
 * digit cream. "20" was teal-then-cream, "17" reads the same way, and a single
 * digit is simply cream — so the treatment survives the whole count down.
 */
export function splitNumber(digits: string): { teal: string; cream: string } {
  return { teal: digits.length > 1 ? digits.slice(0, -1) : '', cream: digits.slice(-1) };
}
