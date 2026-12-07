import { useNativeState } from '@expo/ui';
import { TextEditor, TextInput, type TextEditorProps, type TextInputProps, type TextInputRef } from 'expo-lucent';
import { useRef, useState } from 'react';

import { fieldProps, longText, type FieldKind, type FieldParams } from './fields';

/**
 * One field of the story with its options set: the field itself, its ref's methods to call, and the last events it
 * sent. It starts empty, or with numbered lines to scroll (the editor's Text option); options apply as they change.
 */
export const useFieldDemo = (kind: FieldKind, params: FieldParams) => {
  const text = useNativeState<string>('');
  const fill = params.text === 'long' ? longText : '';
  const ref = useRef<TextInputRef>(null);
  const [events, setEvents] = useState<string[]>([]);
  const log = (event: string) => setEvents((now) => [event, ...now].slice(0, 5));
  const handlers = {
    onChangeText: (next: string) => log(`onChangeText "${next}"`),
    onFocus: () => log('onFocus'),
    onBlur: () => log('onBlur'),
    ...(kind === 'editor' ? {} : { onSubmitEditing: (next: string) => log(`onSubmitEditing "${next}"`) }),
  };
  // The params arrive as strings; the story's values are each prop's own.
  const props = fieldProps(kind, params) as Partial<TextInputProps>;
  const field =
    kind === 'editor' ? (
      <Editor key={fill.length} initial={fill} ref={ref} {...(props as TextEditorProps)} {...handlers} />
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
  return { field, methods, call, events: events.length ? events.join('\n') : 'Events show here.' };
};

// An editor starting with `initial`: remounted (keyed) when the story's Text option changes it.
const Editor = ({ initial, ...props }: Omit<TextEditorProps, 'value'> & { initial: string }) => {
  const value = useNativeState<string>(initial);
  return <TextEditor value={value} {...props} />;
};
