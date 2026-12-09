import { Host } from '@expo/ui/swift-ui';
import { requireNativeView } from 'expo';
import { useContext, useRef, type ComponentType } from 'react';
import { StyleSheet, type NativeSyntheticEvent } from 'react-native';

import type { StepperProps } from './types';
import { SwiftUIHostedContext } from '../../core/hosted';

interface NativeProps {
  value: number;
  min: number;
  max: number;
  step: number;
  label: string;
  labelHidden: boolean;
  custom: boolean;
  canIncrement: boolean;
  canDecrement: boolean;
  disabled: boolean;
  modifiers?: StepperProps['modifiers'];
  testID?: string;
  mostRecentEventCount: number;
  onValueChanged: (event: NativeSyntheticEvent<{ value: number; eventCount: number }>) => void;
  onEditingChanged: (event: NativeSyntheticEvent<{ isEditing: boolean; value: number }>) => void;
  onIncrement: () => void;
  onDecrement: () => void;
}

// Lucent's SwiftUI view: `@expo/ui`'s stepper with decimals, `disabled`, editing callbacks and custom steps
// (ios/LucentStepperView.swift).
const NativeStepper = requireNativeView('Lucent', 'LucentStepperView') as ComponentType<NativeProps>;

export const Stepper = ({
  value = 0,
  onValueChange,
  min = 0,
  max = 100,
  step = 1,
  label,
  disabled = false,
  hidden = false,
  testID,
  modifiers,
  accessibilityLabel,
  onSteppingStart,
  onSteppingComplete,
  onIncrement,
  onDecrement,
  style,
}: StepperProps) => {
  // As @expo/ui's: the native view drops a value JS sent before its newest change (an echo of a held side).
  const eventCount = useRef(0);
  // In a `List` or `FieldGroup` it's one of the form's rows; elsewhere it brings its own `Host`.
  const hosted = useContext(SwiftUIHostedContext);
  const custom = onIncrement !== undefined || onDecrement !== undefined;
  const bare = label == null;
  const stepper = (
    <NativeStepper
      value={value}
      min={min}
      max={max}
      step={step}
      label={label ?? accessibilityLabel ?? ''}
      labelHidden={bare}
      custom={custom}
      canIncrement={onIncrement !== undefined}
      canDecrement={onDecrement !== undefined}
      disabled={disabled}
      modifiers={modifiers}
      testID={hosted ? testID : undefined}
      // Read as it renders, as @expo/ui's own slider does: the count of the newest change JS has seen.
      // eslint-disable-next-line react-hooks/refs
      mostRecentEventCount={eventCount.current}
      onValueChanged={({ nativeEvent }) => {
        eventCount.current = nativeEvent.eventCount;
        onValueChange?.(nativeEvent.value);
      }}
      onEditingChanged={({ nativeEvent }) =>
        (nativeEvent.isEditing ? onSteppingStart : onSteppingComplete)?.(nativeEvent.value)
      }
      onIncrement={() => onIncrement?.()}
      onDecrement={() => onDecrement?.()}
    />
  );
  if (hosted) return stepper;
  return (
    <Host
      // A Host keeps the sizing it first laid out with: adding or removing a label (bare and hugging, or a full-width
      // row) makes a new one.
      key={bare ? 'bare' : 'row'}
      matchContents={bare ? true : { vertical: true }}
      style={[!bare && styles.row, hidden && styles.hidden, style]}
      pointerEvents={hidden ? 'none' : 'auto'}
      testID={testID}>
      {stepper}
    </Host>
  );
};

const styles = StyleSheet.create({
  row: { alignSelf: 'stretch' },
  hidden: { opacity: 0 },
});
