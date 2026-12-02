import { Host } from '@expo/ui';
import { Image, Picker, Text } from '@expo/ui/swift-ui';
import {
  accessibilityLabel as accessibilityLabelModifier,
  controlSize,
  createModifier,
  disabled as disabledModifier,
  environment,
  pickerStyle,
  tag,
} from '@expo/ui/swift-ui/modifiers';
import { requireNativeView } from 'expo';
import type { ViewProps } from 'react-native';

import { changeEvent, type SegmentedControlProps } from './types';

// Holds a sideways drag that starts on the control for it, so the stack's swipe back doesn't take a dragged thumb
// (SidewaysTouchView).
const SidewaysTouch = requireNativeView<ViewProps>('Lucent', 'SidewaysTouchView');

/**
 * `@expo/ui`'s community segmented control (SwiftUI's segmented `Picker`), with SwiftUI's control size and image
 * segments added.
 */
export const SegmentedControl = ({
  values,
  selectedIndex,
  enabled = true,
  onChange,
  onValueChange,
  tintColor,
  appearance,
  size,
  icons,
  style,
  testID,
  accessibilityLabel,
}: SegmentedControlProps) => {
  const select = (index: number) => {
    const value = values?.[index] ?? '';
    onValueChange?.(value);
    onChange?.(changeEvent(index, value));
  };
  return (
    <SidewaysTouch style={style}>
      <Host matchContents={{ vertical: true }} ignoreSafeArea="all">
        <Picker
          selection={selectedIndex}
          onSelectionChange={select}
          label=""
          testID={testID}
          modifiers={[
            pickerStyle('segmented'),
            ...(size && size !== 'regular' ? [controlSize(size)] : []),
            ...(enabled ? [] : [disabledModifier()]),
            ...(accessibilityLabel ? [accessibilityLabelModifier(accessibilityLabel)] : []),
            // SwiftUI has no API for the thumb's colour; @expo/ui sets it on the UISegmentedControl behind the picker.
            ...(tintColor ? [createModifier('selectedSegmentTintColor', { color: tintColor })] : []),
            ...(appearance ? [environment('colorScheme', appearance)] : []),
          ]}>
          {(values ?? []).map((label, index) => {
            const sf = icons?.[index]?.sf;
            // An image segment, named by its label for VoiceOver.
            return sf ? (
              <Image key={index} systemName={sf} modifiers={[tag(index), accessibilityLabelModifier(label)]} />
            ) : (
              <Text key={index} modifiers={[tag(index)]}>
                {label}
              </Text>
            );
          })}
        </Picker>
      </Host>
    </SidewaysTouch>
  );
};
