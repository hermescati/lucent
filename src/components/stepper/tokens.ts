// iOS 27.2's stepper (iPhone 18 Pro Max simulator), in points.
export const stepperMetrics = {
  // The capsule, at every text size: two halves meeting at a hairline.
  width: 93,
  height: 32,
  // The hairline between the halves, inset from the capsule's top and bottom.
  dividerWidth: 1,
  dividerInset: 4,
  // The minus and the plus: as wide as each other, a bar this thick.
  glyph: 12.7,
  stroke: 1.7,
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
