import { useContext, useEffect, useImperativeHandle, useRef, useState } from 'react';
import {
  I18nManager,
  Keyboard,
  TextInput as NativeTextInput,
  StyleSheet,
  View,
  useWindowDimensions,
  type TextInputInstance,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { Caret } from './Caret.android';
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
  const [focused, setFocused] = useState(false);
  const [selection, setSelection] = useState({ start: text.length, end: text.length });
  const [width, setWidth] = useState(0);
  // The keyboard closed (Back, or the system's own button) lets go of the field, as iOS's only closes with it.
  useEffect(() => {
    if (!focused) return;
    const sub = Keyboard.addListener('keyboardDidHide', () => input.current?.blur());
    return () => sub.remove();
  }, [focused]);
  const [scrollY, setScrollY] = useState(0);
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
  // Right to left, the text sits at the right, as a field's does on iOS 27.2.
  const align = textAlign === 'auto' || textAlign === undefined ? (I18nManager.isRTL ? 'right' : 'left') : textAlign;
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
      textAlign={align}
      textAlignVertical="top"
      // Lucent draws the cursor, fading as iOS's does.
      cursorColor="transparent"
      selectionColor={String(accent)}
      selectionHandleColor={accent}
      underlineColorAndroid="transparent"
      onFocus={() => {
        setFocused(true);
        onFocus?.();
      }}
      onBlur={() => {
        setFocused(false);
        onBlur?.();
      }}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      onScroll={(event) => setScrollY(event.nativeEvent.contentOffset.y)}
      onSelectionChange={(event) => setSelection(event.nativeEvent.selection)}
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
  const own = StyleSheet.flatten(textStyle as TextStyle | undefined);
  const { editorInset } = field;
  const caret =
    (editable ?? !readOnly) === false ? null : (
      <Caret
        text={text}
        at={focused && selection.start === selection.end ? Math.min(selection.end, text.length) : null}
        width={Math.max(0, width - 2 * editorInset.horizontal)}
        font={{ fontSize: own?.fontSize ?? size, fontWeight: own?.fontWeight, fontFamily: own?.fontFamily }}
        lineHeight={own?.lineHeight ?? line}
        align={align}
        multiline
        origin={{ x: editorInset.horizontal, y: editorInset.vertical - scrollY }}
        color={cursorColor ?? accent}
      />
    );
  const boxed = (
    <View style={styles.clip}>
      {editor}
      {caret}
    </View>
  );
  if (!row) return boxed;
  return (
    <View style={{ paddingHorizontal: row.margin, paddingVertical: field.rowPadding }}>
      {boxed}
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
  // The cursor stays inside the field when the text scrolls.
  clip: { overflow: 'hidden' },
  // UIKit's text view insets, in place of Android's own padding.
  text: {
    margin: 0,
    includeFontPadding: false,
    paddingHorizontal: field.editorInset.horizontal,
    paddingVertical: field.editorInset.vertical,
  },
  separator: { position: 'absolute', bottom: 0, end: 0 },
});
