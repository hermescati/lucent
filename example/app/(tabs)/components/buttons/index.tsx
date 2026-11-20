import { Button, FieldGroup, List, ListItem, type GlassFallback } from 'expo-lucent';
import { Stack } from 'expo-lucent/navigation';
import { useLocalSearchParams } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useEffect, useState } from 'react';
import { Image, Platform, StyleSheet, Text, View } from 'react-native';

import {
  buttonCode,
  buttonPropsOf,
  buttonSettings,
  defaultButtonParams,
  type ButtonParams,
  type ButtonSettingKey,
} from '@/components/buttons';
import { useSettings } from '@/components/settings';
import { usePalette } from '@/components/ui';

// What the button sits on, to compare its glass and fills over: the page, a photo, plain white, plain black, text.
const behinds = [
  { key: 'page', label: 'The page' },
  { key: 'photo', label: 'Photo' },
  { key: 'white', label: 'White' },
  { key: 'black', label: 'Black' },
  { key: 'text', label: 'Text' },
] as const;
const photo = require('@/assets/backdrop.jpg');

const about =
  "Expo UI's Button: SwiftUI's on iOS, Lucent's recreation on Android, with iOS's styles, roles, sizes and shapes. Tap a row to change it; the button above changes with it.";

const prose =
  'Glass is mostly what’s behind it. This paragraph runs under the button so its edges, its blur and its label can be read against text, as iOS’s buttons often sit over a list or an article. ';

type Link = Partial<ButtonParams> & { behind?: string; glass?: string; fallback?: GlassFallback; swipeBack?: string };

// A link can set any setting and what's behind (for measuring). Each link, the first or one sent while the page is open,
// opens the page afresh with what it names.
export default function ButtonsScreen() {
  const link = useLocalSearchParams<Link>();
  return <ButtonsPage key={JSON.stringify(link)} link={link} />;
}

const ButtonsPage = ({ link }: { link: Link }) => {
  const palette = usePalette();
  const headerHeight = useHeaderHeight();
  const [params, setParams] = useState<ButtonParams>(() => ({
    ...defaultButtonParams,
    ...Object.fromEntries(Object.entries(link).filter(([key]) => key in buttonSettings)),
  }));
  const [behind, setBehind] = useState(() =>
    Math.max(
      0,
      behinds.findIndex((entry) => entry.key === link.behind),
    ),
  );
  const [presses, setPresses] = useState(0);
  const [swipeBack, setSwipeBack] = useState(link.swipeBack !== 'off');
  // `glass` sets the playground's glass level (0 Clear, 0.5 Default, 1 Tinted) and `fallback` the glass fallback.
  const { set } = useSettings();
  useEffect(() => {
    if (link.glass !== undefined) set({ glassOpacity: Number(link.glass) });
    if (link.fallback !== undefined) set({ glassFallback: link.fallback });
    // Once, as the page opens: each link opens it afresh (see ButtonsScreen).
  }, []);
  const shown = behinds[behind].key;
  const cycle = (key: ButtonSettingKey) =>
    setParams((now) => {
      const values = buttonSettings[key].values as readonly { key: string }[];
      const at = values.findIndex((value) => value.key === now[key]);
      return { ...now, [key]: values[(at + 1) % values.length].key };
    });
  const labelOf = (key: ButtonSettingKey) =>
    (buttonSettings[key].values as readonly { key: string; label: string }[]).find((value) => value.key === params[key])
      ?.label;
  return (
    // The button stays in view over the settings. iOS's list starts below it; Android's leaves room for the header
    // wherever it is, so it starts that much higher and scrolls under the button.
    <View style={[styles.page, ios && { paddingTop: headerHeight }]}>
      {/* With the swipe back on, a sideways drag from the button goes back, as on iOS; off, it's the button's to stretch. */}
      <Stack.Screen options={{ title: 'Buttons', headerLargeTitle: false, gestureEnabled: swipeBack }} />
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
        <Button {...buttonPropsOf(params)} onPress={() => setPresses((count) => count + 1)} />
      </View>
      {/* The list takes no margin of its own: it's moved down in a view around it. */}
      <View style={[styles.list, !ios && { marginTop: stageHeight }]}>
        <List>
          <FieldGroup.Section>
            <ListItem detail={presses === 0 ? '—' : `${presses}`}>Presses</ListItem>
            <ListItem detail={behinds[behind].label} onPress={() => setBehind((at) => (at + 1) % behinds.length)}>
              Behind the button
            </ListItem>
            <ListItem detail={swipeBack ? 'On' : 'Off'} onPress={() => setSwipeBack((on) => !on)}>
              Swipe back
            </ListItem>
          </FieldGroup.Section>
          <FieldGroup.Section title="Button">
            {(Object.keys(buttonSettings) as ButtonSettingKey[]).map((key) => (
              <ListItem key={key} detail={labelOf(key)} onPress={() => cycle(key)}>
                {buttonSettings[key].label}
              </ListItem>
            ))}
            <FieldGroup.SectionFooter>{about}</FieldGroup.SectionFooter>
          </FieldGroup.Section>
          <FieldGroup.Section title="Code">
            <FieldGroup.SectionFooter>{buttonCode(params)}</FieldGroup.SectionFooter>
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
  // The button, centred, with room for a full-width one to show its ends.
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
