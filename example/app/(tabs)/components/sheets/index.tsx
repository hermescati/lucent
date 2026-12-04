import { FieldGroup, List, ListItem } from 'expo-lucent';
import { Stack } from 'expo-lucent/navigation';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import {
  defaultSheetParams,
  sheetCode,
  sheetHref,
  sheetSettings,
  type SheetParams,
  type SheetSettingKey,
} from '@/components/sheets';

// What the lower part of the page shows, under a medium sheet, to compare its glass over: the settings themselves, a
// photo, plain white or plain black. It draws over the rows below it, which take taps still.
const unders = [
  { key: 'settings', label: 'Settings' },
  { key: 'photo', label: 'Photo' },
  { key: 'white', label: 'White' },
  { key: 'black', label: 'Black' },
] as const;
const photo = require('@/assets/backdrop.jpg');

const about =
  "A Stack screen presented as a sheet (presentation: 'formSheet'): UIKit's sheet on iOS, Lucent's recreation of it on Android. Tap a row to change it, then present the sheet.";

export default function SheetsScreen() {
  const router = useRouter();
  const [params, setParams] = useState<SheetParams>(defaultSheetParams);
  const [under, setUnder] = useState(0);
  const shown = unders[under].key;
  const cycle = (key: SheetSettingKey) =>
    setParams((now) => {
      const values = sheetSettings[key].values as readonly { key: string }[];
      const at = values.findIndex((value) => value.key === now[key]);
      return { ...now, [key]: values[(at + 1) % values.length].key };
    });
  const labelOf = (key: SheetSettingKey) =>
    (sheetSettings[key].values as readonly { key: string; label: string }[]).find((value) => value.key === params[key])
      ?.label;
  return (
    <>
      <Stack.Screen options={{ title: 'Sheets' }} />
      <List>
        <FieldGroup.Section>
          <ListItem button onPress={() => router.push(sheetHref(params))}>
            Present Sheet
          </ListItem>
          <ListItem detail={unders[under].label} onPress={() => setUnder((at) => (at + 1) % unders.length)}>
            Under the sheet
          </ListItem>
        </FieldGroup.Section>
        <FieldGroup.Section title="Sheet">
          {(Object.keys(sheetSettings) as SheetSettingKey[]).map((key) => (
            <ListItem key={key} detail={labelOf(key)} onPress={() => cycle(key)}>
              {sheetSettings[key].label}
            </ListItem>
          ))}
          <FieldGroup.SectionFooter>{about}</FieldGroup.SectionFooter>
        </FieldGroup.Section>
        <FieldGroup.Section title="Code">
          <FieldGroup.SectionFooter>{sheetCode(params)}</FieldGroup.SectionFooter>
        </FieldGroup.Section>
      </List>
      {shown === 'settings' ? null : (
        <View pointerEvents="none" style={styles.under}>
          {shown === 'photo' ? (
            <Image source={photo} resizeMode="cover" style={StyleSheet.absoluteFill} />
          ) : (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: shown === 'white' ? '#FFFFFF' : '#000000' }]} />
          )}
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  under: { position: 'absolute', top: '36%', left: 0, right: 0, bottom: 0 },
});
