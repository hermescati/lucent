import { FieldGroup, List, ListItem } from 'expo-lucent';
import { Stack } from 'expo-lucent/navigation';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useCallback, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, TextInput } from 'react-native';

import { sheetHref, type SheetParams } from '@/components/sheets';
import { usePalette } from '@/components/ui';

const workspaces = ['Main', 'Agency', 'Sandbox'];
const rows = Array.from({ length: 40 }, (_, index) => `Row ${index + 1}`);

/** What the sheet shows: a short form, a long list to scroll, or one line, so detents and scrolling can be tried. */
export default function SheetScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<SheetParams>();
  const palette = usePalette();
  const [workspace, setWorkspace] = useState(workspaces[0]);
  // The refreshable list: a pull adds a row at the top after a moment, as a fetch would.
  const [listed, setListed] = useState(rows);
  const refresh = useCallback(async () => {
    await new Promise((done) => setTimeout(done, 1200));
    setListed((now) => [`New row ${now.length - rows.length + 1}`, ...now]);
  }, []);
  // Android has no automatic inset under the bar: the content starts below it.
  const headerHeight = useHeaderHeight();
  const under = Platform.OS === 'android' ? { paddingTop: headerHeight + styles.short.padding } : null;
  const header = (
    <>
      <Stack.Screen options={{ title: 'Filters' }} />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button onPress={() => router.back()}>Done</Stack.Toolbar.Button>
      </Stack.Toolbar>
    </>
  );
  // Under the sheet's bar, as a list sits: its insets follow the bar.
  if (params.content === 'short')
    return (
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={[styles.short, under]}>
        {header}
        <Text style={[styles.line, { color: palette.text }]}>A sheet with one line in it.</Text>
      </ScrollView>
    );
  // A field, to bring the keyboard up under the sheet.
  if (params.content === 'field')
    return (
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={[styles.short, under]}>
        {header}
        <TextInput
          placeholder="Campaign name"
          placeholderTextColor={palette.secondary}
          style={[styles.field, { color: palette.text, borderColor: palette.separator }]}
        />
      </ScrollView>
    );
  if (params.content === 'long' || params.content === 'refresh')
    return (
      <>
        {header}
        <List listStyle="plain" onRefresh={params.content === 'refresh' ? refresh : undefined}>
          {listed.map((row) => (
            <ListItem key={row}>{row}</ListItem>
          ))}
        </List>
      </>
    );
  return (
    <>
      {header}
      <List>
        <FieldGroup.Section title="Workspace">
          {workspaces.map((name) => (
            <ListItem
              key={name}
              accessory={name === workspace ? 'checkmark' : undefined}
              onPress={() => setWorkspace(name)}>
              {name}
            </ListItem>
          ))}
        </FieldGroup.Section>
        <FieldGroup.Section title="Period">
          <ListItem detail="Last 7 days" accessory="disclosure">
            Range
          </ListItem>
          <ListItem detail="UTC" accessory="disclosure">
            Timezone
          </ListItem>
        </FieldGroup.Section>
        <FieldGroup.Section>
          <ListItem button onPress={() => router.push(sheetHref(params as SheetParams))}>
            Open Another Sheet
          </ListItem>
          <ListItem button destructive onPress={() => setWorkspace(workspaces[0])}>
            Reset Filters
          </ListItem>
        </FieldGroup.Section>
      </List>
    </>
  );
}

const styles = StyleSheet.create({
  short: { padding: 20 },
  line: { fontSize: 17 },
  field: { fontSize: 17, height: 44, borderBottomWidth: StyleSheet.hairlineWidth },
});
