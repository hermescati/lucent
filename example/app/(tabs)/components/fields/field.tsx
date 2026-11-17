import { useNativeState } from '@expo/ui';
import {
  FieldGroup,
  List,
  ListItem,
  TextEditor,
  TextInput,
  type TextEditorProps,
  type TextInputProps,
  type TextInputRef,
} from 'expo-lucent';
import { Stack } from 'expo-lucent/navigation';
import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { defaultFieldParams, fieldProps, fieldSettings, fieldTexts, type FieldParams } from '@/components/fields';
import { useSettings } from '@/components/settings';
import { Page, usePalette } from '@/components/ui';

const titles = { text: 'TextField', secure: 'SecureField', multiline: 'Multiline', editor: 'TextEditor' } as const;

/** The field under test, in a form row or on its own, with its ref's methods and the events it sends. */
export default function FieldScreen() {
  const params = { ...defaultFieldParams, ...useLocalSearchParams<Partial<FieldParams>>() } as FieldParams;
  // New settings start a new field: its text and events from scratch.
  return <FieldPage key={JSON.stringify(params)} params={params} />;
}

const FieldPage = ({ params }: { params: FieldParams }) => {
  const kind = params.kind as keyof typeof titles;
  const text = useNativeState<string>(fieldTexts[params.value as keyof typeof fieldTexts] ?? '');
  const ref = useRef<TextInputRef>(null);
  const palette = usePalette();
  const { tint } = useSettings();
  const [events, setEvents] = useState<string[]>([]);
  const log = (event: string) => setEvents((now) => [event, ...now].slice(0, 5));

  const handlers = {
    onChangeText: (next: string) => log(`onChangeText "${next}"`),
    onFocus: () => log('onFocus'),
    onBlur: () => log('onBlur'),
    ...(kind === 'editor' ? {} : { onSubmitEditing: (next: string) => log(`onSubmitEditing "${next}"`) }),
  };
  // The params arrive as strings; the story's values are each prop's own.
  const props = fieldProps(params) as Partial<TextInputProps>;
  const field =
    kind === 'editor' ? (
      <TextEditor ref={ref} value={text} {...(props as TextEditorProps)} {...handlers} style={styles.editor} />
    ) : (
      <TextInput ref={ref} value={text} {...props} {...handlers} />
    );

  const methods = [
    'focus()',
    'blur()',
    'clear()',
    ...(kind === 'editor' || kind === 'secure' ? [] : ['setSelection(0, end)']),
  ];
  const call = (method: string) => {
    if (method === 'focus()') ref.current?.focus();
    else if (method === 'blur()') ref.current?.blur();
    else if (method === 'clear()') ref.current?.clear();
    else ref.current?.setSelection(0, text.get().length);
  };
  const eventText = events.length ? events.join('\n') : 'Events show here.';
  const actions = (
    <FieldGroup.Section title="Ref">
      {methods.map((method) => (
        <ListItem key={method} button onPress={() => call(method)}>
          {method}
        </ListItem>
      ))}
      <FieldGroup.SectionFooter>{eventText}</FieldGroup.SectionFooter>
    </FieldGroup.Section>
  );

  const placement = (fieldSettings.placement.values as readonly { key: string; label: string }[]).find(
    (value) => value.key === params.placement,
  )?.label;
  return (
    <>
      <Stack.Screen options={{ title: titles[kind] }} />
      {params.placement === 'form' ? (
        <List>
          <FieldGroup.Section title={placement}>{field}</FieldGroup.Section>
          {actions}
        </List>
      ) : (
        // On its own: in a page that clears the bars, the ref's methods as plain buttons under it.
        <Page>
          <View style={styles.alone}>{field}</View>
          <View style={styles.buttons}>
            {methods.map((method) => (
              <Pressable key={method} onPress={() => call(method)} hitSlop={8}>
                <Text style={[styles.button, { color: tint }]}>{method}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={[styles.events, { color: palette.secondary }]}>{eventText}</Text>
        </Page>
      )}
    </>
  );
};

const styles = StyleSheet.create({
  alone: { paddingVertical: 12 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 20, paddingVertical: 16 },
  button: { fontSize: 17 },
  events: { fontSize: 13 },
  editor: { height: 120 },
});
