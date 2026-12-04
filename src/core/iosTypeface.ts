import { font } from '@expo/ui/swift-ui/modifiers';
import { useWindowDimensions } from 'react-native';

import { textCategory } from './textSize';
import { useLucentTypeface } from '../theme/LucentProvider';
import { resolveFont, type LucentFontStyle, type LucentTextStyle } from '../theme/typography';

type SwiftUIWeight = 'regular' | 'medium' | 'semibold' | 'bold';
const swiftUIWeights: Record<string, SwiftUIWeight> = {
  '400': 'regular',
  '500': 'medium',
  '600': 'semibold',
  '700': 'bold',
};

/**
 * The provider's typeface for iOS text Lucent hands to UIKit or SwiftUI, at a weight: undefined unless it names a family
 * (unset and `'system'` leave UIKit's own font, which tracks and scales itself).
 */
export const useTypefaceFamily = () => {
  const typeface = useLucentTypeface();
  return (weight: LucentFontStyle['fontWeight']): LucentFontStyle | undefined => {
    if (typeface === undefined || typeface === 'system') return undefined;
    return resolveFont(typeface, false, 17, weight);
  };
};

/**
 * SwiftUI's `font` modifier for the provider's typeface: the family at a text style's size, scaling with Dynamic Type
 * relative to that style, as `Font.custom(_:size:relativeTo:)` does. Undefined when the provider sets no family.
 */
export const useTypefaceModifier = () => {
  const family = useTypefaceFamily();
  return (textStyle: LucentTextStyle, size: number, weight: LucentFontStyle['fontWeight'] = '400') => {
    const resolved = family(weight);
    if (!resolved?.fontFamily) return undefined;
    return font({
      family: resolved.fontFamily,
      size,
      textStyle,
      // A family given per weight is already that weight; a single family takes the weight from SwiftUI.
      weight: resolved.fontWeight ? swiftUIWeights[resolved.fontWeight] : undefined,
    });
  };
};

// UIKit's navigation bar titles at each text size, extra small to the largest accessibility size (iOS 27 simulator): the
// inline title stops growing at XXL's 21pt, the large title goes on to 60pt.
const titleSizes = [14, 15, 16, 17, 19, 21];
const largeSizes = [31, 32, 33, 34, 36, 38, 40, 44, 48, 52, 56, 60];

/**
 * The navigation bar's title styles in the provider's typeface. React Navigation sets a custom font at a fixed size, so
 * the size follows the text size here, as UIKit's own title's does; read again as the text size changes.
 */
export const useBarTitleStyles = () => {
  const family = useTypefaceFamily();
  const category = textCategory(useWindowDimensions().fontScale);
  const title = family('600');
  const large = family('700');
  if (!title?.fontFamily || !large?.fontFamily) return undefined;
  return {
    headerTitleStyle: {
      fontFamily: title.fontFamily,
      fontSize: titleSizes[Math.min(category, titleSizes.length - 1)],
      ...(title.fontWeight ? { fontWeight: title.fontWeight } : {}),
    },
    headerLargeTitleStyle: {
      fontFamily: large.fontFamily,
      fontSize: largeSizes[category],
      ...(large.fontWeight ? { fontWeight: large.fontWeight } : {}),
    },
  };
};
