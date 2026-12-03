import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { content, contentColors, symbolScale } from './tokens';
import type { ContentUnavailableViewProps } from './types';
import { ControlSizeContext } from '../../core/controlSize';
import { useHeaderInset, useToolbarInset } from '../../core/header/scroll';
import { MaterialSymbol } from '../../core/icons/MaterialSymbol';
import { useTabBarReach } from '../../core/tabs/TabBarReach';
import { large, lineHeightFor, textCategory, title3 } from '../../core/textSize';
import { useFontResolver, useLucentTheme } from '../../theme/LucentProvider';

// SwiftUI's search variant: its symbol and words (in English; iOS uses the user's language).
const searchSymbol = 'search';
const searchTitle = (text?: string) => (text ? `No Results for “${text}”` : 'No Results');
const searchDescription = 'Check the spelling or try a new search.';

/**
 * SwiftUI's `ContentUnavailableView` as iOS 27.2 draws it: a grey symbol, a bold title, a grey description and the
 * actions, small and stacked, centred in the space between the screen's bars as iOS centres it in its safe area.
 */
export const ContentUnavailableView = ({
  title,
  md,
  description,
  actions,
  search,
  testID,
  style,
}: ContentUnavailableViewProps) => {
  const { scheme } = useLucentTheme();
  const colors = contentColors[scheme];
  const secondary = colors.secondary;
  const { fontScale } = useWindowDimensions();
  const font = useFontResolver();
  // iOS steps through its text sizes rather than scaling smoothly: title3 at the nearest one, its line from UIKit's table.
  const category = textCategory(fontScale);
  const size = title3[category];
  const line = lineHeightFor(size);
  // What floats over the bottom of the screen: the tab bar and a stack's bottom toolbar.
  const tabBar = useTabBarReach();
  const toolbar = useToolbarInset();
  // A header the content runs under: iOS centres the view below it, in the safe area.
  const header = useHeaderInset();
  const { bottom } = useSafeAreaInsets();
  const below = tabBar ? tabBar.rest + content.tabBarSafeArea : Math.max(toolbar, bottom);
  const searching = search !== undefined && search !== false;
  const symbol = searching ? searchSymbol : md;
  const heading = searching ? searchTitle(typeof search === 'string' ? search : undefined) : title;
  const details = searching ? searchDescription : description;
  const shown = actions && !searching ? actions : null;
  const symbolSize = content.symbol * symbolScale[category];
  return (
    <View
      testID={testID}
      // Under the header, its empty space lets touches through to the bar: only its actions take them.
      pointerEvents="box-none"
      style={[styles.fill, { paddingTop: header, paddingBottom: below }, style]}>
      {symbol ? (
        // Lucent's own, unscaled: expo-symbols' glyph grows with Android's font scale past its box and is clipped.
        <MaterialSymbol name={symbol} size={symbolSize} tintColor={secondary} />
      ) : null}
      {heading ? (
        // Plain text, as VoiceOver reads iOS's title: no heading.
        <Text
          allowFontScaling={false}
          style={[
            styles.text,
            font(size, '700'),
            { fontSize: size, lineHeight: line + size * content.titleLineMore },
            symbol ? { marginTop: content.symbolGap } : null,
            { color: colors.text },
          ]}>
          {heading}
        </Text>
      ) : null}
      {details ? (
        <Text
          allowFontScaling={false}
          style={[
            styles.text,
            font(size),
            { fontSize: size, lineHeight: line },
            heading
              ? { marginTop: (content.titleGap * size) / title3[large] }
              : symbol
                ? { marginTop: content.symbolGap }
                : null,
            { color: secondary },
          ]}>
          {details}
        </Text>
      ) : null}
      {shown ? (
        // Small and stacked, as SwiftUI's own buttons are there.
        <ControlSizeContext.Provider value="small">
          <View style={styles.actions}>{shown}</View>
        </ControlSizeContext.Provider>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: content.margin,
  },
  text: { textAlign: 'center', includeFontPadding: false },
  actions: { marginTop: content.actionsGap, alignItems: 'center', gap: content.actionGap },
});
