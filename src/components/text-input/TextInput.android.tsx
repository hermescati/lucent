import { requireNativeModule } from 'expo';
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
import { selectionTint, useTextCaret } from './nativeField.android';
import { field, fieldColors } from './tokens';
import type { TextInputProps } from './types';
import { FormRowContext } from '../../core/hosted';
import { bodyType, lineHeightFor, textCategory } from '../../core/textSize';
import { useFontResolver, useLucentTheme } from '../../theme/LucentProvider';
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
const native = requireNativeModule<{ glyphInk(fontFamily: string, text: string): number[] }>('Lucent');

// How far the field's own mask advances per character, as a fraction of the size: Android masks with a bullet, whose
// width is the typeface's (Roboto's a third of the size), measured once per family.
const advances = new Map<string, number>();
const bulletAdvance = (family: string | undefined) => {
  if (!family) return field.dots.nativeAdvance;
  const known = advances.get(family);
  if (known !== undefined) return known;
  const advance = native.glyphInk(family, '\u2022')[2] ?? field.dots.nativeAdvance;
  advances.set(family, advance);
  return advance;
};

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
  const [bodySize, bodyLine] = bodyType[textCategory(useWindowDimensions().fontScale)];
  // A text style's own size takes UIKit's line for it, unless it sets a line too.
  const styled = StyleSheet.flatten(textStyle as TextStyle | undefined);
  const size = styled?.fontSize ?? bodySize;
  const line = styled?.lineHeight ?? (styled?.fontSize !== undefined ? lineHeightFor(styled.fontSize) : bodyLine);
  // The theme's typeface, at the text style's weight, unless the style names a family of its own.
  const resolved = useFontResolver()(size, styled?.fontWeight);
  const font = styled?.fontFamily ? null : resolved;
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
  // Secure text drawn as iOS's dots: the field's own bullets spaced to iOS's pitch and hidden, the dots over them.
  const { dots } = field;
  const dotScale = size / dots.at;
  const masked = secureTextEntry && text.length > 0;
  const mask = masked
    ? {
        color: 'transparent',
        letterSpacing: dots.pitch * dotScale - bulletAdvance(font?.fontFamily) * size,
      }
    : null;

  const canEdit = editable ?? !readOnly;
  // Body text's drawn lower to sit where UIKit's does; the cursor stays on the line.
  const dropped = styled?.fontSize === undefined;
  // Inter sets its baseline lower in a line than Roboto does, so it needs less of the drop.
  const drop = font?.fontFamily?.startsWith('Lucent-Inter') ? field.baselineDropInter : field.baselineDrop;
  // A secure field's cursor follows the dots Lucent draws; any other's is drawn in the field, from its own layout.
  // A multiline field without `numberOfLines` or a height of its own grows with its text and never scrolls.
  const box = StyleSheet.flatten(style as TextStyle | undefined);
  const grows = multiline && reserved === undefined && box?.height === undefined && box?.maxHeight === undefined;
  const applyCaret = useTextCaret(input, {
    color: cursorColor ?? accent,
    handleColor: selectionHandleColor ?? accent,
    lineHeight: line,
    enabled: !secureTextEntry && !caretHidden && canEdit,
    shiftY: dropped ? -drop : 0,
    grows,
  });

  const fieldView = (
    <NativeTextInput
      ref={input}
      {...rest}
      value={text}
      editable={canEdit}
      multiline={multiline}
      secureTextEntry={secureTextEntry}
      // Return submits and lets go of the keyboard, a growing field's too: `@expo/ui` gives SwiftUI's an `onSubmit`.
      submitBehavior="blurAndSubmit"
      allowFontScaling={false}
      // Lines filled before a word breaks, as UIKit's are: Android's text fields balance lines and break long words early.
      textBreakStrategy="simple"
      textAlign={alignOf(textAlign, secureTextEntry)}
      textAlignVertical="top"
      // Lucent draws the cursor, fading as iOS's does: Android's own blinks on and off.
      cursorColor="transparent"
      selectionColor={caretHidden ? 'transparent' : selectionTint(accent)}
      selectionHandleColor={selectionHandleColor ?? accent}
      placeholderTextColor={placeholderTextColor ?? (highContrast ? colors.placeholderContrast : colors.placeholder)}
      underlineColorAndroid="transparent"
      onFocus={() => {
        applyCaret();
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
        font,
        reserved !== undefined ? { height: reserved } : null,
        styled,
        mask,
        dropped ? { transform: [{ translateY: drop }] } : null,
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
              backgroundColor: styled?.color ?? colors.text,
            }}
          />
        </View>
      ))}
    </View>
  ) : null;
  const caret =
    !secureTextEntry || caretHidden || !canEdit ? null : (
      <Caret
        count={text.length}
        at={focused && selection.start === selection.end ? Math.min(selection.end, text.length) : null}
        width={width}
        lineHeight={line}
        align={alignOf(textAlign, secureTextEntry)}
        shift={dotsShift}
        pitch={pitch}
        color={cursorColor ?? accent}
      />
    );
  const shown = (
    <View style={[secureTextEntry ? styles.clip : null, row ? null : (style as object)]}>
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
  // A secure field's dots and cursor stay inside it when the dots scroll; a selection's handles reach past any field.
  clip: { overflow: 'hidden' },
  // Left to right whatever the app's direction, as a password's text is.
  dots: { flexDirection: 'row', alignItems: 'center', direction: 'ltr' },
  // No padding of its own: Android's field pads its text, iOS's doesn't.
  text: { padding: 0, margin: 0, includeFontPadding: false },
  // Body text's baseline where UIKit's is (a size of the app's own already sits there); the cursor's placed as iOS's.
  separator: { position: 'absolute', bottom: 0, end: 0 },
});
