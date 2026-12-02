import { Platform, type TextStyle } from 'react-native';

/** SwiftUI's text styles (`Font.TextStyle`). */
export type LucentTextStyle =
  | 'largeTitle'
  | 'title'
  | 'title2'
  | 'title3'
  | 'headline'
  | 'subheadline'
  | 'body'
  | 'callout'
  | 'footnote'
  | 'caption'
  | 'caption2';

/**
 * The typeface Lucent's text draws in, set on `LucentProvider`:
 * - `'system'`: the platform's own, SF on iOS and Roboto on Android.
 * - a family name the app has loaded (with expo-font, or bundled natively), its weights picked by `fontWeight`: on iOS
 *   any installed family, on Android one with a face per weight (expo-font's `fontDefinitions`, Android 10 and up) or a
 *   system family such as `'serif'`.
 * - one family per weight, as expo-font loads static files: `{ regular, medium, semibold, bold }`, the missing ones
 *   falling back to the nearest given.
 *
 * Unset, iOS draws SF and Android draws Inter, which Lucent bundles: SF's licence keeps it to Apple's platforms.
 */
export type LucentTypeface = 'system' | string | LucentTypefaceFaces;

export interface LucentTypefaceFaces {
  regular: string;
  medium?: string;
  semibold?: string;
  bold?: string;
}

/** What a font resolves to, to spread into a `Text` style after its size. */
export interface LucentFontStyle {
  fontFamily?: string;
  fontWeight?: '400' | '500' | '600' | '700';
  letterSpacing?: number;
  includeFontPadding?: boolean;
}

type Weight = 400 | 500 | 600 | 700;

// UIKit's text styles at the default (Large) text size: size, line height and weight.
export const textStyles: Record<LucentTextStyle, { fontSize: number; lineHeight: number; fontWeight: Weight }> = {
  largeTitle: { fontSize: 34, lineHeight: 41, fontWeight: 400 },
  title: { fontSize: 28, lineHeight: 34, fontWeight: 400 },
  title2: { fontSize: 22, lineHeight: 28, fontWeight: 400 },
  title3: { fontSize: 20, lineHeight: 25, fontWeight: 400 },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: 600 },
  body: { fontSize: 17, lineHeight: 22, fontWeight: 400 },
  callout: { fontSize: 16, lineHeight: 21, fontWeight: 400 },
  subheadline: { fontSize: 15, lineHeight: 20, fontWeight: 400 },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: 400 },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: 400 },
  caption2: { fontSize: 11, lineHeight: 13, fontWeight: 400 },
};

// SF Pro's tracking by size, in points (Apple's HIG, iOS): text sizes tighten up to 20pt, where SF switches to its
// Display cut.
// prettier-ignore
const sfTracking: [number, number][] = [
  [6, 0.24], [7, 0.23], [8, 0.21], [9, 0.17], [10, 0.12], [11, 0.06], [12, 0], [13, -0.08], [14, -0.15], [15, -0.23],
  [16, -0.31], [17, -0.43], [18, -0.44], [19, -0.45], [20, -0.45],
];

// Where Inter's Display cut takes over, as SF Pro Display does at 20pt.
export const displayFrom = 20;

// Measured against SF on iOS 27.2 (ink widths of the same words, iPhone 18 Pro Max against a Pixel 9 Pro): Inter with
// SF's tracking lands within 0.6% of SF from 11 to 17pt in regular and medium, and −2.1% to +1.1% in semibold by the
// word. Inter Display untracked lands within −1% to +1.6% from 20 to 34pt, where SF tracks loosely and Inter's text
// cut, tracked as SF, runs 6–11% wide.

const trackingAt = (size: number) => {
  if (size <= sfTracking[0][0]) return sfTracking[0][1];
  const last = sfTracking[sfTracking.length - 1];
  if (size >= last[0]) return last[1];
  const above = sfTracking.findIndex(([at]) => at >= size);
  const [lowSize, low] = sfTracking[above - 1];
  const [highSize, high] = sfTracking[above];
  return low + ((size - lowSize) / (highSize - lowSize)) * (high - low);
};

export const weightOf = (weight: TextStyle['fontWeight'] | number | undefined): Weight => {
  const value = weight === 'bold' ? 700 : weight === 'normal' || weight === undefined ? 400 : Number(weight);
  if (!Number.isFinite(value) || value < 450) return 400;
  if (value < 550) return 500;
  if (value < 650) return 600;
  return 700;
};

// The cuts Lucent bundles (theme/fonts.android.ts): Inter's text and Display cuts, regular to bold.
const interFamily = (size: number, weight: Weight) => {
  if (size >= displayFrom) return { family: `Lucent-InterDisplay-${weight}`, tracking: 0 };
  return { family: `Lucent-Inter-${weight}`, tracking: trackingAt(size) };
};

const faceFor = (faces: LucentTypefaceFaces, weight: Weight) => {
  const order: Record<Weight, (keyof LucentTypefaceFaces)[]> = {
    400: ['regular', 'medium', 'semibold', 'bold'],
    500: ['medium', 'regular', 'semibold', 'bold'],
    600: ['semibold', 'bold', 'medium', 'regular'],
    700: ['bold', 'semibold', 'medium', 'regular'],
  };
  return order[weight].map((key) => faces[key]).find((name): name is string => !!name) ?? faces.regular;
};

/**
 * The font for text of a size and weight: Inter on Android unless the provider sets a typeface (system text until Inter
 * has loaded), SF on iOS. `size` is what's drawn; `scale` is how much Android's text scaling will grow the style's own
 * size (1 for text that sizes itself), so the cut and the tracking follow what the user sees.
 */
export const resolveFont = (
  typeface: LucentTypeface | undefined,
  interLoaded: boolean,
  size: number,
  weight: TextStyle['fontWeight'] | number | undefined,
  scale = 1,
): LucentFontStyle => {
  const resolved = weightOf(weight);
  const fontWeight = String(resolved) as LucentFontStyle['fontWeight'];
  if (typeface === undefined || typeface === 'system') {
    if (Platform.OS !== 'android' || typeface === 'system' || !interLoaded) return { fontWeight };
    const { family, tracking } = interFamily(size * scale, resolved);
    // Android grows letterSpacing with the text as it grows the size.
    return { fontFamily: family, fontWeight: undefined, letterSpacing: tracking / scale, includeFontPadding: false };
  }
  if (typeof typeface === 'string') return { fontFamily: typeface, fontWeight };
  return { fontFamily: faceFor(typeface, resolved), fontWeight: undefined };
};
