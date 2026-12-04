import { Host } from '@expo/ui';
import {
  autocorrectionDisabled,
  disabled,
  font,
  foregroundStyle,
  frame,
  keyboardType as keyboardTypeModifier,
  multilineTextAlignment,
  textInputAutocapitalization,
  tint,
  type ModifierConfig,
} from '@expo/ui/swift-ui/modifiers';
import { requireNativeView } from 'expo';
import { useContext, useImperativeHandle, useRef, useState, type ComponentType, type Ref } from 'react';
import { StyleSheet, type ColorValue, type ViewStyle } from 'react-native';

import type { TextEditorProps } from './types';
import { SwiftUIHostedContext } from '../../core/hosted';
import { useTypefaceFamily, useTypefaceModifier } from '../../core/iosTypeface';

interface NativeTextEditorRef {
  setText: (text: string) => Promise<void>;
  focus: () => Promise<void>;
  blur: () => Promise<void>;
}

interface NativeTextEditorProps {
  ref?: Ref<NativeTextEditorRef>;
  initialText: string;
  maxLength?: number;
  autoFocus?: boolean;
  modifiers?: ModifierConfig[];
  testID?: string;
  onTextChange: (event: { nativeEvent: { value: string } }) => void;
  onFocusChange: (event: { nativeEvent: { value: boolean } }) => void;
}

const NativeTextEditor = requireNativeView('Lucent', 'LucentTextEditorView') as ComponentType<NativeTextEditorProps>;

// `@expo/ui`'s TextInput keyboard names, as SwiftUI's.
const keyboardOf = (value: string) =>
  (value === 'numeric'
    ? 'decimal-pad'
    : value === 'number-pad'
      ? 'numeric'
      : value === 'visible-password'
        ? 'default'
        : value) as Parameters<typeof keyboardTypeModifier>[0];

type Weight = NonNullable<Parameters<typeof font>[0]['weight']>;
const weights: Record<string, Weight> = {
  '100': 'ultraLight',
  '200': 'thin',
  '300': 'light',
  '400': 'regular',
  normal: 'regular',
  '500': 'medium',
  '600': 'semibold',
  '700': 'bold',
  bold: 'bold',
  '800': 'heavy',
  '900': 'black',
};

/**
 * SwiftUI's `TextEditor` (Lucent's own native view; Expo has none): a box of text that fills its frame and scrolls
 * inside it. In a `List` or `FieldGroup` it's one of the form's rows; elsewhere it brings its own `Host`, sized by
 * `style`. The app's `value` follows every edit; `ref.clear()` and the ref's methods reach the editor.
 */
export const TextEditor = ({
  ref,
  value,
  onChangeText,
  defaultValue,
  autoFocus,
  editable,
  readOnly,
  onFocus,
  onBlur,
  keyboardType,
  autoCapitalize,
  autoCorrect,
  cursorColor,
  selectionColor,
  textAlign,
  maxLength,
  testID,
  style,
  textStyle,
}: TextEditorProps) => {
  const hosted = useContext(SwiftUIHostedContext);
  const typefaceModifier = useTypefaceModifier();
  const typefaceFamily = useTypefaceFamily();
  const editor = useRef<NativeTextEditorRef>(null);
  const focusedRef = useRef(false);
  // Read once: the editor takes its starting text on mount, and every edit after from the user or `setText`.
  const [initial] = useState(() => (value ? value.get() : (defaultValue ?? '')));

  useImperativeHandle(ref, () => ({
    focus: () => {
      editor.current?.focus().catch(() => {});
    },
    blur: () => {
      editor.current?.blur().catch(() => {});
    },
    clear: () => {
      editor.current?.setText('').catch(() => {});
      value?.set('');
      onChangeText?.('');
    },
    isFocused: () => focusedRef.current,
  }));

  const box = StyleSheet.flatten(style as ViewStyle | undefined) ?? {};
  const text = StyleSheet.flatten(textStyle as object | undefined) as
    { fontSize?: number; fontWeight?: string; color?: ColorValue } | undefined;
  const modifiers: ModifierConfig[] = [];
  const height = typeof box.height === 'number' ? box.height : undefined;
  const minHeight = typeof box.minHeight === 'number' ? box.minHeight : undefined;
  if (height !== undefined) modifiers.push(frame({ height }));
  else if (minHeight !== undefined) modifiers.push(frame({ minHeight }));
  if ((editable ?? !readOnly) === false) modifiers.push(disabled(true));
  if (keyboardType) modifiers.push(keyboardTypeModifier(keyboardOf(keyboardType)));
  if (autoCapitalize) modifiers.push(textInputAutocapitalization(autoCapitalize === 'none' ? 'never' : autoCapitalize));
  if (autoCorrect === false) modifiers.push(autocorrectionDisabled(true));
  const accent = selectionColor ?? cursorColor;
  if (accent) modifiers.push(tint(accent as string));
  if (textAlign === 'left') modifiers.push(multilineTextAlignment('leading'));
  else if (textAlign === 'right') modifiers.push(multilineTextAlignment('trailing'));
  else if (textAlign === 'center') modifiers.push(multilineTextAlignment('center'));
  // LucentProvider's typeface, when it names one: as body text scaling with Dynamic Type, or at the text style's size.
  const family = typefaceFamily('400')?.fontFamily;
  if (text?.fontSize || text?.fontWeight)
    modifiers.push(
      font({
        family,
        size: text.fontSize,
        weight: text.fontWeight ? weights[String(text.fontWeight)] : undefined,
      }),
    );
  else {
    const typeface = typefaceModifier('body', 17);
    if (typeface) modifiers.push(typeface);
  }
  if (text?.color) modifiers.push(foregroundStyle(text.color as string));

  const field = (
    <NativeTextEditor
      ref={editor}
      initialText={initial}
      maxLength={maxLength}
      autoFocus={autoFocus}
      modifiers={modifiers}
      testID={testID}
      onTextChange={({ nativeEvent }) => {
        value?.set(nativeEvent.value);
        onChangeText?.(nativeEvent.value);
      }}
      onFocusChange={({ nativeEvent }) => {
        focusedRef.current = nativeEvent.value;
        if (nativeEvent.value) onFocus?.();
        else onBlur?.();
      }}
    />
  );
  if (hosted) return field;
  return <Host style={[styles.alone, height !== undefined ? { height } : null]}>{field}</Host>;
};

const styles = StyleSheet.create({
  alone: { alignSelf: 'stretch', minHeight: 44 },
});
