import { useImperativeHandle, useRef } from 'react';
import { TextInput as NativeTextInput, StyleSheet, type TextInputInstance } from 'react-native';

import type { TextInputProps } from './types';
import { useLucentTheme } from '../../theme/LucentProvider';

/**
 * First pass, for the story: React Native's field with Expo's props, reading and writing the observable `value`. The
 * iOS look and its measured values come in step 4.
 */
export const TextInput = ({
  ref,
  value,
  onChangeText,
  defaultValue,
  editable,
  readOnly,
  multiline = false,
  numberOfLines,
  rows,
  onSubmitEditing,
  textStyle,
  style,
  modifiers: _modifiers,
  selection: _selection,
  onSelectionChange,
  onContentSizeChange,
  placeholderTextColor,
  textAlign,
  ...rest
}: TextInputProps) => {
  const { color } = useLucentTheme();
  const field = useRef<TextInputInstance>(null);
  useImperativeHandle(ref, () => ({
    focus: () => field.current?.focus(),
    blur: () => field.current?.blur(),
    clear: () => {
      field.current?.clear();
      value?.set('');
      onChangeText?.('');
    },
    isFocused: () => field.current?.isFocused() ?? false,
    setSelection: async (start, end) => field.current?.setSelection(start, end),
  }));
  const lines = numberOfLines ?? rows;
  return (
    <NativeTextInput
      ref={field}
      {...rest}
      defaultValue={value ? value.get() : defaultValue}
      editable={editable ?? !readOnly}
      textAlign={textAlign === 'auto' ? undefined : textAlign === 'justify' ? 'left' : textAlign}
      multiline={multiline}
      numberOfLines={multiline ? lines : undefined}
      placeholderTextColor={placeholderTextColor ?? color.placeholder}
      onChangeText={(text) => {
        value?.set(text);
        onChangeText?.(text);
      }}
      onSubmitEditing={(event) => onSubmitEditing?.(event.nativeEvent.text)}
      onSelectionChange={onSelectionChange ? (event) => onSelectionChange(event.nativeEvent.selection) : undefined}
      onContentSizeChange={
        onContentSizeChange ? (event) => onContentSizeChange(event.nativeEvent.contentSize) : undefined
      }
      style={[styles.field, { color: color.text }, style as object, textStyle as object]}
    />
  );
};

const styles = StyleSheet.create({
  field: { fontSize: 17, paddingVertical: 0 },
});
