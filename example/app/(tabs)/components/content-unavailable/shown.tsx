import { ContentUnavailableView, List } from 'expo-lucent';
import { Stack } from 'expo-lucent/navigation';
import { useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  defaultUnavailableParams,
  unavailablePropsOf,
  unavailableSettings,
  type UnavailableParams,
} from '@/components/content-unavailable';
import { useSettings, type Settings } from '@/components/settings';
import { usePalette } from '@/components/ui';

/**
 * The view with the options page's settings, filling the screen as an app's empty state does: over the plain page, or
 * over an empty grouped list, as SwiftUI's `.overlay` on a `List` with nothing in it.
 */
export default function ShownScreen() {
  const link = useLocalSearchParams<Partial<UnavailableParams> & { scheme?: Settings['scheme'] }>();
  // `scheme` sets the playground's colour scheme, for measuring light and dark from a link.
  const { set } = useSettings();
  useEffect(() => {
    if (link.scheme !== undefined) set({ scheme: link.scheme });
  }, [link.scheme]);
  const params = {
    ...defaultUnavailableParams,
    ...Object.fromEntries(Object.entries(link).filter(([key]) => key in unavailableSettings)),
  } as UnavailableParams;
  const palette = usePalette();
  const view = <ContentUnavailableView {...unavailablePropsOf(params)} />;
  return (
    <>
      <Stack.Screen options={{ title: 'Campaigns', headerLargeTitle: (link as { large?: string }).large !== '0' }} />
      {params.behind === 'grouped' ? (
        <View style={styles.fill}>
          <List />
          <View style={StyleSheet.absoluteFill}>{view}</View>
        </View>
      ) : (
        <View style={[styles.fill, { backgroundColor: palette.background }]}>{view}</View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
