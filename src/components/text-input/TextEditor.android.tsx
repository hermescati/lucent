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

import { selectionTint, useTextCaret } from './nativeField.android';
import { field, fieldColors } from './tokens';
import type { TextEditorProps } from './types';
import { FormRowContext } from '../../core/hosted';
import { bodyType, lineHeightFor, textCategory } from '../../core/textSize';
import { useFontResolver, useLucentTheme } from '../../theme/LucentProvider';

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
  const [bodySize, bodyLine] = bodyType[textCategory(useWindowDimensions().fontScale)];
  // A text style's own size takes UIKit's line for it, unless it sets a line too.
  const styled = StyleSheet.flatten(textStyle as TextStyle | undefined);
  const size = styled?.fontSize ?? bodySize;
  const line = styled?.lineHeight ?? (styled?.fontSize !== undefined ? lineHeightFor(styled.fontSize) : bodyLine);
  const resolved = useFontResolver()(size, styled?.fontWeight);
  const font = styled?.fontFamily ? null : resolved;
  const input = useRef<TextInputInstance>(null);
  const [text, setText] = useState(() => (value ? value.get() : (defaultValue ?? '')));
  const [focused, setFocused] = useState(false);
  // The keyboard closed (Back, or the system's own button) lets go of the field, as iOS's only closes with it.
  useEffect(() => {
    if (!focused) return;
    const sub = Keyboard.addListener('keyboardDidHide', () => input.current?.blur());
    return () => sub.remove();
  }, [focused]);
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

  // A box with a set height scrolls its text, and the inset above and below becomes room the text scrolls through, so
  // scrolled text runs to the box's edges as in UITextView (Android clips text to its padding). A box sized by its text
  // never scrolls and keeps the inset as padding.
  const sized = box.height != null || box.flex != null || box.flexGrow != null;
  const scrollInset = sized ? field.editorInset.vertical : 0;
  const applyCaret = useTextCaret(input, {
    color: cursorColor ?? accent,
    handleColor: accent,
    lineHeight: line,
    enabled: (editable ?? !readOnly) !== false,
    scrollInset,
  });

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
      // Lines filled before a word breaks, as UIKit's are: Android's text fields balance lines and break long words early.
      textBreakStrategy="simple"
      textAlign={align}
      textAlignVertical="top"
      // Lucent draws the cursor in the field, fading as iOS's does.
      cursorColor="transparent"
      selectionColor={selectionTint(accent)}
      selectionHandleColor={accent}
      underlineColorAndroid="transparent"
      onFocus={() => {
        applyCaret();
        setFocused(true);
        onFocus?.();
      }}
      onBlur={() => {
        setFocused(false);
        onBlur?.();
      }}
      onChangeText={change}
      style={[
        styles.text,
        sized ? styles.scrolled : null,
        { fontSize: size, lineHeight: line, color: colors.text },
        font,
        styled,
        row ? null : { backgroundColor: colors.editor },
        box,
      ]}
    />
  );
  const boxed = editor;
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
  // UIKit's text view insets, in place of Android's own padding.
  text: {
    margin: 0,
    includeFontPadding: false,
    paddingHorizontal: field.editorInset.horizontal,
    paddingVertical: field.editorInset.vertical,
  },
  scrolled: { paddingVertical: 0 },
  separator: { position: 'absolute', bottom: 0, end: 0 },
});
