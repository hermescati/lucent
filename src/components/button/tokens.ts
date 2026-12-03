import type { ButtonSize, ButtonVariant } from './types';

// iOS 26's controlSize metrics, measured on the simulator: capsule height, label, side padding, icon-only circle, the
// spinner's gap (`gap`). Measured to what's drawn, as the eye sees it (iOS 27.2, regular): 14 from the edge to an icon's
// drawing (`padding`), 12.3–12.7 to a label's (`textPadding`, less Inter's own side bearings), and 11.3–11.7 from an
// icon's drawing to its label's (`iconGap`, less Inter's bearing); small 11–12, 11.3 and 10.7–11.3; large 21.3–22,
// 20.7–21.3 and 11.3. And
// `roundedRectangle`'s corner when no radius is given (iOS 27.2: 5 small and mini, 7 regular, 9 large and extra large,
// continuous).
export const buttonMetrics: Record<
  Exclude<ButtonSize, 'mini' | 'extraLarge'>,
  {
    height: number;
    circle: number;
    padding: number;
    textPadding: number;
    fontSize: number;
    lineHeight: number;
    icon: number;
    gap: number;
    iconGap: number;
    corner: number;
  }
> = {
  small: {
    height: 28,
    circle: 27,
    padding: 11,
    textPadding: 10.0,
    fontSize: 15,
    lineHeight: 20,
    icon: 18,
    gap: 9,
    iconGap: 10.2,
    corner: 5,
  },
  regular: {
    height: 34,
    circle: 33,
    padding: 14,
    textPadding: 12.0,
    fontSize: 17,
    lineHeight: 22,
    icon: 21,
    gap: 9,
    iconGap: 10.7,
    corner: 7,
  },
  large: {
    height: 50,
    circle: 49,
    padding: 22,
    textPadding: 20.1,
    fontSize: 17,
    lineHeight: 22,
    icon: 21,
    gap: 9,
    iconGap: 10.6,
    corner: 9,
  },
};

/**
 * How much a button grows per point its label grows with the user's text size: SF's line. iOS 27.2, every control size
 * from extra small to the largest accessibility size, within 0.3pt (small 24.3 → 28 → 35.3 → 68.7 tall).
 */
export const buttonGrowth = 1.196;

/**
 * What iOS adds to a button's side padding at each text size, extra small to the largest accessibility size: nothing
 * through XXXL, then the same at every control size (iOS 27.2: small 11 → 22, large 21.3 → 32.3 at the largest).
 */
export const buttonSidesGrow = [0, 0, 0, 0, 0, 0, 0, 2.2, 4.2, 6.5, 8.7, 11];

/**
 * What a held button looks like, measured on iOS 27.2 (the simulator, held 1.4s, over the grouped page): `fill` is the
 * fill's opacity (light mode fades it toward what's behind), `wash` a white layer over it (dark mode lightens it),
 * `label` the label's opacity and `labelLift` white mixed into it. Filled light: 10,132,255 → 68,159,253 over 242;
 * dark: → 59,157,255 over black. Bordered light: grey 222 → 227, accent label → 64,156,249; dark: 38 → 49, label
 * → 34,144,255. Plain: black → 61 / white → 191. Borderless: accent → 196,220,249 light, → 4,53,102 dark. Glass lifts
 * and glows on its own.
 */
type PressedLook = { fill: number; wash: number; label: number; labelLift: number };
const look = (fill: number, wash: number, label: number, labelLift = 0): PressedLook => ({
  fill,
  wash,
  label,
  labelLift,
});

export const buttonPressed: Record<ButtonVariant, { light: PressedLook; dark: PressedLook }> = {
  filled: { light: look(0.75, 0, 0.75), dark: look(1, 0.2, 0.75) },
  outlined: { light: look(0.75, 0, 0.75), dark: look(1, 0.05, 1, 0.1) },
  text: { light: look(1, 0, 0.75), dark: look(1, 0, 0.75) },
  borderless: { light: look(1, 0, 0.2), dark: look(1, 0, 0.4) },
  glass: { light: look(1, 0, 0.55), dark: look(1, 0, 1) },
  glassProminent: { light: look(1, 0, 1), dark: look(1, 0, 1) },
};

/**
 * A glass button held, measured on iOS 27.2 (large, the finger 20pt left of its middle): a light centred on the finger,
 * not pulled toward the middle as the bar buttons' is, falling off over about 54pt (gaussian; clear 56, prominent 51).
 * Clear glass +22% under the finger, 17% 39pt off, 8% 79pt off (133 → 188 over black); prominent +37–41%, 28%, 10%
 * (9,129,251 → 100,188,254; red 252,53,57 → 254,135,137).
 */
export const buttonGlassPress = {
  clear: 0.22,
  // Over a light page iOS lights prominent glass about 0.55 as much (iOS 27.2, regular, held still in the middle over the
  // grouped page: 5,126,249 → 48,165,253 at the ends and 87,181,252 by the finger, where 0.33 reached 76,198,255 and
  // 110,217,255).
  prominent: { light: 0.19, dark: 0.33 },
  spread: 54,
  follow: 1,
} as const;

/**
 * Disabled, measured on iOS 27.2 over the grouped page (242 light, black dark). Prominent glass turns grey glass (light
 * 216, label 140; dark 51, label 103); clear glass keeps its look with a grey label (light 167 over 243, dark 83 over
 * 31); the filled styles grey (light 222, label 186; dark 38, label 82: the theme's buttonDisabled). The glass and
 * borderless labels are the scheme's grey ink (60,60,67 light, 235,235,245 dark) at these alphas: borderless 188 light,
 * 70 dark. A plain (text) button's label is its text colour at half (121 light, 128 dark).
 */
export const buttonDisabled = {
  prominentTint: { light: '#DCDCE0', dark: '#333333' },
  glassLabel: { light: 0.41, dark: 0.25 },
  prominentLabel: { light: 0.5, dark: 0.28 },
  borderlessLabel: 0.3,
  plainLabel: 0.5,
} as const;

/**
 * A loading button, as UIKit's system button draws it (`showsActivityIndicator`, the HIG's iOS buttons): the spinner
 * where the icon was, the label kept, both in the label's colour; the spinner about 20pt at every size (iOS 27.2).
 */
// Laid out as iOS 27.2's (regular, measured to what's drawn): 14.7 from the edge to the spinner's drawing, 9.3 from it to
// the label's and the label's own padding after it, where the icon's 14 and the old 9 left the button 4pt wider. The
// spinner's drawing sits inside its box, so it starts `inset` closer to the edge than an icon's.
export const buttonSpinner = { size: 20, inset: 2, gapLess: 0.7 } as const;

export const buttonMotion = {
  // iOS 27.2 (large filled and bordered, recorded): the held look is on within a frame of the touch, and fades back over
  // 400ms easing out once it lifts (half gone at 120ms, 90% at 270ms).
  pressIn: 0,
  pressOut: 400,
} as const;
