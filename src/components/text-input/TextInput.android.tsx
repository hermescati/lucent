import { useContext, useImperativeHandle, useRef, useState } from 'react';
import {
  TextInput as NativeTextInput,
  StyleSheet,
  View,
  useWindowDimensions,
  type TextInputInstance,
  type TextStyle,
} from 'react-native';

import { field, fieldColors } from './tokens';
import type { TextInputProps } from './types';
import { FormRowContext } from '../../core/hosted';
import { bodyType, textCategory } from '../../core/textSize';
import { useLucentTheme } from '../../theme/LucentProvider';

const alignOf = (align: TextInputProps['textAlign']) =>
  align === 'auto' || align === undefined ? undefined : align === 'justify' ? 'left' : align;

/**
 * SwiftUI's `TextField` and `SecureField` as iOS 27.2 draws them, with `@expo/ui`'s props. Body text at iOS's Dynamic
 * Type size, the tertiary placeholder, the cursor and selection in the accent, no clear button. In a list's section
 * it's a form row: the line and 15 above and below, the row's margin, a separator from the text's start. Elsewhere it's
 * the bare text, as SwiftUI's is.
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
  secureTextEntry = false,
  onSubmitEditing,
  onFocus,
  onBlur,
  textAlign,
  cursorColor,
  selectionColor,
  selectionHandleColor,
  placeholderTextColor,
  caretHidden,
  textStyle,
  style,
  modifiers: _modifiers,
  selection: _selection,
  underlineColorAndroid: _underline,
  onSelectionChange,
  onContentSizeChange,
  ...rest
}: TextInputProps) => {
  const { color, scheme } = useLucentTheme();
  const colors = fieldColors[scheme];
  const row = useContext(FormRowContext);
  const [size, line] = bodyType[textCategory(useWindowDimensions().fontScale)];
  const input = useRef<TextInputInstance>(null);
  const [text, setText] = useState(() => (value ? value.get() : (defaultValue ?? '')));
  // A secure field focused again with text in it: the first key typed replaces the text, as iOS's SecureField does.
  const replaceOnType = useRef(false);

  const change = (next: string) => {
    setText(next);
    value?.set(next);
    onChangeText?.(next);
  };
  useImperativeHandle(ref, () => ({
    focus: () => input.current?.focus(),
    blur: () => input.current?.blur(),
    clear: () => change(''),
    isFocused: () => input.current?.isFocused() ?? false,
    setSelection: async (start, end) => input.current?.setSelection(start, end),
  }));

  const lines = multiline ? (numberOfLines ?? rows) : undefined;
  // `numberOfLines` reserves its lines from the start and scrolls inside past them.
  const reserved = lines ? lines * line * field.reservedLine : undefined;
  const accent = selectionColor ?? cursorColor ?? color.tint;
  const own = StyleSheet.flatten(textStyle as TextStyle | undefined);
  // Secure text drawn as iOS's dots: the field's own bullets spaced to iOS's pitch and hidden, the dots over them.
  const { dots } = field;
  const dotScale = (own?.fontSize ?? size) / dots.at;
  const masked = secureTextEntry && text.length > 0;
  const mask = masked
    ? {
        color: 'transparent',
        letterSpacing: dots.pitch * dotScale - dots.nativeAdvance * (own?.fontSize ?? size),
      }
    : null;

  const fieldView = (
    <NativeTextInput
      ref={input}
      {...rest}
      value={text}
      editable={editable ?? !readOnly}
      multiline={multiline}
      scrollEnabled={multiline}
      secureTextEntry={secureTextEntry}
      // Return submits and lets go of the keyboard, a growing field's too: `@expo/ui` gives SwiftUI's an `onSubmit`.
      submitBehavior="blurAndSubmit"
      allowFontScaling={false}
      textAlign={alignOf(textAlign)}
      textAlignVertical="top"
      cursorColor={caretHidden ? 'transparent' : (cursorColor ?? accent)}
      selectionColor={caretHidden ? 'transparent' : `${String(accent)}`}
      selectionHandleColor={selectionHandleColor ?? accent}
      placeholderTextColor={placeholderTextColor ?? colors.placeholder}
      underlineColorAndroid="transparent"
      onFocus={() => {
        replaceOnType.current = secureTextEntry && text.length > 0;
        onFocus?.();
      }}
      onBlur={() => {
        replaceOnType.current = false;
        onBlur?.();
      }}
      onChangeText={(next) => {
        if (replaceOnType.current) {
          replaceOnType.current = false;
          // One key added at the end: the field keeps just that key.
          if (next.length === text.length + 1 && next.startsWith(text)) return change(next.slice(text.length));
          if (next.length < text.length) return change('');
        }
        change(next);
      }}
      onSubmitEditing={(event) => onSubmitEditing?.(event.nativeEvent.text)}
      onSelectionChange={onSelectionChange ? (event) => onSelectionChange(event.nativeEvent.selection) : undefined}
      onContentSizeChange={
        onContentSizeChange ? (event) => onContentSizeChange(event.nativeEvent.contentSize) : undefined
      }
      style={[
        styles.text,
        { fontSize: size, lineHeight: line, color: colors.text },
        reserved !== undefined ? { height: reserved } : null,
        own,
        mask,
        row ? null : (style as object),
      ]}
    />
  );
  const dotted = masked ? (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.dots, { justifyContent: dotsAlign(textAlign) }]}>
      {Array.from(text, (_, index) => (
        <View key={index} style={{ width: dots.pitch * dotScale }}>
          <View
            style={{
              marginStart: dots.lead * dotScale,
              width: dots.size * dotScale,
              height: dots.size * dotScale,
              borderRadius: (dots.size * dotScale) / 2,
              backgroundColor: own?.color ?? colors.text,
            }}
          />
        </View>
      ))}
    </View>
  ) : null;
  const shown = dotted ? (
    <View style={row ? null : (style as object)}>
      {fieldView}
      {dotted}
    </View>
  ) : (
    fieldView
  );
  if (!row) return shown;
  return (
    <View style={[{ paddingHorizontal: row.margin, paddingVertical: field.rowPadding }, style as object]}>
      {shown}
      {row.last ? null : (
        <View
          style={[styles.separator, { start: row.margin, height: row.separatorWidth, backgroundColor: row.separator }]}
          pointerEvents="none"
        />
      )}
    </View>
  );
};

const dotsAlign = (align: TextInputProps['textAlign']) =>
  align === 'center' ? 'center' : align === 'right' ? 'flex-end' : 'flex-start';

const styles = StyleSheet.create({
  dots: { flexDirection: 'row', alignItems: 'center', overflow: 'hidden' },
  // No padding of its own: Android's field pads its text, iOS's doesn't.
  text: { padding: 0, margin: 0, includeFontPadding: false },
  separator: { position: 'absolute', bottom: 0, end: 0 },
});
