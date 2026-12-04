import { FieldGroup, List, ListItem, SegmentedControl, type GlassFallback } from 'expo-lucent';
import { Stack } from 'expo-lucent/navigation';
import { useLocalSearchParams } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useEffect, useState } from 'react';
import { Image, Platform, StyleSheet, Text, View } from 'react-native';

import {
  defaultSegmentedParams,
  segmentedCode,
  segmentedPropsOf,
  segmentedSettings,
  type SegmentedParams,
  type SegmentedSettingKey,
} from '@/components/segmented-controls';
import { useSettings, type Scheme } from '@/components/settings';
import { usePalette } from '@/components/ui';

// What the control sits on, to compare its track, thumb and glass over: the page, a photo, plain white, plain black, text.
const behinds = [
  { key: 'page', label: 'The page' },
  { key: 'photo', label: 'Photo' },
  { key: 'white', label: 'White' },
  { key: 'black', label: 'Black' },
  { key: 'text', label: 'Text' },
] as const;
const photo = require('@/assets/backdrop.jpg');

const about =
  "Expo UI's segmented control: SwiftUI's segmented picker on iOS, Lucent's recreation on Android, with SwiftUI's control sizes and symbol segments. Tap a segment or drag the thumb; tap a row to change a prop.";

const prose =
  'Glass is mostly what’s behind it. This paragraph runs under the control so its track, its thumb and the glass it lifts into can be read against text. ';

type Link = Partial<SegmentedParams> & {
  behind?: string;
  glass?: string;
  fallback?: GlassFallback;
  scheme?: Scheme;
  /** Milliseconds: moves the selection to the next segment this often, for recording the slide without a touch. */
  step?: string;
};

// A link can set any setting and what's behind (for measuring). Each link, the first or one sent while the page is open,
// opens the page afresh with what it names.
export default function SegmentedControlsScreen() {
  const link = useLocalSearchParams<Link>();
  return <SegmentedControlsPage key={JSON.stringify(link)} link={link} />;
}

const SegmentedControlsPage = ({ link }: { link: Link }) => {
  const palette = usePalette();
  const headerHeight = useHeaderHeight();
  const [params, setParams] = useState<SegmentedParams>(() => ({
    ...defaultSegmentedParams,
    ...Object.fromEntries(Object.entries(link).filter(([key]) => key in segmentedSettings)),
  }));
  const [index, setIndex] = useState(() => Number(params.selected));
  const [changes, setChanges] = useState<string[]>([]);
  const [behind, setBehind] = useState(() =>
    Math.max(
      0,
      behinds.findIndex((entry) => entry.key === link.behind),
    ),
  );
  // `glass` sets the playground's glass level (0 Clear, 0.5 Default, 1 Tinted), `fallback` the glass fallback and
  // `scheme` light or dark.
  const { set } = useSettings();
  useEffect(() => {
    if (link.glass !== undefined) set({ glassOpacity: Number(link.glass) });
    if (link.fallback !== undefined) set({ glassFallback: link.fallback });
    if (link.scheme !== undefined) set({ scheme: link.scheme });
    // Once, as the page opens: each link opens it afresh (see SegmentedControlsScreen).
  }, []);
  const count = segmentedPropsOf(params).values?.length ?? 0;
  useEffect(() => {
    const every = Number(link.step);
    if (!every || count === 0) return;
    const timer = setInterval(() => setIndex((at) => (at + 1) % count), every);
    return () => clearInterval(timer);
  }, [link.step, count]);
  const shown = behinds[behind].key;
  const cycle = (key: SegmentedSettingKey) => {
    const values = segmentedSettings[key].values as readonly { key: string; label: string }[];
    const at = values.findIndex((value) => value.key === params[key]);
    const next = values[(at + 1) % values.length].key;
    setParams((now) => ({ ...now, [key]: next }));
    if (key === 'selected') setIndex(Number(next));
  };
  const labelOf = (key: SegmentedSettingKey) =>
    (segmentedSettings[key].values as readonly { key: string; label: string }[]).find(
      (value) => value.key === params[key],
    )?.label;
  const props = segmentedPropsOf(params);
  return (
    // The control stays in view over the settings. iOS's list starts below it; Android's leaves room for the header
    // wherever it is, so it starts that much higher and scrolls under the control.
    <View style={[styles.page, ios && { paddingTop: headerHeight }]}>
      <Stack.Screen options={{ title: 'Segmented Controls', headerLargeTitle: false }} />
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
        <SegmentedControl
          {...props}
          // Filling the row is the page's doing (it stretches), as an app lays the control out.
          style={props.style ?? styles.fill}
          selectedIndex={index}
          onChange={(event) => {
            const { selectedSegmentIndex, value } = event.nativeEvent;
            setIndex(selectedSegmentIndex);
            setChanges((now) => [...now.slice(-2), `${selectedSegmentIndex} ${value}`]);
          }}
        />
      </View>
      {/* The list takes no margin of its own: it's moved down in a view around it. */}
      <View style={[styles.list, !ios && { marginTop: stageHeight }]}>
        <List>
          <FieldGroup.Section>
            <ListItem detail={changes.length === 0 ? '—' : changes.join(' · ')}>onChange</ListItem>
            <ListItem detail={behinds[behind].label} onPress={() => setBehind((at) => (at + 1) % behinds.length)}>
              Behind the control
            </ListItem>
          </FieldGroup.Section>
          <FieldGroup.Section title="Segmented control">
            {(Object.keys(segmentedSettings) as SegmentedSettingKey[]).map((key) => (
              <ListItem key={key} detail={labelOf(key)} onPress={() => cycle(key)}>
                {segmentedSettings[key].label}
              </ListItem>
            ))}
            <FieldGroup.SectionFooter>{about}</FieldGroup.SectionFooter>
          </FieldGroup.Section>
          <FieldGroup.Section title="Code">
            <FieldGroup.SectionFooter>{segmentedCode(params)}</FieldGroup.SectionFooter>
          </FieldGroup.Section>
        </List>
      </View>
    </View>
  );
};

const ios = Platform.OS === 'ios';
const stageHeight = 160;

const styles = StyleSheet.create({
  page: { flex: 1 },
  // The control, centred, with the page's margins either side.
  stage: {
    height: stageHeight,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    overflow: 'hidden',
  },
  fill: { alignSelf: 'stretch' },
  prose: { padding: 16 },
  proseText: { fontSize: 15, lineHeight: 20 },
  list: { flex: 1 },
});
