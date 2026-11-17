import { FieldGroup, List, ListItem } from 'expo-lucent';
import { Stack } from 'expo-lucent/navigation';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { useFieldDemo } from '@/components/field-demo';
import {
  aloneHref,
  defaultFieldParams,
  fieldCode,
  fieldKinds,
  fieldSettings,
  type FieldKind,
  type FieldParams,
  type FieldSettingKey,
} from '@/components/fields';

/** One field: live in a form row, the options it takes under it, its ref and events, and the code. */
export default function FieldScreen() {
  const router = useRouter();
  const kind = (useLocalSearchParams<{ kind: FieldKind }>().kind ?? 'text') as FieldKind;
  const { name, options } = fieldKinds[kind] ?? fieldKinds.text;
  const [params, setParams] = useState<FieldParams>(defaultFieldParams);
  const cycle = (key: FieldSettingKey) =>
    setParams((now) => {
      const values = fieldSettings[key].values as readonly { key: string }[];
      const at = values.findIndex((value) => value.key === now[key]);
      return { ...now, [key]: values[(at + 1) % values.length].key };
    });
  const { field, methods, call, events } = useFieldDemo(kind, params);
  const labelOf = (key: FieldSettingKey) =>
    (fieldSettings[key].values as readonly { key: string; label: string }[]).find((value) => value.key === params[key])
      ?.label;
  return (
    <>
      <Stack.Screen options={{ title: name }} />
      <List>
        <FieldGroup.Section title="In a Form">{field}</FieldGroup.Section>
        <FieldGroup.Section title="Options">
          {options.map((key) => (
            <ListItem key={key} detail={labelOf(key)} onPress={() => cycle(key)}>
              {fieldSettings[key].label}
            </ListItem>
          ))}
          <ListItem accessory="disclosure" onPress={() => router.push(aloneHref(kind, params))}>
            Show It on Its Own
          </ListItem>
        </FieldGroup.Section>
        <FieldGroup.Section title="Ref">
          {methods.map((method) => (
            <ListItem key={method} button onPress={() => call(method)}>
              {method}
            </ListItem>
          ))}
          <FieldGroup.SectionFooter>{events}</FieldGroup.SectionFooter>
        </FieldGroup.Section>
        <FieldGroup.Section title="Code">
          <FieldGroup.SectionFooter>{fieldCode(kind, params)}</FieldGroup.SectionFooter>
        </FieldGroup.Section>
      </List>
    </>
  );
}
