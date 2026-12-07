import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';

import { NativeGlassBackdrop } from './NativeGlass';

/**
 * What glass on Android sees behind it: the whole app, as UIKit's glass sees the window. Glass anywhere in the app finds
 * it without a `GlassBackdrop` of its own; a navigator's backdrop inside it (Stack, NativeTabs) still serves its bars,
 * and a `GlassBackdrop` still narrows what the glass inside it sees.
 */
export const RootBackdrop = ({ children }: { children: ReactNode }) => (
  <NativeGlassBackdrop style={styles.fill}>{children}</NativeGlassBackdrop>
);

const styles = StyleSheet.create({ fill: { flex: 1 } });
