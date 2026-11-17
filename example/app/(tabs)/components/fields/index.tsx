import { FieldGroup, List, ListItem } from 'expo-lucent';
import { Stack } from 'expo-lucent/navigation';
import { useRouter } from 'expo-router';
import { useState } from 'react';

import {
  defaultFieldParams,
  fieldCode,
  fieldHref,
  fieldSettings,
  type FieldParams,
  type FieldSettingKey,
} from '@/components/fields';

const about =
  "TextInput (SwiftUI's TextField, or SecureField with secureTextEntry, growing with multiline) and TextEditor, a box of text that scrolls inside. Apple's own on iOS, Lucent's recreation on Android. Tap a row to change it, then open the field.";

export default function FieldsScreen() {
  const router = useRouter();
  const [params, setParams] = useState<FieldParams>(defaultFieldParams);
  const cycle = (key: FieldSettingKey) =>
    setParams((now) => {
      const values = fieldSettings[key].values as readonly { key: string }[];
      const at = values.findIndex((value) => value.key === now[key]);
      return { ...now, [key]: values[(at + 1) % values.length].key };
    });
  const labelOf = (key: FieldSettingKey) =>
    (fieldSettings[key].values as readonly { key: string; label: string }[]).find((value) => value.key === params[key])
      ?.label;
  return (
    <>
      <Stack.Screen options={{ title: 'Text Fields' }} />
      <List>
        <FieldGroup.Section>
          <ListItem button onPress={() => router.push(fieldHref(params))}>
            Open the Field
          </ListItem>
        </FieldGroup.Section>
        <FieldGroup.Section title="Field">
          {(Object.keys(fieldSettings) as FieldSettingKey[]).map((key) => (
            <ListItem key={key} detail={labelOf(key)} onPress={() => cycle(key)}>
              {fieldSettings[key].label}
            </ListItem>
          ))}
          <FieldGroup.SectionFooter>{about}</FieldGroup.SectionFooter>
        </FieldGroup.Section>
        <FieldGroup.Section title="Code">
          <FieldGroup.SectionFooter>{fieldCode(params)}</FieldGroup.SectionFooter>
        </FieldGroup.Section>
      </List>
    </>
  );
}
