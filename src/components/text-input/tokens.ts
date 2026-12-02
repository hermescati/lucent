/**
 * The text fields' measurements, from iOS 27.2 on the iPhone 18 Pro Max (SwiftUI's `TextField`, `SecureField` and
 * `TextEditor`).
 */
export const field = {
  // A form row is the text's line and 15 above and below it: 52 at Large, 95 at the largest accessibility size.
  rowPadding: 15,
  // How much lower UIKit sets the body text style's baseline in its line than Android sets Roboto's in one as tall
  // (iOS 27.2 vs Android 16: 1.7 at 17, 1.0 at 33, 1.7 at 53). A font at a size of its own lines up already (22: 0).
  baselineDrop: 1.5,
  // And than it sets Inter's, Lucent's default typeface (iOS 27.2 vs Android 16 at 17: the placeholder's cap top level
  // with iOS's, its baseline 0.4 lower, Inter's capitals being taller).
  baselineDropInter: 0.9,
  // `numberOfLines` reserves its lines from the start, each a little short of a typed line (3 lines: 94.3 for 96).
  reservedLine: 0.975,
  // A SecureField's dots at 17pt, growing with the text: 7.3 across, one every 10, the first 1.7 in. Android masks with a
  // bullet a third of the text size wide (5.67 at 17), spaced out to iOS's pitch and drawn over at iOS's size.
  dots: { size: 7.3, pitch: 10, lead: 1.7, at: 17, nativeAdvance: 5.67 / 17 },
  // The cursor: 2 wide and a line tall, fading on UIKit's one-second cycle (iOS 27.2 recordings: in over 150ms linear,
  // held 500, out over 150, gone 200), held solid while the text or the cursor moves.
  caret: { width: 2 },
  cycle: { in: 150, on: 500, out: 150, off: 200 },
  // TextEditor's text sits in from its frame, as UIKit's text view lays it out: 5 along the line, 8 above and below.
  editorInset: { horizontal: 5, vertical: 8 },
} as const;

export const fieldColors = {
  light: {
    text: '#000000',
    // UIKit's tertiary label.
    placeholder: 'rgba(60, 60, 67, 0.3)',
    // With Increase Contrast (high-contrast text on Android): 119 on white, iOS 27.2.
    placeholderContrast: 'rgba(60, 60, 67, 0.7)',
    // On its own, a TextEditor paints the system background behind its text.
    editor: '#FFFFFF',
  },
  dark: {
    text: '#FFFFFF',
    placeholder: 'rgba(235, 235, 245, 0.3)',
    // 145 on the 36 card, iOS 27.2.
    placeholderContrast: 'rgba(235, 235, 245, 0.55)',
    editor: '#000000',
  },
} as const;
