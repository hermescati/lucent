import { FieldGroup, List, ListItem, Slider, type GlassFallback } from 'expo-lucent';
import { Stack } from 'expo-lucent/navigation';
import { useLocalSearchParams } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useEffect, useState } from 'react';
import { Image, Platform, StyleSheet, Text, View } from 'react-native';

import { useSettings } from '@/components/settings';
import {
  defaultSliderParams,
  rangeOf,
  sliderCode,
  sliderPropsOf,
  sliderSettings,
  type SliderParams,
  type SliderSettingKey,
} from '@/components/sliders';
import { usePalette } from '@/components/ui';

// What the slider sits on, to compare its track and its glass thumb over: the page, a photo, white, black, text.
const behinds = [
  { key: 'page', label: 'The page' },
  { key: 'photo', label: 'Photo' },
  { key: 'white', label: 'White' },
  { key: 'black', label: 'Black' },
  { key: 'text', label: 'Text' },
] as const;
const photo = require('@/assets/backdrop.jpg');

// Where "value" moves the slider to, as a fraction of the range: set from outside, as an app restoring a setting.
const presets = [0, 0.25, 0.5, 1];

const about =
  "Expo UI's Slider: SwiftUI's Slider on iOS, Lucent's recreation on Android, with iOS 26's ticks, neutral value, limits and thumbless style. Tap a row to change it; the slider above changes with it. Drag the thumb, tap the track, or hold the thumb.";

const listAbout = 'Sliders as list rows, as in Settings → Display & Brightness and Accessibility → Text Size.';

const prose =
  'Glass is mostly what’s behind it. This paragraph runs under the slider so its track and its thumb, which turns into a lens while held, can be read against text. ';

type Link = Partial<SliderParams> & { value?: string; behind?: string; glass?: string; fallback?: GlassFallback };

// A link can set any setting, the value (a fraction of the range) and what's behind (for measuring). Each link opens
// the page afresh.
export default function SlidersScreen() {
  const link = useLocalSearchParams<Link>();
  return <SlidersPage key={JSON.stringify(link)} link={link} />;
}

const format = (value: number) => (Number.isInteger(value) ? `${value}` : value.toFixed(2));

