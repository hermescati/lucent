import type { ObservableState, TextInputProps, TextInputRef } from '@expo/ui';
import type { Ref } from 'react';
import type { ColorValue, KeyboardTypeOptions } from 'react-native';

export type { ObservableState, TextInputProps, TextInputRef };

/** The `TextEditor` ref: `TextInput`'s, without selection. */
export type TextEditorRef = Omit<TextInputRef, 'setSelection'>;

/**
 * SwiftUI's `TextEditor`, which Expo doesn't have: a box of text that fills its frame and scrolls inside it, for longer
 * writing. Named as `TextInput`'s props are; it has no placeholder and no submit, as iOS's has neither, and Return
 * always starts a new line.
 */
export interface TextEditorProps {
  ref?: Ref<TextEditorRef>;
  /** An observable state holding the text, from `useNativeState`. Omit to let the editor keep its own. */
  value?: ObservableState<string>;
  onChangeText?: (text: string) => void;
  /** Text shown when the editor mounts without `value`. */
  defaultValue?: string;
  autoFocus?: boolean;
  /** @default true */
  editable?: boolean;
  /** Alias for `editable={false}`; `editable` wins when both are set. */
  readOnly?: boolean;
  onFocus?: () => void;
  onBlur?: () => void;
  keyboardType?: KeyboardTypeOptions;
  /** @default 'sentences' */
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  /** @default true */
  autoCorrect?: boolean;
  cursorColor?: ColorValue;
  selectionColor?: ColorValue;
  /** @default 'auto' */
  textAlign?: 'auto' | 'left' | 'right' | 'center';
  maxLength?: number;
  testID?: string;
  style?: TextInputProps['style'];
  textStyle?: TextInputProps['textStyle'];
}
