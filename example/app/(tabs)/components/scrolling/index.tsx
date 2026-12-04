import { FieldGroup, List, ListItem } from 'expo-lucent';
import { Stack } from 'expo-lucent/navigation';
import { useRouter } from 'expo-router';
import { useState } from 'react';

import {
  defaultScrollParams,
  scrollCode,
  scrollSettings,
  type ScrollParams,
  type ScrollSettingKey,
} from '@/components/scrolling';

const about =
  "React Native's ScrollView: UIScrollView on iOS; on Android, Lucent's iOS physics on React Native's own scroll view. Tap a row to change it, then open the scroll view.";

export default function ScrollingScreen() {
  const router = useRouter();
  const [params, setParams] = useState<ScrollParams>(defaultScrollParams);
  const cycle = (key: ScrollSettingKey) =>
    setParams((now) => {
      const values = scrollSettings[key].values as readonly { key: string }[];
      const at = values.findIndex((value) => value.key === now[key]);
      return { ...now, [key]: values[(at + 1) % values.length].key };
    });
  const labelOf = (key: ScrollSettingKey) =>
    (scrollSettings[key].values as readonly { key: string; label: string }[]).find((value) => value.key === params[key])
      ?.label;
  return (
    <List>
      <Stack.Screen options={{ title: 'Scrolling' }} />
      <FieldGroup.Section>
        <ListItem
          accessory="disclosure"
          onPress={() => router.push({ pathname: '/components/scrolling/view', params })}>
          Open the scroll view
        </ListItem>
      </FieldGroup.Section>
      <FieldGroup.Section title="ScrollView">
        {(Object.keys(scrollSettings) as ScrollSettingKey[]).map((key) => (
          <ListItem key={key} detail={labelOf(key)} onPress={() => cycle(key)}>
            {scrollSettings[key].label}
          </ListItem>
        ))}
        <FieldGroup.SectionFooter>{about}</FieldGroup.SectionFooter>
      </FieldGroup.Section>
      <FieldGroup.Section title="Code">
        <FieldGroup.SectionFooter>{scrollCode(params)}</FieldGroup.SectionFooter>
      </FieldGroup.Section>
    </List>
  );
}
