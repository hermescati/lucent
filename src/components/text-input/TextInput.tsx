import { Host, TextInput as ExpoTextInput } from '@expo/ui';
import { useContext } from 'react';
import { StyleSheet } from 'react-native';

import type { TextInputProps } from './types';
import { SwiftUIHostedContext } from '../../core/hosted';
import { useTypefaceModifier } from '../../core/iosTypeface';

/**
 * `@expo/ui`'s `TextInput`: SwiftUI's `TextField`, or `SecureField` with `secureTextEntry`. In a `List` or `FieldGroup`
 * it's one of the form's rows; anywhere else it brings its own `Host`, as wide as its room and as tall as it is.
 */
export const TextInput = (given: TextInputProps) => {
  const hosted = useContext(SwiftUIHostedContext);
  // LucentProvider's typeface, when it names one, as body text that scales with Dynamic Type; the field's own modifiers
  // after it still win.
  const typeface = useTypefaceModifier()('body', 17);
  const props = typeface ? { ...given, modifiers: [typeface, ...(given.modifiers ?? [])] } : given;
  if (hosted) return <ExpoTextInput {...props} />;
  return (
    <Host matchContents={{ vertical: true }} style={styles.row}>
      <ExpoTextInput {...props} />
    </Host>
  );
};

const styles = StyleSheet.create({
  row: { alignSelf: 'stretch' },
});
