/**
 * SwiftUI's `ContentUnavailableView` as iOS 27.2 draws it (iPhone 18 Pro Max simulator), in points: the symbol, a
 * title3 bold title and a title3 description in the secondary label colour, the actions small and stacked, all
 * centred in the space the screen leaves between its bars. Sizes grow with the text size.
 */
export const content = {
  // Each side of the text, which wraps inside what's left (iOS 27.2: lines up to 366 of 440).
  margin: 36,
  // The symbol's box at the default text size: a Material Symbol draws about 38 of it, as SF's search glyph (38) and
  // about the weight of its tray (46 by 33).
  symbol: 52,
  // From the symbol's box to the title's line (the same at every text size, as iOS's barely grows), and from the title
  // to the description.
  symbolGap: 15,
  // The title's line, more than title3's by this share of its size: iOS sets the title a point more a line at the default
  // size (26, not 25), growing with it (title to description 69.6 apart at the largest size).
  titleLineMore: 0.05,
  // From the title to the description at the default size, growing with the text.
  titleGap: 1.5,
  // From the description to the actions, and between actions (SwiftUI stacks them 15 apart, at its small size).
  actionsGap: 30,
  actionGap: 15,
  // iOS centres the view in its safe area, whose bottom sits this far above a floating tab bar's reach (iOS 27.2: the
  // view's middle at 507.3 of 956 under a large title, 26 higher under an inline one).
  tabBarSafeArea: 26.5,
} as const;

/**
 * The symbol's size at each text size, extra small to the largest accessibility size, against the default: iOS 27.2
 * grows it slower than the text (the tray 39.3 → 46.3 → 57 at XXXL → 108.3 wide).
 */
export const symbolScale = [0.85, 0.9, 0.92, 1, 1.07, 1.15, 1.23, 1.47, 1.67, 1.84, 2.09, 2.34];

// With Increase Contrast iOS 27.2 darkens the secondary to 0.8 light, 0.7 dark; Android has no such colour change to
// follow: with high-contrast text it draws all text black or white on a box of its own, whatever colour is set.
export const contentColors = {
  light: { secondary: 'rgba(60, 60, 67, 0.6)', text: '#000000' },
  dark: { secondary: 'rgba(235, 235, 245, 0.6)', text: '#FFFFFF' },
} as const;
