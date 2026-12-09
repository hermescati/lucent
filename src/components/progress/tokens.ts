/** SwiftUI's `ProgressView` on iOS 27.2, measured on the iPhone 18 Pro Max simulator, in points. */
export const bar = {
  height: 4,
  // Any value above 0 draws at least this much fill (twice the bar's height); 0 draws none.
  minFill: 8,
  // Between the label's line and the bar, and between the bar and the current-value label's line.
  labelGap: 3,
  currentGap: 2,
  // The fill is shaded top to bottom, 2% darker at its top edge, whatever its tint (the track is flat).
  fillShade: 'linear-gradient(rgba(0, 0, 0, 0.02), rgba(0, 0, 0, 0))',
} as const;

// The label: body text, above a bar (primary) or under a spinner (secondary). The current-value label: footnote,
// secondary, under the bar (or under the spinner's label).
export const label = { fontSize: 17, lineHeight: 22 } as const;
export const currentLabel = { fontSize: 13, lineHeight: 18 } as const;

// The spinner at each control size: mini and small draw alike, as do large and extraLarge.
export const spinnerSizes = { mini: 14, small: 14, regular: 20, large: 35, extraLarge: 35 } as const;
// Between the spinner and its label's line.
export const spinnerGap = 5;

// Under Increase Contrast (Android's high-contrast text) iOS 27.2 draws the greys stronger: the track, and the grey of
// the spinner and the labels (`spinner.contrast`), fitted over the page in each scheme.
export const progressContrastTrack = { light: 'rgba(120, 120, 128, 0.28)', dark: 'rgba(120, 120, 128, 0.44)' } as const;

// In a list, a row: the progress view inset by the form's margin, and this much above and below (iOS 27.2: a bar row
// with its label and current value 76.7pt tall, a spinner row with its label 77pt).
export const rowPadding = { bar: 13.83, spinner: 15 } as const;
