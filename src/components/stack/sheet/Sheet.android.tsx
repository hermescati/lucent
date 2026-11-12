import type { NativeStackNavigationOptions } from 'expo-router/native-stack';
import { useContext, useMemo, type ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View, type ColorValue } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';

import { displayCornerRadius } from '../../../core/display/corner.android';
import { NativeGlassView } from '../../../core/glass/NativeGlass';
import { useGlassMaterial } from '../../../core/glass/material';
import { useSheetShown } from '../../../core/sheets';
import { useLucentTheme } from '../../../theme/LucentProvider';
import { createLucentContext } from '../../../theme/context';
import { glassOpacity as level } from '../../../theme/tokens';
import { pageBackground } from '../page.android';
import { sheet, sheetColors } from '../tokens';

type Options = NativeStackNavigationOptions;

// The presentations iOS shows as a sheet on an iPhone. Lucent draws them itself, over a transparent modal.
const sheetPresentations = new Set(['formSheet', 'pageSheet']);
export const sheetKey = 'lucentSheet';

/** A sheet's options as the stack takes them: a transparent modal with no motion of its own, which Lucent draws in. */
export const asSheet = (options: Options): Options => {
  if (!sheetPresentations.has(options.presentation ?? 'card')) return options;
  return {
    ...options,
    [sheetKey]: options.presentation,
    // A sheet's first screen has nothing to go back to in it: it's dismissed.
    headerBackVisible: options.headerBackVisible ?? false,
    presentation: 'transparentModal',
    animation: 'none',
  } as Options;
};

export const isSheet = (options: Options) => Boolean((options as Record<string, unknown>)[sheetKey]);

/** Where the bar's row starts inside a sheet, or null outside one. */
export const SheetBarTopContext = createLucentContext<number | null>('SheetBarTop', null);

export const useSheetBarTop = () => useContext(SheetBarTopContext);

const detentsOf = (options: Options): number[] => {
  if ((options as Record<string, unknown>)[sheetKey] === 'pageSheet') return [1];
  const given = options.sheetAllowedDetents;
  // Fitting the content needs its height, which comes with the motion; until then it opens large.
  if (!Array.isArray(given) || given.length === 0) return [1];
  return [...given].sort((a, b) => a - b);
};

const initialOf = (options: Options, count: number) => {
  const given = options.sheetInitialDetentIndex;
  if (given === 'last') return count - 1;
  return Math.min(Math.max(0, given ?? 0), count - 1);
};

// The largest detent that leaves the page undimmed, as an index; -1 dims at every detent.
const undimmedOf = (options: Options, count: number) => {
  const given = options.sheetLargestUndimmedDetentIndex;
  if (given === 'last') return count - 1;
  if (given === 'none' || given === undefined) return -1;
  return given;
};

/**
 * A sheet's top, in dp from the screen's top, at a detent: iOS 27 measures a detent up from `base` above the floating
 * sheet's bottom edge, on the screen less the status bar and `reserve`; the large one reaches the status bar.
 */
export const detentTop = (fraction: number, height: number, statusBar: number) =>
  fraction >= 1 ? statusBar : height - sheet.inset - sheet.base - fraction * (height - statusBar - sheet.reserve);

interface SheetFrameProps {
  options: Options;
  onDismiss: () => void;
  children: ReactNode;
}

/**
 * A screen presented as a sheet: the page under it dimmed, and the sheet at its detent, its content inside. The dimming
 * and the sheet are lifted glass on a layer of their own, so they draw over the tab bar, as iOS presents a sheet over
 * everything.
 */
export const SheetFrame = ({ options, onDismiss, children }: SheetFrameProps) => {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { scheme, glassOpacity } = useLucentTheme();
  const colors = sheetColors[scheme];
  // Toward Tinted, the glass grows more opaque; toward Clear, it stays.
  const tinted = Math.min(1, Math.max(0, (glassOpacity - level.default) / (1 - level.default)));
  const tint = `rgba(${colors.tint.default.map((value, i) => value + (colors.tint.tinted[i] - value) * tinted).join(', ')})`;
  const material = useGlassMaterial('regular');
  useSheetShown(true);

  const detents = detentsOf(options);
  const index = initialOf(options, detents.length);
  const fraction = detents[index];
  const large = fraction >= 1;
  const top = detentTop(fraction, height, insets.top);
  const inset = large ? 0 : sheet.inset;
  const radius =
    options.sheetCornerRadius != null && options.sheetCornerRadius >= 0 ? options.sheetCornerRadius : sheet.radius;
  // Floating, its bottom corners follow the display's, this much further in.
  const bottomRadius = large ? 0 : Math.max(0, displayCornerRadius() - sheet.inset);
  const dimmed = index > undimmedOf(options, detents.length);
  // The app's page background fills the sheet; without one, it's glass, and opaque at the large detent.
  const own = (options as Record<string, unknown>)[pageBackground] as ColorValue | undefined;
  const fill = own ?? (large ? colors.opaque : undefined);

  // The sheet's content lays out from its own top: no status bar, and the home indicator only under a large sheet.
  const sheetInsets = useMemo(
    () => ({ top: 0, left: 0, right: 0, bottom: large ? insets.bottom : 0 }),
    [large, insets.bottom],
  );
  const frame = { left: inset, right: inset, top, bottom: inset };
  const corners = {
    borderTopLeftRadius: radius,
    borderTopRightRadius: radius,
    borderBottomLeftRadius: bottomRadius,
    borderBottomRightRadius: bottomRadius,
  };

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {/* Glass drawing nothing of its own, on the sheet's layer: the dimming goes over the tab bar's glass too. */}
      <NativeGlassView lift liftLayer={1} presence={0} style={StyleSheet.absoluteFill} pointerEvents="box-none">
        {dimmed ? (
          <Pressable
            accessibilityLabel="Dismiss"
            onPress={options.gestureEnabled === false ? undefined : onDismiss}
            style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(0, 0, 0, ${sheet.dim[scheme]})` }]}
          />
        ) : null}
      </NativeGlassView>
      <NativeGlassView
        {...material}
        lift
        liftLayer={1}
        blurRadius={sheet.blurRadius}
        saturation={sheet.saturation[scheme]}
        haze={0}
        // A plain frosted panel: its tint over the blurred page, without the bars' tone curve or the level's lean.
        toneOn={0}
        tonePre={false}
        levelClear={0}
        levelFrostClear={0}
        levelLean={0}
        tint={tint}
        cornerRadius={radius}
        radiusBottom={bottomRadius}
        style={[styles.sheet, frame, corners, { width: width - inset * 2 }]}>
        <View style={[styles.content, corners, { backgroundColor: fill }]}>
          <SafeAreaInsetsContext value={sheetInsets}>
            <SheetBarTopContext value={sheet.barTop}>{children}</SheetBarTopContext>
          </SafeAreaInsetsContext>
        </View>
        {options.sheetGrabberVisible ? (
          <View pointerEvents="none" style={[styles.grabber, { backgroundColor: colors.grabber }]} />
        ) : null}
      </NativeGlassView>
    </View>
  );
};

const styles = StyleSheet.create({
  sheet: { position: 'absolute' },
  content: { flex: 1, overflow: 'hidden' },
  grabber: {
    position: 'absolute',
    top: sheet.grabber.top,
    alignSelf: 'center',
    width: sheet.grabber.width,
    height: sheet.grabber.height,
    borderRadius: sheet.grabber.height / 2,
  },
});
