import { FieldGroup, List, ListItem, Stepper, type GlassFallback } from 'expo-lucent';
import { Stack } from 'expo-lucent/navigation';
import { useLocalSearchParams } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useEffect, useState } from 'react';
import { Image, Platform, StyleSheet, Text, View } from 'react-native';

import { useSettings } from '@/components/settings';
import {
  defaultStepperParams,
  rangeOf,
  stepperCode,
  stepperPropsOf,
  stepperSettings,
  type StepperParams,
  type StepperSettingKey,
  stepperRowShown,
} from '@/components/steppers';
import { usePalette } from '@/components/ui';

// What the stepper sits on: the page, a photo, white, black, text.
const behinds = [
  { key: 'page', label: 'The page' },
  { key: 'photo', label: 'Photo' },
  { key: 'white', label: 'White' },
  { key: 'black', label: 'Black' },
  { key: 'text', label: 'Text' },
] as const;
const photo = require('@/assets/backdrop.jpg');

// Where "value" moves the stepper to, as a fraction of the range: set from outside, as an app restoring a setting.
const presets = [0, 0.3, 1];

const about =
  "SwiftUI's Stepper on iOS, Lucent's recreation on Android. Tap a row to change it; the stepper above changes with it. Tap a side to step, or hold it to keep stepping.";

const listAbout = 'Steppers as list rows, their labels showing the value, as iOS lays out a labelled stepper.';

const prose =
  'A stepper shows no value itself, so the value it changes sits beside it. This paragraph runs under the stepper so it can be read against text. ';

type Link = Partial<StepperParams> & { value?: string; behind?: string; glass?: string; fallback?: GlassFallback };

// A link can set any setting, the value (a fraction of the range) and what's behind (for measuring). Each link opens
// the page afresh.
export default function SteppersScreen() {
  const link = useLocalSearchParams<Link>();
  return <SteppersPage key={JSON.stringify(link)} link={link} />;
}

const format = (value: number) => (Number.isInteger(value) ? `${value}` : value.toFixed(1));

const SteppersPage = ({ link }: { link: Link }) => {
  const palette = usePalette();
  const headerHeight = useHeaderHeight();
  const [params, setParams] = useState<StepperParams>(() => ({
    ...defaultStepperParams,
    ...Object.fromEntries(Object.entries(link).filter(([key]) => key in stepperSettings)),
  }));
  const { min, max, step } = rangeOf(params);
  const [value, setValue] = useState(() => {
    const at = link.value !== undefined ? Number(link.value) : 0.3;
    return Math.round((min + at * (max - min)) / step) * step;
  });
  const [changes, setChanges] = useState(0);
  const [stepping, setStepping] = useState<string>('—');
  const [guests, setGuests] = useState(2);
  const [nights, setNights] = useState(1);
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
    // Once, as the page opens: each link opens it afresh (see SteppersScreen).
  }, []);
  const shown = behinds[behind].key;
  const cycle = (key: StepperSettingKey) =>
    setParams((now) => {
      const values = stepperSettings[key].values as readonly { key: string; label: string }[];
      const at = values.findIndex((entry) => entry.key === now[key]);
      const next = { ...now, [key]: values[(at + 1) % values.length].key };
      // A new range keeps the value inside it.
      if (key === 'range') {
        const range = rangeOf(next);
        setValue((v) => Math.min(range.max, Math.max(range.min, Math.round(v / range.step) * range.step)));
      }
      return next;
    });
  const labelOf = (key: StepperSettingKey) =>
    (stepperSettings[key].values as readonly { key: string; label: string }[]).find(
      (entry) => entry.key === params[key],
    )?.label;
  const nextPreset = () => {
    const fraction = (value - min) / (max - min);
    const to = presets.find((preset) => preset > fraction + 1e-6) ?? presets[0];
    setValue(Math.round((min + to * (max - min)) / step) * step);
  };
  const changed = (next: number) => {
    setValue(next);
    setChanges((count) => count + 1);
  };
  // Rounded to the step's decimals, so 0.1 steps read 0.3, not 0.30000000000000004.
  const tidy = (next: number) => Number(next.toFixed(6));
  const handlers =
    params.steps === 'value'
      ? { value, onValueChange: changed, min, max, step }
      : {
          onIncrement: () => changed(tidy(value + step)),
          onDecrement: params.steps === 'both' ? () => changed(tidy(value - step)) : undefined,
        };
  return (
    <View style={[styles.page, ios && { paddingTop: headerHeight }]}>
      <Stack.Screen options={{ title: 'Steppers', headerLargeTitle: false }} />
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
        <Stepper
          {...stepperPropsOf(params)}
          {...handlers}
          label={params.label === 'quantity' ? `Quantity: ${format(value)}` : undefined}
          onSteppingStart={(at) => setStepping(`Started at ${format(at)}`)}
          onSteppingComplete={(at) => setStepping(`Ended at ${format(at)}`)}
        />
      </View>
      <View style={[styles.list, !ios && { marginTop: stageHeight }]}>
        <List>
          <FieldGroup.Section>
            <ListItem detail={format(value)} onPress={nextPreset}>
              value
            </ListItem>
            <ListItem detail={changes === 0 ? '—' : `${changes}`}>Changes</ListItem>
            <ListItem detail={stepping}>onSteppingStart / Complete</ListItem>
            <ListItem detail={behinds[behind].label} onPress={() => setBehind((at) => (at + 1) % behinds.length)}>
              Behind the stepper
            </ListItem>
          </FieldGroup.Section>
          <FieldGroup.Section title="Stepper">
            {(Object.keys(stepperSettings) as StepperSettingKey[])
              .filter((key) => stepperRowShown(key, params))
              .map((key) => (
                <ListItem key={key} detail={labelOf(key)} onPress={() => cycle(key)}>
                  {stepperSettings[key].label}
                </ListItem>
              ))}
            <FieldGroup.SectionFooter>{about}</FieldGroup.SectionFooter>
          </FieldGroup.Section>
          <FieldGroup.Section title="In a list">
            <Stepper label={`Guests: ${guests}`} value={guests} min={1} max={8} onValueChange={setGuests} />
            <Stepper label={`Nights: ${nights}`} value={nights} min={1} max={14} onValueChange={setNights} />
            <FieldGroup.SectionFooter>{listAbout}</FieldGroup.SectionFooter>
          </FieldGroup.Section>
          <FieldGroup.Section title="Code">
            <FieldGroup.SectionFooter>{stepperCode(params)}</FieldGroup.SectionFooter>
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
  // The stepper, centred; with a label, a full-width row.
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
