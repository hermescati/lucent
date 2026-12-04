import { useWindowDimensions } from 'react-native';

import { textCategory } from '../../../core/textSize';
import { useFontResolver } from '../../../theme/LucentProvider';
import { bar, barItem, search, title, toolbar } from '../tokens';

// UIKit's Dynamic Type sizes, extra small to the largest accessibility size, for the styles the bar uses: body and
// headline (its buttons, search text and inline title) and large title. On the iOS 27 simulator the large title grows
// all the way (38pt at XXL, about 60pt at the largest), but the bar's row stops at XXL's 21pt: past it, iOS shows a
// large-content viewer instead.
const body = [14, 15, 16, 17, 19, 21, 23, 28, 33, 40, 47, 53];
const large = [31, 32, 33, 34, 36, 38, 40, 44, 48, 52, 56, 60];
const standard = 3;
const rowCap = 5;
// The large title's block holds titles up to this size as it is, the title growing up into it with its bottom where it
// was; past it the block grows by as much again (iOS 27 simulator: content 2pt lower at 40pt, 21pt at 60pt).
const blockHolds = 38;

const largeGrowth = (fontSize: number) => Math.max(0, fontSize - blockHolds);

const scaled = (style: { fontSize: number; lineHeight: number }, by: number) => ({
  fontSize: style.fontSize * by,
  lineHeight: Math.round(style.lineHeight * by),
});

/**
 * The bar's text at the user's text size, as iOS sizes it: from its own tables rather than Android's scaling, which
 * barely grows a large title. The texts these go on turn Android's own scaling off. Each comes in the theme's typeface
 * (Inter by default, its Display cut for the large title).
 */
export const useBarType = () => {
  const font = useFontResolver();
  const index = textCategory(useWindowDimensions().fontScale);
  const bodyBy = body[Math.min(index, rowCap)] / body[standard];
  const largeBy = large[index] / large[standard];
  const largeType = scaled(title.large, largeBy);
  const inline = scaled(title.inline, bodyBy);
  const item = scaled(barItem, bodyBy);
  return {
    inline: { ...inline, ...font(inline.fontSize, title.inline.fontWeight) },
    // Its bottom stays a fixed way up from the block's.
    large: {
      ...largeType,
      ...font(largeType.fontSize, title.large.fontWeight),
      marginTop: title.large.top + largeGrowth(largeType.fontSize) - (largeType.lineHeight - title.large.lineHeight),
    },
    item: { ...item, ...font(item.fontSize, barItem.labelWeight) },
    // The bottom toolbar's text buttons: grown with the text, and medium where the bar's are regular.
    toolbarItem: { ...item, ...font(item.fontSize, toolbar.labelWeight) },
    // The navigation bar's text buttons, which keep their size at every text size, as iOS 27's do.
    label: font(barItem.fontSize, barItem.labelWeight),
    search: { fontSize: search.fontSize * bodyBy, ...font(search.fontSize * bodyBy, search.fontWeight) },
    // Symbols grow with the text, up to the same size, in their circles and capsules (iOS 27 simulator: a magnifier
    // 21pt at Large, 25.7 at XXL), as does the back button's chevron.
    glyph: bodyBy,
  };
};

/** The large title's block, which grows with the title past `blockHolds`, as iOS's does. */
export const useLargeBlock = () => bar.large + largeGrowth(useBarType().large.fontSize);