const SlidersPage = ({ link }: { link: Link }) => {
  const palette = usePalette();
  const headerHeight = useHeaderHeight();
  const [params, setParams] = useState<SliderParams>(() => ({
    ...defaultSliderParams,
    ...Object.fromEntries(Object.entries(link).filter(([key]) => key in sliderSettings)),
  }));
  // Kept as a fraction of the range, so changing the range keeps the thumb where it is.
  const [fraction, setFraction] = useState(() => (link.value !== undefined ? Number(link.value) : 0.5));
  const [changes, setChanges] = useState(0);
  const [sliding, setSliding] = useState<string>('—');
  const [brightness, setBrightness] = useState(0.7);
  const [textSize, setTextSize] = useState(3);
  const [behind, setBehind] = useState(() =>
    Math.max(
      0,
      behinds.findIndex((entry) => entry.key === link.behind),
    ),
  );
  // `glass` sets the playground's glass level (0 Clear, 0.5 Default, 1 Tinted) and `fallback` the glass fallback.
  const { set } = useSettings();
  useEffect(() => {
    if (link.glass !== undefined) set({ glassOpacity: Number(link.glass) });
    if (link.fallback !== undefined) set({ glassFallback: link.fallback });
    // Once, as the page opens: each link opens it afresh (see SlidersScreen).
  }, []);
  const shown = behinds[behind].key;
  const { min, max } = rangeOf(params);
  const value = min + fraction * (max - min);
  const cycle = (key: SliderSettingKey) =>
    setParams((now) => {
      const values = sliderSettings[key].values as readonly { key: string; label: string }[];
      const at = values.findIndex((entry) => entry.key === now[key]);
      return { ...now, [key]: values[(at + 1) % values.length].key };
    });
  const labelOf = (key: SliderSettingKey) =>
    (sliderSettings[key].values as readonly { key: string; label: string }[]).find((entry) => entry.key === params[key])
      ?.label;
  const nextPreset = () => setFraction((now) => presets.find((preset) => preset > now + 1e-6) ?? presets[0]);
  return (
    // The slider stays in view over the settings, as the Switches page's switch does.
    <View style={[styles.page, ios && { paddingTop: headerHeight }]}>
      <Stack.Screen options={{ title: 'Sliders', headerLargeTitle: false }} />
      <View
        style={[
          styles.stage,
          { backgroundColor: palette.background },
          !ios && { position: 'absolute', top: headerHeight, left: 0, right: 0, zIndex: 1 },
        ]}>
        {shown === 'page' ? null : shown === 'photo' ? (
          <Image source={photo} resizeMode="cover" style={StyleSheet.absoluteFill} />
        ) : shown === 'text' ? (
          <View style={[StyleSheet.absoluteFill, styles.prose, { backgroundColor: palette.surface }]}>
            <Text style={[styles.proseText, { color: palette.text }]}>{prose.repeat(4)}</Text>
          </View>
        ) : (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: shown === 'white' ? '#FFFFFF' : '#000000' }]} />
        )}
        <Slider
          {...sliderPropsOf(params)}
          value={value}
          onValueChange={(next) => {
            setFraction((next - min) / (max - min));
            setChanges((count) => count + 1);
          }}
          onSlidingStart={(at) => setSliding(`Started at ${format(at)}`)}
          onSlidingComplete={(at) => setSliding(`Ended at ${format(at)}`)}
        />
      </View>
      <View style={[styles.list, !ios && { marginTop: stageHeight }]}>
        <List>
          <FieldGroup.Section>
            <ListItem detail={format(value)} onPress={nextPreset}>
              value
            </ListItem>
            <ListItem detail={changes === 0 ? '—' : `${changes}`}>Changes</ListItem>
            <ListItem detail={sliding}>onSlidingStart / Complete</ListItem>
            <ListItem detail={behinds[behind].label} onPress={() => setBehind((at) => (at + 1) % behinds.length)}>
              Behind the slider
            </ListItem>
          </FieldGroup.Section>
          <FieldGroup.Section title="Slider">
            {(Object.keys(sliderSettings) as SliderSettingKey[]).map((key) => (
              <ListItem key={key} detail={labelOf(key)} onPress={() => cycle(key)}>
                {sliderSettings[key].label}
              </ListItem>
            ))}
            <FieldGroup.SectionFooter>{about}</FieldGroup.SectionFooter>
          </FieldGroup.Section>
          <FieldGroup.Section title="In a list">
            <Slider
              value={brightness}
              onValueChange={setBrightness}
              minimumValueIcon={{ sf: 'sun.min', md: 'brightness_low' }}
              maximumValueIcon={{ sf: 'sun.max', md: 'brightness_high' }}
              accessibilityLabel="Brightness"
            />
            <Slider
              value={textSize}
              onValueChange={setTextSize}
              min={0}
              max={6}
              step={1}
              ticks={7}
              minimumValueIcon={{ sf: 'textformat.size.smaller', md: 'text_decrease' }}
              maximumValueIcon={{ sf: 'textformat.size.larger', md: 'text_increase' }}
              accessibilityLabel="Text Size"
            />
            <FieldGroup.SectionFooter>{listAbout}</FieldGroup.SectionFooter>
          </FieldGroup.Section>
          <FieldGroup.Section title="Code">
            <FieldGroup.SectionFooter>{sliderCode(params)}</FieldGroup.SectionFooter>
          </FieldGroup.Section>
        </List>
      </View>
    </View>
  );
};

const ios = Platform.OS === 'ios';
const stageHeight = 200;

const styles = StyleSheet.create({
  page: { flex: 1 },
  // The slider, full width, with room to see both ends and the thumb's lens.
  stage: {
    height: stageHeight,
    alignItems: 'stretch',
    justifyContent: 'center',
    paddingHorizontal: 20,
    overflow: 'hidden',
  },
  prose: { padding: 16 },
  proseText: { fontSize: 15, lineHeight: 20 },
  list: { flex: 1 },
});
