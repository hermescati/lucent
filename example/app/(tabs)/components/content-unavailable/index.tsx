import { FieldGroup, List, ListItem, type GlassFallback } from 'expo-lucent';
import { Stack } from 'expo-lucent/navigation';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';

import {
  defaultUnavailableParams,
  unavailableCode,
  unavailableQuery,
  unavailableSettings,
  type UnavailableParams,
  type UnavailableSettingKey,
} from '@/components/content-unavailable';
import { useSettings } from '@/components/settings';

const about =
  "SwiftUI's ContentUnavailableView on iOS, Lucent's recreation on Android: an empty state that fills the space it's given. Tap a row to change it, then show it.";

type Link = Partial<UnavailableParams> & { glass?: string; fallback?: GlassFallback };

// A link can set any setting (for measuring). Each link opens the page afresh.
export default function ContentUnavailableScreen() {
  const link = useLocalSearchParams<Link>();
  return <ContentUnavailablePage key={JSON.stringify(link)} link={link} />;
}

const ContentUnavailablePage = ({ link }: { link: Link }) => {
  const router = useRouter();
  const [params, setParams] = useState<UnavailableParams>(() => ({
    ...defaultUnavailableParams,
    ...Object.fromEntries(Object.entries(link).filter(([key]) => key in unavailableSettings)),
  }));
  const { set } = useSettings();
  useEffect(() => {
    if (link.glass !== undefined) set({ glassOpacity: Number(link.glass) });
    if (link.fallback !== undefined) set({ glassFallback: link.fallback });
    // Once, as the page opens: each link opens it afresh (see ContentUnavailableScreen).
  }, []);
  const cycle = (key: UnavailableSettingKey) =>
    setParams((now) => {
      const values = unavailableSettings[key].values as readonly { key: string }[];
      const at = values.findIndex((value) => value.key === now[key]);
      return { ...now, [key]: values[(at + 1) % values.length].key };
    });
  const labelOf = (key: UnavailableSettingKey) =>
    (unavailableSettings[key].values as readonly { key: string; label: string }[]).find(
      (value) => value.key === params[key],
    )?.label;
  const query = unavailableQuery(params);
  return (
    <>
      <Stack.Screen options={{ title: 'Content Unavailable' }} />
      <List>
        <FieldGroup.Section>
          <ListItem
            accessory="disclosure"
            onPress={() => router.push(`/components/content-unavailable/shown${query ? `?${query}` : ''}` as Href)}>
            Show It
          </ListItem>
        </FieldGroup.Section>
        <FieldGroup.Section title="ContentUnavailableView">
          {(Object.keys(unavailableSettings) as UnavailableSettingKey[]).map((key) => (
            <ListItem key={key} detail={labelOf(key)} onPress={() => cycle(key)}>
              {unavailableSettings[key].label}
            </ListItem>
          ))}
          <FieldGroup.SectionFooter>{about}</FieldGroup.SectionFooter>
        </FieldGroup.Section>
        <FieldGroup.Section title="Code">
          <FieldGroup.SectionFooter>{unavailableCode(params)}</FieldGroup.SectionFooter>
        </FieldGroup.Section>
      </List>
    </>
  );
};
