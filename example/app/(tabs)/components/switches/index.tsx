import { FieldGroup, List, ListItem, Switch, type GlassFallback } from 'expo-lucent';
import { Stack } from 'expo-lucent/navigation';
import { useLocalSearchParams } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useEffect, useState } from 'react';
import { Image, Platform, StyleSheet, Text, View } from 'react-native';

import { useSettings } from '@/components/settings';
import {
  defaultSwitchParams,
  settleSwitchParams,
  switchCode,
  switchPropsOf,
  switchSettings,
  switchValuesFor,
  type SwitchParams,
  type SwitchSettingKey,
} from '@/components/switches';
import { usePalette } from '@/components/ui';

// What the switch sits on, to compare its track and its glass thumb over: the page, a photo, white, black, text.
const behinds = [
  { key: 'page', label: 'The page' },
  { key: 'photo', label: 'Photo' },
  { key: 'white', label: 'White' },
  { key: 'black', label: 'Black' },
  { key: 'text', label: 'Text' },
] as const;
const photo = require('@/assets/backdrop.jpg');

const about =
  "Expo UI's Switch: SwiftUI's Toggle on iOS, Lucent's recreation on Android, with SwiftUI's switch and button styles. Tap a row to change it; the switch above changes with it. Tap the switch, hold it, or drag its thumb.";

const listAbout =
  'Switches as the trailing content of list rows, as in Settings. A sideways drag that starts on a switch stays with it.';

const prose =
  'Glass is mostly what’s behind it. This paragraph runs under the switch so its track and its thumb, which turns into a lens while held, can be read against text. ';

type Link = Partial<SwitchParams> & { value?: string; behind?: string; glass?: string; fallback?: GlassFallback };

// A link can set any setting, the value and what's behind (for measuring). Each link opens the page afresh.
export default function SwitchesScreen() {
  const link = useLocalSearchParams<Link>();
  return <SwitchesPage key={JSON.stringify(link)} link={link} />;
}

const SwitchesPage = ({ link }: { link: Link }) => {
  const palette = usePalette();
  const headerHeight = useHeaderHeight();
  const [params, setParams] = useState<SwitchParams>(() =>
    settleSwitchParams({
      ...defaultSwitchParams,
      ...Object.fromEntries(Object.entries(link).filter(([key]) => key in switchSettings)),
    }),
  );
  const [on, setOn] = useState(link.value !== 'off');
  const [changes, setChanges] = useState(0);
  const [wifi, setWifi] = useState(true);
  const [bluetooth, setBluetooth] = useState(false);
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
    // Once, as the page opens: each link opens it afresh (see SwitchesScreen).
  }, []);
  const shown = behinds[behind].key;
  const cycle = (key: SwitchSettingKey) =>
    setParams((now) => {
      const values = switchValuesFor(key, now);
      const at = values.findIndex((value) => value.key === now[key]);
      return settleSwitchParams({ ...now, [key]: values[(at + 1) % values.length].key });
    });
  const labelOf = (key: SwitchSettingKey) =>
    (switchSettings[key].values as readonly { key: string; label: string }[]).find((value) => value.key === params[key])
      ?.label;
  return (
    // The switch stays in view over the settings, as the Buttons page's button does.
    <View style={[styles.page, ios && { paddingTop: headerHeight }]}>
      <Stack.Screen options={{ title: 'Switches', headerLargeTitle: false }} />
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
        <Switch
          {...switchPropsOf(params)}
          value={on}
          onValueChange={(next) => {
            setOn(next);
            setChanges((count) => count + 1);
          }}
        />
      </View>
      <View style={[styles.list, !ios && { marginTop: stageHeight }]}>
        <List>
          <FieldGroup.Section>
            {/* Set from outside, as an app restoring a setting would: the switch slides on its own. */}
            <ListItem detail={on ? 'On' : 'Off'} onPress={() => setOn((now) => !now)}>
              value
            </ListItem>
            <ListItem detail={changes === 0 ? '—' : `${changes}`}>Changes</ListItem>
            <ListItem detail={behinds[behind].label} onPress={() => setBehind((at) => (at + 1) % behinds.length)}>
              Behind the switch
            </ListItem>
          </FieldGroup.Section>
          <FieldGroup.Section title="Switch">
            {(Object.keys(switchSettings) as SwitchSettingKey[]).map((key) => (
              <ListItem key={key} detail={labelOf(key)} onPress={() => cycle(key)}>
                {switchSettings[key].label}
              </ListItem>
            ))}
            <FieldGroup.SectionFooter>{about}</FieldGroup.SectionFooter>
          </FieldGroup.Section>
          <FieldGroup.Section title="In a list">
            <ListItem trailing={<Switch value={wifi} onValueChange={setWifi} accessibilityLabel="Wi-Fi" />}>
              Wi-Fi
            </ListItem>
            <ListItem
              trailing={<Switch value={bluetooth} onValueChange={setBluetooth} accessibilityLabel="Bluetooth" />}>
              Bluetooth
            </ListItem>
            <ListItem
              disabled
              trailing={
                <Switch value={false} onValueChange={() => {}} accessibilityLabel="Personal Hotspot" disabled />
              }>
              Personal Hotspot
            </ListItem>
            <FieldGroup.SectionFooter>{listAbout}</FieldGroup.SectionFooter>
          </FieldGroup.Section>
          <FieldGroup.Section title="Code">
            <FieldGroup.SectionFooter>{switchCode(params)}</FieldGroup.SectionFooter>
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
  // The switch, centred, with room for a full-width row to show both ends.
  stage: {
    height: stageHeight,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    overflow: 'hidden',
  },
  prose: { padding: 16 },
  proseText: { fontSize: 15, lineHeight: 20 },
  list: { flex: 1 },
});
