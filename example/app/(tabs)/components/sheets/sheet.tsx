import { FieldGroup, List, ListItem } from 'expo-lucent';
import { Stack } from 'expo-lucent/navigation';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { SheetParams } from '@/components/sheets';
import { usePalette } from '@/components/ui';

const workspaces = ['Main', 'Agency', 'Sandbox'];
const rows = Array.from({ length: 40 }, (_, index) => `Row ${index + 1}`);

/** What the sheet shows: a short form, a long list to scroll, or one line, so detents and scrolling can be tried. */
export default function SheetScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<SheetParams>();
  const palette = usePalette();
  const [workspace, setWorkspace] = useState(workspaces[0]);
  const header = (
    <>
      <Stack.Screen options={{ title: 'Filters' }} />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button onPress={() => router.back()}>Done</Stack.Toolbar.Button>
      </Stack.Toolbar>
    </>
  );
  if (params.content === 'short')
    return (
      <View style={styles.short}>
        {header}
        <Text style={[styles.line, { color: palette.text }]}>A sheet with one line in it.</Text>
      </View>
    );
  if (params.content === 'long')
    return (
      <>
        {header}
        <List listStyle="plain">
          {rows.map((row) => (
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
});
