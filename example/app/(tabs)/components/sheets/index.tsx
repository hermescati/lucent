import { FieldGroup, List, ListItem } from 'expo-lucent';
import { Stack } from 'expo-lucent/navigation';
import { useRouter } from 'expo-router';
import { useState } from 'react';

import {
  defaultSheetParams,
  sheetCode,
  sheetHref,
  sheetSettings,
  type SheetParams,
  type SheetSettingKey,
} from '@/components/sheets';

const about =
  "A Stack screen presented as a sheet (presentation: 'formSheet'): UIKit's sheet on iOS, Lucent's recreation of it on Android. Tap a row to change it, then present the sheet.";

export default function SheetsScreen() {
  const router = useRouter();
  const [params, setParams] = useState<SheetParams>(defaultSheetParams);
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
    </>
  );
}
