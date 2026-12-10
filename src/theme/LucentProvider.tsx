import { type ReactNode, useCallback, useContext, useMemo } from 'react';
import { type TextStyle, useColorScheme, useWindowDimensions } from 'react-native';

import { type LucentColorOverrides, type LucentColors, resolveColors } from './colors';
import { createLucentContext } from './context';
import { useInterLoaded } from './fonts';
import { RegisteredRoot, registeredHosts } from './hosts';
import { useSolidGlass } from './solid';
import { glassOpacity as glassOpacityRange, type LucentScheme } from './tokens';
import { type LucentFontStyle, type LucentTextStyle, type LucentTypeface, resolveFont, textStyles } from './typography';

export interface LucentProviderProps {
  colorScheme?: 'auto' | LucentScheme;
  tintColor?: string;
  colors?: LucentColorOverrides;
  glassOpacity?: number;
  /**
   * The typeface Lucent's components draw their text in, and `useLucentFont` gives app text. Unset, Android draws Inter
   * (bundled, tracked as SF is) and iOS the system font. On iOS it reaches what UIKit lets an app restyle: see
   * docs/theming.md.
   */
  typeface?: LucentTypeface;
  children: ReactNode;
}

interface LucentSettings {
  colorScheme: 'auto' | LucentScheme;
  tintColor?: string;
  colors?: LucentColorOverrides;
  glassOpacity: number;
  typeface?: LucentTypeface;
}

const LucentContext = createLucentContext<LucentSettings>('Lucent', {
  colorScheme: 'auto',
  glassOpacity: glassOpacityRange.default,
});

export const LucentProvider = ({
  colorScheme = 'auto',
  tintColor,
  colors,
  glassOpacity = glassOpacityRange.default,
  typeface,
  children,
}: LucentProviderProps) => {
  const settings = useMemo(
    () => ({ colorScheme, tintColor, colors, glassOpacity, typeface }),
    [colorScheme, tintColor, colors, glassOpacity, typeface],
  );
  return (
    <LucentContext value={settings}>
      <RegisteredRoot>{children}</RegisteredRoot>
      {/* What components need mounted once at the root, such as where `Alert.alert` shows Lucent's alert on Android. */}
      {registeredHosts().map(({ key, Host }) => (
        <Host key={key} />
      ))}
    </LucentContext>
  );
};

/** The theme with its colour scheme forced (an alert's `userInterfaceStyle`), and nothing else of a provider's. */
export const LucentSchemeOverride = ({
  colorScheme,
  children,
}: {
  colorScheme?: LucentScheme;
  children: ReactNode;
}) => {
  const settings = useContext(LucentContext);
  const forced = useMemo(() => (colorScheme ? { ...settings, colorScheme } : settings), [settings, colorScheme]);
  return <LucentContext value={forced}>{children}</LucentContext>;
};

export interface LucentTheme {
  scheme: LucentScheme;
  color: LucentColors;
  glassOpacity: number;
  // Glass drawn solid: below Android 13, with high-contrast text, or setGlassFallback('solid').
  solid: boolean;
}

export const useLucentTheme = (tintColor?: string, colorScheme?: 'auto' | LucentScheme): LucentTheme => {
  const settings = useContext(LucentContext);
  const system = useColorScheme();
  const requested = colorScheme && colorScheme !== 'auto' ? colorScheme : settings.colorScheme;
  const scheme: LucentScheme = requested === 'auto' ? (system === 'dark' ? 'dark' : 'light') : requested;
  const tint = tintColor ?? settings.tintColor;
  const solid = useSolidGlass();
  const color = useMemo(
    () => resolveColors(scheme, tint, settings.colors, solid),
    [scheme, tint, settings.colors, solid],
  );

  return {
    scheme,
    color,
    glassOpacity: settings.glassOpacity,
    solid,
  };
};

/** The provider's tint, as set (unset when it sets none: the system's). */
export const useLucentTint = () => useContext(LucentContext).tintColor;

/** The provider's typeface, as set (unset when it sets none). */
export const useLucentTypeface = () => useContext(LucentContext).typeface;

/**
 * Lucent's own text: the font for a size and weight, from the provider's typeface (Inter on Android by default, tracked
 * as SF is at that size). `scale` is how much Android's text scaling grows the size given (1 where the text sizes itself
 * and turns that scaling off).
 */
export const useFontResolver = () => {
  const typeface = useContext(LucentContext).typeface;
  const loaded = useInterLoaded();
  return useCallback(
    (size: number, weight?: TextStyle['fontWeight'] | number, scale = 1): LucentFontStyle =>
      resolveFont(typeface, loaded, size, weight, scale),
    [typeface, loaded],
  );
};

export type LucentFont = LucentFontStyle & Pick<TextStyle, 'fontSize' | 'lineHeight'>;

/**
 * A text style for app text that matches Lucent's: one of SwiftUI's text styles at its iOS size, line height and weight
 * (or a size of your own), in the provider's typeface. On Android that's Inter by default, Display for large text and
 * tracked as SF is; on iOS the system font, which tracks itself. Spread it into a `Text`'s style; React Native's text
 * scaling still applies.
 *
 * ```tsx
 * const headline = useLucentFont('headline');
 * <Text style={[headline, { color }]}>Recent</Text>
 * ```
 */
export const useLucentFont = (
  style: LucentTextStyle | { fontSize: number; lineHeight?: number; fontWeight?: TextStyle['fontWeight'] } = 'body',
  fontWeight?: TextStyle['fontWeight'],
): LucentFont => {
  const resolve = useFontResolver();
  const { fontScale } = useWindowDimensions();
  const base = typeof style === 'string' ? textStyles[style] : style;
  const weight = fontWeight ?? base.fontWeight;
  const lineHeight = base.lineHeight;
  return useMemo(
    () => ({
      fontSize: base.fontSize,
      ...(lineHeight !== undefined ? { lineHeight } : {}),
      ...resolve(base.fontSize, weight, fontScale),
    }),
    [resolve, base.fontSize, lineHeight, weight, fontScale],
  );
};
