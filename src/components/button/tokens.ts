import type { ButtonSize, ButtonVariant } from './types';

// iOS 26's controlSize metrics, measured on the simulator: capsule height, label, side padding, icon-only circle.
export const buttonMetrics: Record<
  Exclude<ButtonSize, 'mini' | 'extraLarge'>,
  { height: number; circle: number; padding: number; fontSize: number; lineHeight: number; icon: number; gap: number }
> = {
  small: { height: 28, circle: 25, padding: 11, fontSize: 15, lineHeight: 20, icon: 18, gap: 9 },
  regular: { height: 34, circle: 31, padding: 14, fontSize: 17, lineHeight: 22, icon: 21, gap: 9 },
  large: { height: 50, circle: 47, padding: 22, fontSize: 17, lineHeight: 22, icon: 21, gap: 9 },
};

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
export const buttonGlassPress = { clear: 0.22, prominent: 0.33, spread: 54, follow: 1 } as const;

/**
 * Disabled, measured on iOS 27.2 light over the grouped page (242): prominent glass turns grey glass (223, label 142),
 * clear glass keeps its look with a grey label (170 over 248), the filled styles grey (222, label 186: buttonDisabled).
 * The labels are the ink at these alphas; dark mode not measured yet (the same alphas of the light ink).
 */
export const buttonDisabled = {
  prominentTint: { light: '#DCDCE0', dark: '#3A3A3D' },
  glassLabel: 0.41,
  prominentLabel: 0.5,
} as const;

/**
 * A loading button, as UIKit's system button draws it (`showsActivityIndicator`, the HIG's iOS buttons): the spinner
 * where the icon was, the label kept, both in the label's colour; the spinner about 20pt at every size (iOS 27.2).
 */
export const buttonSpinner = { size: 20 } as const;

export const buttonMotion = {
  pressIn: 60,
  pressOut: 220,
} as const;
