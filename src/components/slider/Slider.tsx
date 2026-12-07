import { Host, Slider as ExpoSlider } from '@expo/ui';
import { StyleSheet } from 'react-native';

import type { SliderProps } from './types';

// Until Lucent's own SwiftUI view: Expo's slider with the universal props; the Lucent-only ones aren't drawn yet.
export const Slider = ({ value, onValueChange, min, max, step, disabled, testID, modifiers, style }: SliderProps) => (
  <Host matchContents={{ vertical: true }} style={[styles.row, style]}>
    <ExpoSlider {...{ value, onValueChange, min, max, step, disabled, testID, modifiers }} />
  </Host>
);

const styles = StyleSheet.create({
  row: { alignSelf: 'stretch' },
});
