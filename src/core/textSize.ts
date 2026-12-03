// UIKit's body sizes, extra small to the largest accessibility size: the scale Android's font scale is matched against.
const body = [14, 15, 16, 17, 19, 21, 23, 28, 33, 40, 47, 53];
/** Large, the default text size, as an index into these tables. */
export const large = 3;

/**
 * The iOS text size nearest Android's font scale, as an index from extra small (0) through Large (3) to the largest
 * accessibility size (11), for components that size their text from iOS's Dynamic Type tables.
 */
export const textCategory = (fontScale: number) => {
  const want = body[large] * fontScale;
  return body.reduce((best, size, index) => (Math.abs(size - want) < Math.abs(body[best] - want) ? index : best), 0);
};

// UIKit's body text size and line height at each of those sizes.
// prettier-ignore
export const bodyType: [number, number][] = [
  [14, 19], [15, 20], [16, 21], [17, 22], [19, 24], [21, 26], [23, 29], [28, 34], [33, 40], [40, 48], [47, 56], [53, 62],
];

// UIKit's subheadline size at each text size (iOS 27.2: a small button's label, read from its height at every size).
export const subheadline = [12, 13, 14, 15, 17, 19, 21, 25, 30, 36, 42, 49];

// UIKit's title3 size at each text size (iOS 27.2: ContentUnavailableView's title and description, by their widths).
export const title3 = [17, 18, 19, 20, 22, 24, 26, 31, 37, 43, 49, 55];

// UIKit's text styles at the Large size, and the body's other sizes: each font size with the line UIKit gives it.
// prettier-ignore
const leading: [number, number][] = [
  [11, 13], [12, 16], [13, 18], [14, 19], [15, 20], [16, 21], [17, 22], [19, 24], [20, 25], [21, 26], [22, 28], [23, 29],
  [28, 34], [33, 40], [34, 41], [40, 48], [47, 56], [53, 62],
];

/**
 * The line UIKit gives the system font at a size, for text an app sizes itself (iOS 27.2: a field at 22 is 28 a line,
 * its row 58): from the table, between two sizes in proportion, and past its ends at the nearest end's ratio.
 */
export const lineHeightFor = (size: number) => {
  const first = leading[0];
  const last = leading[leading.length - 1];
  if (size <= first[0]) return (size * first[1]) / first[0];
  if (size >= last[0]) return (size * last[1]) / last[0];
  const above = leading.findIndex(([at]) => at >= size);
  const [lowSize, lowLine] = leading[above - 1];
  const [highSize, highLine] = leading[above];
  return lowLine + ((size - lowSize) / (highSize - lowSize)) * (highLine - lowLine);
};
