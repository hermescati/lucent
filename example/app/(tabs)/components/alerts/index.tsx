import { FieldGroup, List, ListItem, type GlassFallback } from 'expo-lucent';
import { Stack } from 'expo-lucent/navigation';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import {
  alertCode,
  alertOptionsFor,
  alertSettings,
  defaultAlertParams,
  showAlert,
  type AlertParams,
  type AlertSettingKey,
} from '@/components/alerts';
import { useSettings } from '@/components/settings';

// What the page shows behind the alert, to compare its glass and the dimming over: the settings themselves, a photo,
// plain white or plain black.
const behinds = [
  { key: 'settings', label: 'Settings' },
  { key: 'photo', label: 'Photo' },
  { key: 'white', label: 'White' },
  { key: 'black', label: 'Black' },
  { key: 'all-black', label: 'Black, whole page' },
] as const;
const photo = require('@/assets/backdrop.jpg');

const about =
  "React Native's Alert, as Expo apps show alerts: UIKit's alert on iOS, Lucent's recreation of it on Android. Tap a row to change it, then show the alert.";

type Link = Partial<AlertParams> & { behind?: string; show?: string; glass?: string; fallback?: GlassFallback };

// A link can set any setting, what's behind, and `show` to show the alert as the page opens (for measuring). Each link,
// the first or one sent while the page is open, opens the page afresh with what it names.
export default function AlertsScreen() {
  const link = useLocalSearchParams<Link>();
  return <AlertsPage key={JSON.stringify(link)} link={link} />;
}

const AlertsPage = ({ link }: { link: Link }) => {
  const [params, setParams] = useState<AlertParams>(() => ({
    ...defaultAlertParams,
    ...Object.fromEntries(Object.entries(link).filter(([key]) => key in alertSettings)),
  }));
  const [behind, setBehind] = useState(() =>
    Math.max(
      0,
      behinds.findIndex((entry) => entry.key === link.behind),
    ),
  );
  const [result, setResult] = useState<string>('—');
  // `glass` sets the playground's glass level (0 Clear, 0.5 Default, 1 Tinted) and `fallback` the glass fallback ('auto'
  // or 'solid') before the alert shows.
  const { set } = useSettings();
  useEffect(() => {
    if (link.glass !== undefined) set({ glassOpacity: Number(link.glass) });
    if (link.fallback !== undefined) set({ glassFallback: link.fallback });
    if (link.show === undefined) return;
    const timer = setTimeout(() => showAlert(params, setResult), 800);
    return () => clearTimeout(timer);
    // Once, as the page opens: each link opens it afresh (see AlertsScreen).
  }, []);
  const shown = behinds[behind].key;
  const cycle = (key: AlertSettingKey) =>
    setParams((now) => {
      const values = alertSettings[key].values as readonly { key: string }[];
      const at = values.findIndex((value) => value.key === now[key]);
      return { ...now, [key]: values[(at + 1) % values.length].key };
    });
  const labelOf = (key: AlertSettingKey) =>
    (alertSettings[key].values as readonly { key: string; label: string }[]).find((value) => value.key === params[key])
      ?.label;
  return (
    <>
      <Stack.Screen options={{ title: 'Alerts' }} />
      <List>
        <FieldGroup.Section>
          <ListItem button onPress={() => showAlert(params, setResult)}>
            Show Alert
          </ListItem>
          <ListItem detail={result}>Last pressed</ListItem>
          <ListItem detail={behinds[behind].label} onPress={() => setBehind((at) => (at + 1) % behinds.length)}>
            Behind the alert
          </ListItem>
        </FieldGroup.Section>
        <FieldGroup.Section title="Alert">
          {alertOptionsFor(params.kind).map((key) => (
            <ListItem key={key} detail={labelOf(key)} onPress={() => cycle(key)}>
              {alertSettings[key].label}
            </ListItem>
          ))}
          <FieldGroup.SectionFooter>{about}</FieldGroup.SectionFooter>
        </FieldGroup.Section>
        <FieldGroup.Section title="Code">
          <FieldGroup.SectionFooter>{alertCode(params)}</FieldGroup.SectionFooter>
        </FieldGroup.Section>
      </List>
      {shown === 'settings' ? null : (
        <View pointerEvents="none" style={shown === 'all-black' ? StyleSheet.absoluteFill : styles.behind}>
          {shown === 'photo' ? (
            <Image source={photo} resizeMode="cover" style={StyleSheet.absoluteFill} />
          ) : (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: shown === 'white' ? '#FFFFFF' : '#000000' }]} />
          )}
        </View>
      )}
    </>
  );
};

const styles = StyleSheet.create({
  // Below the first section, so Show Alert stays in reach.
  behind: { position: 'absolute', top: '36%', left: 0, right: 0, bottom: 0 },
});
