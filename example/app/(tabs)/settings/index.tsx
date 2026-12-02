import { Slider, isLiquidGlassAvailable, setGlassFallback, type GlassFallback } from 'expo-lucent';
import { Stack } from 'expo-lucent/navigation';
import { Platform, Pressable, StyleSheet, Text } from 'react-native';

import { accents, serifFamily, useSettings, type Scheme, type TypefaceChoice } from '@/components/settings';
import { Code, Options, Page, Row, Section, Swatches, prop, usePalette } from '@/components/ui';

export default function SettingsScreen() {
  const palette = usePalette();
  const { scheme, tint, glassOpacity, typeface, glassFallback, set, reset } = useSettings();

  return (
    <Page>
      <Stack.Screen options={{ title: 'Settings' }} />
      <Section title="Theme" footer="These are LucentProvider's props, applied to the whole app.">
        <Row label="colorScheme" stacked>
          <Options<Scheme>
            options={[
              { label: 'Auto', value: 'auto' },
              { label: 'Light', value: 'light' },
              { label: 'Dark', value: 'dark' },
            ]}
            value={scheme}
            onChange={(next) => set({ scheme: next })}
          />
        </Row>
        <Row label="tintColor" detail={accents.find((accent) => accent.color === tint)?.name} stacked>
          <Swatches colors={accents} value={tint} onChange={(color) => color && set({ tint: color })} />
        </Row>
        <Row
          label="glassOpacity"
          detail={`${glassOpacity.toFixed(2)}${Platform.OS === 'ios' ? ' · Android only; iOS uses the system setting' : ''}`}
          stacked>
          <Slider value={glassOpacity} onValueChange={(next) => set({ glassOpacity: next })} min={0} max={1} />
        </Row>
        <Row
          label="typeface"
          detail={
            Platform.OS === 'ios' ? 'Bar titles, toolbar text and tab labels on iOS' : 'Inter by default on Android'
          }
          stacked
          last>
          <Options<TypefaceChoice>
            options={[
              { label: 'Default', value: 'default' },
              { label: 'System', value: 'system' },
              { label: 'Serif', value: 'serif' },
            ]}
            value={typeface}
            onChange={(next) => set({ typeface: next })}
          />
        </Row>
      </Section>

      <Code>
        {`<LucentProvider${prop('colorScheme', scheme, 'auto')} tintColor="${tint}"${prop('glassOpacity', Number(glassOpacity.toFixed(2)), 0.5)}${typeface === 'default' ? '' : ` typeface="${typeface === 'system' ? 'system' : serifFamily}"`}>
  {children}
</LucentProvider>`}
      </Code>

      <Section title="Device">
        <Row label="Platform" detail={`${Platform.OS} ${Platform.Version}`} />
        {Platform.OS === 'android' ? (
          <Row label="setGlassFallback" detail="Draw the solid fallback here: liquid glass needs Android 13" stacked>
            <Options<GlassFallback>
              options={[
                { label: 'Liquid glass', value: 'auto' },
                { label: 'Solid', value: 'solid' },
              ]}
              value={glassFallback}
              onChange={(next) => {
                // Before the re-render, so isLiquidGlassAvailable() below already answers for it.
                setGlassFallback(next);
                set({ glassFallback: next });
              }}
            />
          </Row>
        ) : null}
        <Row label="isLiquidGlassAvailable()" detail={String(isLiquidGlassAvailable())} last />
      </Section>

      <Pressable onPress={reset} style={[styles.reset, { backgroundColor: palette.surface }]}>
        <Text style={[styles.resetText, { color: tint }]}>Reset to defaults</Text>
      </Pressable>
    </Page>
  );
}

const styles = StyleSheet.create({
  reset: {
    borderRadius: 26,
    borderCurve: 'continuous',
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetText: {
    fontSize: 17,
  },
});
