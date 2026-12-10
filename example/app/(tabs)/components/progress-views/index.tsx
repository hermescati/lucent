import { FieldGroup, List, ListItem, ProgressView, type GlassFallback } from 'expo-lucent';
import { Stack } from 'expo-lucent/navigation';
import { useLocalSearchParams } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useEffect, useState } from 'react';
import { Image, Platform, StyleSheet, Text, View } from 'react-native';

import {
  defaultProgressParams,
  progressCode,
  progressPropsOf,
  progressSettings,
  type ProgressParams,
  type ProgressSettingKey,
  progressRowShown,
} from '@/components/progress-views';
import { useSettings } from '@/components/settings';
import { usePalette } from '@/components/ui';

// What the progress view sits on: the page, a photo, white, black, text.
const behinds = [
  { key: 'page', label: 'The page' },
  { key: 'photo', label: 'Photo' },
  { key: 'white', label: 'White' },
  { key: 'black', label: 'Black' },
  { key: 'text', label: 'Text' },
] as const;
const photo = require('@/assets/backdrop.jpg');

// Where "value" moves it to, as a fraction of `total`.
const presets = [0, 0.3, 0.7, 1];

const about =
  "SwiftUI's ProgressView on iOS, Lucent's recreation on Android. Tap a row to change it; the progress view above changes with it. Live fills it from empty over four seconds, again and again.";

const listAbout = 'Progress views as list rows: a download with its label and how far along it is.';

const prose =
  'A progress view shows how far along some work is, or, without a value, that it’s under way. This paragraph runs under it so it can be read against text. ';

type Link = Partial<ProgressParams> & { value?: string; behind?: string; glass?: string; fallback?: GlassFallback };

// A link can set any setting, the value (a fraction of `total`) and what's behind (for measuring). Each link opens the
// page afresh.
export default function ProgressViewsScreen() {
  const link = useLocalSearchParams<Link>();
  return <ProgressViewsPage key={JSON.stringify(link)} link={link} />;
}

const ProgressViewsPage = ({ link }: { link: Link }) => {
  const palette = usePalette();
  const headerHeight = useHeaderHeight();
  const [params, setParams] = useState<ProgressParams>(() => ({
    ...defaultProgressParams,
    ...Object.fromEntries(Object.entries(link).filter(([key]) => key in progressSettings)),
  }));
  const [fraction, setFraction] = useState(() => (link.value !== undefined ? Number(link.value) : 0.3));
  // The timer's span: ten seconds from when it's chosen (or the page opens), started again each time it or its
  // direction is chosen.
  const [span, setSpan] = useState(() => ({ lower: new Date(), upper: new Date(Date.now() + 10_000) }));
  const [behind, setBehind] = useState(() =>
    Math.max(
      0,
      behinds.findIndex((entry) => entry.key === link.behind),
    ),
  );
  const { set } = useSettings();
  useEffect(() => {
    if (link.glass !== undefined) set({ glassOpacity: Number(link.glass) });
    if (link.fallback !== undefined) set({ glassFallback: link.fallback });
    // Once, as the page opens: each link opens it afresh (see ProgressViewsScreen).
  }, []);
  // Live: fills from empty over four seconds, then again.
  useEffect(() => {
    if (params.live !== 'on') return;
    const id = setInterval(() => setFraction((now) => (now >= 1 ? 0 : Math.min(1, now + 0.025))), 100);
    return () => clearInterval(id);
  }, [params.live]);
  const shown = behinds[behind].key;
  const total = Number(params.total);
  const cycle = (key: ProgressSettingKey) =>
    setParams((now) => {
      const values = progressSettings[key].values as readonly { key: string; label: string }[];
      const at = values.findIndex((entry) => entry.key === now[key]);
      const next = { ...now, [key]: values[(at + 1) % values.length].key };
      // Choosing the timer, or its direction, starts its ten seconds again, so the change shows.
      if ((key === 'kind' && next.kind === 'timer') || key === 'countsDown')
        setSpan({ lower: new Date(), upper: new Date(Date.now() + 10_000) });
      return next;
    });
  const labelOf = (key: ProgressSettingKey) =>
    (progressSettings[key].values as readonly { key: string; label: string }[]).find(
      (entry) => entry.key === params[key],
    )?.label;
  const nextPreset = () => setFraction((now) => presets.find((preset) => preset > now + 1e-6) ?? presets[0]);
  const source =
    params.kind === 'value'
      ? { value: fraction * total }
      : params.kind === 'timer'
        ? { timerInterval: span }
        : { value: null };
  return (
    <View style={[styles.page, ios && { paddingTop: headerHeight }]}>
      <Stack.Screen options={{ title: 'Progress Views', headerLargeTitle: false }} />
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
        <ProgressView {...progressPropsOf(params)} {...source} />
      </View>
      <View style={[styles.list, !ios && { marginTop: stageHeight }]}>
        <List>
          <FieldGroup.Section>
            {params.kind === 'value' ? (
              <ListItem detail={`${Math.round(fraction * 100)}%`} onPress={nextPreset}>
                value
              </ListItem>
            ) : null}
            <ListItem detail={behinds[behind].label} onPress={() => setBehind((at) => (at + 1) % behinds.length)}>
              Behind the progress view
            </ListItem>
          </FieldGroup.Section>
          <FieldGroup.Section title="Progress View">
            {(Object.keys(progressSettings) as ProgressSettingKey[])
              .filter((key) => progressRowShown(key, params))
              .map((key) => (
                <ListItem key={key} detail={labelOf(key)} onPress={() => cycle(key)}>
                  {progressSettings[key].label}
                </ListItem>
              ))}
            <FieldGroup.SectionFooter>{about}</FieldGroup.SectionFooter>
          </FieldGroup.Section>
          <FieldGroup.Section title="In a list">
            <ProgressView value={0.45} label="Photos" currentValueLabel="450 of 1,000" />
            <ProgressView label="Preparing" />
            <FieldGroup.SectionFooter>{listAbout}</FieldGroup.SectionFooter>
          </FieldGroup.Section>
          <FieldGroup.Section title="Code">
            <FieldGroup.SectionFooter>{progressCode(params)}</FieldGroup.SectionFooter>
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
  // The progress view, centred; a bar runs the stage's width.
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
