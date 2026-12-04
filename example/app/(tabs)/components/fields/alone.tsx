import { Stack } from 'expo-lucent/navigation';
import { useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useFieldDemo } from '@/components/field-demo';
import { defaultFieldParams, fieldKinds, type FieldKind, type FieldParams } from '@/components/fields';
import { useSettings } from '@/components/settings';
import { Page, usePalette } from '@/components/ui';

/** A field outside any list, with the options set on its page: bare text, as SwiftUI draws one on its own. */
export default function AloneScreen() {
  const { kind = 'text', ...given } = useLocalSearchParams<Partial<FieldParams> & { kind?: FieldKind }>();
  const params = { ...defaultFieldParams, ...given } as FieldParams;
  const palette = usePalette();
  const { tint } = useSettings();
  const { field, methods, call, events } = useFieldDemo(kind, params);
  return (
    <>
      <Stack.Screen options={{ title: fieldKinds[kind]?.name ?? 'Field' }} />
      <Page>
        <View style={styles.field}>{field}</View>
        <View style={styles.buttons}>
          {methods.map((method) => (
            <Pressable key={method} onPress={() => call(method)} hitSlop={8}>
              <Text style={[styles.button, { color: tint }]}>{method}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={[styles.events, { color: palette.secondary }]}>{events}</Text>
      </Page>
    </>
  );
}

const styles = StyleSheet.create({
  field: { paddingVertical: 12 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 20, paddingVertical: 16 },
  button: { fontSize: 17 },
  events: { fontSize: 13 },
});
