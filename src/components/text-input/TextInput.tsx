import { Host, TextInput as ExpoTextInput } from '@expo/ui';
import { useContext } from 'react';
import { StyleSheet } from 'react-native';

import type { TextInputProps } from './types';
import { SwiftUIHostedContext } from '../../core/hosted';

/**
 * `@expo/ui`'s `TextInput`: SwiftUI's `TextField`, or `SecureField` with `secureTextEntry`. In a `List` or `FieldGroup`
 * it's one of the form's rows; anywhere else it brings its own `Host`, as wide as its room and as tall as it is.
 */
export const TextInput = (props: TextInputProps) => {
  const hosted = useContext(SwiftUIHostedContext);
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
