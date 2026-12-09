// iOS 27.2's stepper (iPhone 18 Pro Max simulator), in points.
export const stepperMetrics = {
  // The capsule, at every text size: two halves meeting at a hairline.
  width: 93,
  height: 32,
  // The hairline between the halves, inset from the capsule's top and bottom.
  dividerWidth: 1,
  dividerInset: 4,
  // The minus and the plus: as wide as each other, a bar this thick.
  glyph: 13,
  stroke: 5 / 3,
  // Pressed, the glyph scales by this, at once, and back as it's let go.
  pressedGlyph: 1.06,
  // A label at the leading edge, at the body text style, the stepper at the trailing edge.
  label: { fontSize: 17, lineHeight: 22 },
  // In a list, the row around it: 51.7pt tall.
  rowPadding: 9.83,
} as const;

export const stepperMotion = {
  // A side steps as it's touched, then, held, again every `slow` ms from `slow` on, every `fast` ms from `fastFrom`
  // and every `fastest` ms from `fastestFrom` (iOS 27.2, a 9s hold).
  slow: 500,
  fast: 100,
  fastFrom: 3000,
  fastest: 50,
  fastestFrom: 4400,
} as const;

// The solid fallback draws opaque: the fill and the pressed half as iOS 27.2's blend comes out over the page.
export const stepperSolid = {
  light: { fill: '#E2E2E8', pressed: '#CECED4' },
  dark: { fill: '#121213', pressed: '#000000' },
} as const;

// Under Increase Contrast (Android's high-contrast text) iOS 27.2 draws the stepper stronger, in plain translucent
// colours rather than blends (fitted over white and black).
export const stepperContrast = {
  light: {
    fill: 'rgba(60, 60, 67, 0.4)',
    pressed: 'rgba(10, 10, 18, 0.4)',
    divider: 'rgba(60, 60, 67, 0.7)',
  },
  dark: {
    fill: 'rgba(235, 235, 245, 0.2)',
    pressed: 'rgba(135, 135, 145, 0.2)',
    divider: 'rgba(235, 235, 245, 0.55)',
  },
} as const;
