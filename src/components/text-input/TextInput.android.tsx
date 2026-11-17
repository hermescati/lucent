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
} from 'react-native';

import { Caret } from './Caret.android';
import { field, fieldColors } from './tokens';
import type { TextInputProps } from './types';
import { FormRowContext } from '../../core/hosted';
import { bodyType, textCategory } from '../../core/textSize';
import { useLucentTheme } from '../../theme/LucentProvider';
import { useHighTextContrast } from '../../theme/solid';

// Right to left, a field's text sits at the right, as iOS 27.2's does (English typed in an Arabic app too); a password
// stays left to right, its dots at the left.
const rightToLeft = I18nManager.isRTL;
const alignOf = (align: TextInputProps['textAlign'], secure: boolean) =>
  align === 'auto' || align === undefined
    ? rightToLeft && !secure
      ? 'right'
      : 'left'
    : align === 'justify'
      ? 'left'
      : align;

/**
 * SwiftUI's `TextField` and `SecureField` as iOS 27.2 draws them, with `@expo/ui`'s props. Body text at iOS's Dynamic
 * Type size, the tertiary placeholder, iOS's fading cursor and the selection in the accent, no clear button. In a list's section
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
  const highContrast = useHighTextContrast();
  const [size, line] = bodyType[textCategory(useWindowDimensions().fontScale)];
  const input = useRef<TextInputInstance>(null);
  const [text, setText] = useState(() => (value ? value.get() : (defaultValue ?? '')));
  // A secure field focused again with text in it: the first key typed replaces the text, as iOS's SecureField does.
  const replaceOnType = useRef(false);
  // For Lucent's cursor: whether it's focused, where the selection is, the text's width and how far it's scrolled.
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
      textAlign={alignOf(textAlign, secureTextEntry)}
      textAlignVertical="top"
      // Lucent draws the cursor, fading as iOS's does: Android's own blinks on and off.
      cursorColor="transparent"
      selectionColor={caretHidden ? 'transparent' : `${String(accent)}`}
      selectionHandleColor={selectionHandleColor ?? accent}
      placeholderTextColor={placeholderTextColor ?? (highContrast ? colors.placeholderContrast : colors.placeholder)}
      underlineColorAndroid="transparent"
      onFocus={() => {
        replaceOnType.current = secureTextEntry && text.length > 0;
        setFocused(true);
        onFocus?.();
      }}
      onBlur={() => {
        replaceOnType.current = false;
        setFocused(false);
        onBlur?.();
      }}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      onScroll={multiline ? (event) => setScrollY(event.nativeEvent.contentOffset.y) : undefined}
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
      onSelectionChange={(event) => {
        setSelection(event.nativeEvent.selection);
        onSelectionChange?.(event.nativeEvent.selection);
      }}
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
  // Past the field's width, the dots scroll as the field does, keeping the cursor in view at the end.
  const pitch = dots.pitch * dotScale;
  const dotsShift = masked ? Math.max(0, Math.min(selection.end, text.length) * pitch - width + field.caret.width) : 0;
  const dotted = masked ? (
    <View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        styles.dots,
        {
          justifyContent: dotsShift > 0 ? 'flex-start' : dotsAlign(textAlign),
          transform: [{ translateX: -dotsShift }],
        },
      ]}>
      {Array.from(text, (_, index) => (
        <View key={index} style={{ width: pitch }}>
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
  const fontSize = own?.fontSize ?? size;
  const caret =
    caretHidden || (editable ?? !readOnly) === false ? null : (
      <Caret
        text={text}
        at={focused && selection.start === selection.end ? Math.min(selection.end, text.length) : null}
        width={width}
        font={{ fontSize, fontWeight: own?.fontWeight, fontFamily: own?.fontFamily }}
        lineHeight={own?.lineHeight ?? line}
        align={alignOf(textAlign, secureTextEntry)}
        multiline={multiline}
        origin={{ x: -dotsShift, y: -scrollY }}
        pitch={masked ? pitch : undefined}
        color={cursorColor ?? accent}
      />
    );
  const shown = (
    <View style={[styles.clip, row ? null : (style as object)]}>
      {fieldView}
      {dotted}
      {caret}
    </View>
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

// Laid out left to right whatever the app's direction, as the text under them is.
const dotsAlign = (align: TextInputProps['textAlign']) =>
  align === 'center' ? 'center' : align === 'right' ? 'flex-end' : 'flex-start';

const styles = StyleSheet.create({
  // The cursor stays inside the field when the text scrolls.
  clip: { overflow: 'hidden' },
  // Left to right whatever the app's direction, as a password's text is.
  dots: { flexDirection: 'row', alignItems: 'center', direction: 'ltr' },
  // No padding of its own: Android's field pads its text, iOS's doesn't.
  text: { padding: 0, margin: 0, includeFontPadding: false },
  separator: { position: 'absolute', bottom: 0, end: 0 },
});
