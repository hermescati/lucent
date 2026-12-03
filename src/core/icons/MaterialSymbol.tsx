import { requireNativeModule, requireNativeView } from 'expo';
import { loadAsync, useFonts } from 'expo-font';
import type { AndroidSymbol } from 'expo-symbols';
import regular from 'expo-symbols/androidWeights/regular';
import { Platform, Text, View, type ColorValue, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

interface Props {
  name: AndroidSymbol;
  size: number;
  tintColor?: ColorValue;
  style?: StyleProp<ViewStyle>;
  /**
   * Lay the symbol out by its drawing, as iOS lays out an SF Symbol, rather than by its square box: a Material Symbol's
   * box has margins of its own, and they differ per symbol (a plus fills about half its box, a heart nearly all of it).
   */
  trim?: boolean;
}

// Loaded once for every symbol, as expo-symbols' SymbolView loads it.
const fonts = { [regular.name]: regular.font };
loadAsync(fonts).catch(() => {});

const native =
  Platform.OS === 'android'
    ? requireNativeModule<{ glyphInk(fontFamily: string, text: string): number[] }>('Lucent')
    : null;

// The symbol as a filled shape (android/.../SymbolGlyphView.kt): Android's high-contrast text redraws text black or
// white on a box of its own, which iOS never does to an SF Symbol.
const Glyph =
  Platform.OS === 'android'
    ? requireNativeView<ViewProps & { fontFamily: string; glyph: string; color?: ColorValue }>(
        'Lucent',
        'LucentSymbolGlyphView',
      )
    : null;

// Where each symbol's drawing starts and ends across its box, as fractions of the size; measured once per symbol.
const inks = new Map<string, readonly [number, number]>();
const inkOf = (name: string): readonly [number, number] | null => {
  const known = inks.get(name);
  if (known) return known;
  const measured = native?.glyphInk(regular.name, name);
  if (!measured || measured.length < 2) return null;
  const ink = [measured[0], measured[1]] as const;
  inks.set(name, ink);
  return ink;
};

/**
 * A Material Symbol at a fixed size, as iOS's SF Symbols in bars and buttons keep theirs whatever the text size.
 * expo-symbols' SymbolView draws its glyph as text that grows with the system font scale, inside a box that doesn't,
 * which clips it at larger text sizes. The font draws each symbol from its name (a required ligature), so this draws the
 * name in it, unscaled.
 */
export const MaterialSymbol = ({ name, size, tintColor, style, trim }: Props) => {
  const [loaded] = useFonts(fonts);
  const ink = trim && loaded ? inkOf(name) : null;
  const width = ink ? (ink[1] - ink[0]) * size : size;
  return (
    <View collapsable={false} style={[{ width, height: size }, ink ? { overflow: 'visible' } : null, style]}>
      {loaded && Glyph ? (
        // Drawn as a shape on Android, where high-contrast text would box it as it does text.
        <Glyph
          aria-hidden
          fontFamily={regular.name}
          glyph={name}
          color={tintColor}
          style={[{ width: size, height: size }, ink ? { marginLeft: -ink[0] * size } : null]}
        />
      ) : loaded ? (
        <Text
          aria-hidden
          allowFontScaling={false}
          style={[
            { fontFamily: regular.name, fontSize: size, lineHeight: size, color: tintColor },
            ink ? { width: size, marginLeft: -ink[0] * size } : null,
          ]}>
          {name}
        </Text>
      ) : null}
    </View>
  );
};
