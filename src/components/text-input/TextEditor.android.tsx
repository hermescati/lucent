import { useContext, useImperativeHandle, useRef, useState } from 'react';
import {
  TextInput as NativeTextInput,
  StyleSheet,
  View,
  useWindowDimensions,
  type TextInputInstance,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { field, fieldColors } from './tokens';
import type { TextEditorProps } from './types';
import { FormRowContext } from '../../core/hosted';
import { bodyType, textCategory } from '../../core/textSize';
import { useLucentTheme } from '../../theme/LucentProvider';

/**
 * SwiftUI's `TextEditor` as iOS 27.2 draws it: a box of body text the size `style` gives it, scrolling inside, its text
 * 5 in and 8 down as UIKit's text view sets it, Return starting a new line. On its own it paints the system background
 * behind its text; in a list's section it's a form row of that height and 15 above and below.
 */
export const TextEditor = ({
  ref,
  value,
  onChangeText,
  defaultValue,
  editable,
  readOnly,
  onFocus,
  onBlur,
  cursorColor,
  selectionColor,
  textAlign,
  textStyle,
  style,
  ...rest
}: TextEditorProps) => {
  const { color, scheme } = useLucentTheme();
  const colors = fieldColors[scheme];
  const row = useContext(FormRowContext);
  const [size, line] = bodyType[textCategory(useWindowDimensions().fontScale)];
  const input = useRef<TextInputInstance>(null);
  const [text, setText] = useState(() => (value ? value.get() : (defaultValue ?? '')));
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
  }));
  const accent = selectionColor ?? cursorColor ?? color.tint;
  const box = StyleSheet.flatten(style as ViewStyle | undefined) ?? {};

  const editor = (
    <NativeTextInput
      ref={input}
      {...rest}
      value={text}
      editable={editable ?? !readOnly}
      multiline
      scrollEnabled
      submitBehavior="newline"
      allowFontScaling={false}
      textAlign={textAlign === 'auto' ? undefined : textAlign}
      textAlignVertical="top"
      cursorColor={cursorColor ?? accent}
      selectionColor={String(accent)}
      selectionHandleColor={accent}
      underlineColorAndroid="transparent"
      onFocus={() => onFocus?.()}
      onBlur={() => onBlur?.()}
      onChangeText={change}
      style={[
        styles.text,
        { fontSize: size, lineHeight: line, color: colors.text },
        StyleSheet.flatten(textStyle as TextStyle | undefined),
        row ? null : { backgroundColor: colors.editor },
        box,
      ]}
    />
  );
  if (!row) return editor;
  return (
    <View style={{ paddingHorizontal: row.margin, paddingVertical: field.rowPadding }}>
      {editor}
      {row.last ? null : (
        <View
          pointerEvents="none"
          style={[styles.separator, { start: row.margin, height: row.separatorWidth, backgroundColor: row.separator }]}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  // UIKit's text view insets, in place of Android's own padding.
  text: {
    margin: 0,
    includeFontPadding: false,
    paddingHorizontal: field.editorInset.horizontal,
    paddingVertical: field.editorInset.vertical,
  },
  separator: { position: 'absolute', bottom: 0, end: 0 },
});
