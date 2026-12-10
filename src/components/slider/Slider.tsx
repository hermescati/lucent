import { Host } from '@expo/ui/swift-ui';
import { requireNativeView } from 'expo';
import { useContext, useRef, type ComponentType } from 'react';
import { StyleSheet, type ColorValue, type NativeSyntheticEvent } from 'react-native';

import type { SliderProps } from './types';
import { SwiftUIHostedContext } from '../../core/hosted';
import { useLucentTint } from '../../theme/LucentProvider';

interface NativeProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  lowerLimit?: number;
  upperLimit?: number;
  neutralValue?: number;
  tickCount: number;
  tickValues: number[];
  tickLabels: string[];
  thumbHidden: boolean;
  minimumSymbol: string;
  maximumSymbol: string;
  label: string;
  tint?: ColorValue | null;
  disabled: boolean;
  modifiers?: SliderProps['modifiers'];
  testID?: string;
  mostRecentEventCount: number;
  onValueChanged: (event: NativeSyntheticEvent<{ value: number; eventCount: number }>) => void;
  onEditingChanged: (event: NativeSyntheticEvent<{ isEditing: boolean; value: number }>) => void;
}

// Lucent's SwiftUI view: `@expo/ui`'s slider with iOS 26's ticks, neutral value, limits and thumb visibility
// (ios/LucentSliderView.swift).
const NativeSlider = requireNativeView('Lucent', 'LucentSliderView') as ComponentType<NativeProps>;

export const Slider = ({
  value,
  onValueChange,
  min = 0,
  max = 1,
  step,
  disabled = false,
  testID,
  modifiers,
  tintColor,
  minimumValueIcon,
  maximumValueIcon,
  accessibilityLabel,
  onSlidingStart,
  onSlidingComplete,
  lowerLimit,
  upperLimit,
  neutralValue,
  ticks,
  thumb = 'automatic',
  style,
}: SliderProps) => {
  // As @expo/ui's: the native view drops a value JS sent before its newest change (an echo of a moving drag).
  const eventCount = useRef(0);
  const list = Array.isArray(ticks) ? ticks : [];
  // In a `List` or `FieldGroup` it's one of the form's rows; elsewhere it brings its own `Host`.
  const hosted = useContext(SwiftUIHostedContext);
  // The fill's tint: this slider's, else the app's. Sent as null when neither is set, so going back to the system's
  // reaches the native view (a prop left out keeps its last value there).
  const appTint = useLucentTint();
  const slider = (
    <NativeSlider
      value={value}
      min={min}
      max={max}
      step={step}
      lowerLimit={lowerLimit}
      upperLimit={upperLimit}
      neutralValue={neutralValue}
      tickCount={typeof ticks === 'number' ? ticks : 0}
      tickValues={list.map((tick) => tick.value)}
      tickLabels={list.map((tick) => tick.label ?? '')}
      thumbHidden={thumb === 'hidden'}
      minimumSymbol={minimumValueIcon?.sf ?? ''}
      maximumSymbol={maximumValueIcon?.sf ?? ''}
      label={accessibilityLabel ?? ''}
      tint={tintColor ?? appTint ?? null}
      disabled={disabled}
      modifiers={modifiers}
      testID={testID}
      // Read as it renders, as @expo/ui's own slider does: the count of the newest change JS has seen.
      // eslint-disable-next-line react-hooks/refs
      mostRecentEventCount={eventCount.current}
      onValueChanged={({ nativeEvent }) => {
        eventCount.current = nativeEvent.eventCount;
        onValueChange(nativeEvent.value);
      }}
      onEditingChanged={({ nativeEvent }) =>
        (nativeEvent.isEditing ? onSlidingStart : onSlidingComplete)?.(nativeEvent.value)
      }
    />
  );
  if (hosted) return slider;
  return (
    <Host matchContents={{ vertical: true }} style={[styles.row, style]}>
      {slider}
    </Host>
  );
};

const styles = StyleSheet.create({
  row: { alignSelf: 'stretch' },
});
