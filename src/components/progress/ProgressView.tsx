import { Host } from '@expo/ui/swift-ui';
import { requireNativeView } from 'expo';
import { useContext, type ComponentType } from 'react';
import { StyleSheet } from 'react-native';

import type { ProgressViewProps } from './types';
import { SwiftUIHostedContext } from '../../core/hosted';
import { useLucentTint } from '../../theme/LucentProvider';

interface NativeProps {
  value: number | null;
  total: number;
  label: string;
  currentValueLabel: string;
  timerLower: number | null;
  timerUpper: number | null;
  countsDown: boolean;
  progressStyle: NonNullable<ProgressViewProps['progressStyle']>;
  size: NonNullable<ProgressViewProps['size']>;
  tint: string | null;
  modifiers?: ProgressViewProps['modifiers'];
  testID?: string;
  accessibilityLabel?: string;
}

// Lucent's SwiftUI view: `@expo/ui`'s progress view with total, currentValueLabel, style and size
// (ios/LucentProgressView.swift).
const NativeProgressView = requireNativeView('Lucent', 'LucentProgressView') as ComponentType<NativeProps>;

export const ProgressView = ({
  value,
  total = 1,
  label,
  currentValueLabel,
  timerInterval,
  countsDown = true,
  progressStyle = 'automatic',
  size = 'regular',
  tintColor,
  hidden = false,
  testID,
  modifiers,
  accessibilityLabel,
  style,
}: ProgressViewProps) => {
  const appTint = useLucentTint();
  // In a `List` or `FieldGroup` it's one of the form's rows; elsewhere it brings its own `Host`.
  const hosted = useContext(SwiftUIHostedContext);
  const spinner = value == null && timerInterval == null;
  const circular = progressStyle === 'circular' || (progressStyle === 'automatic' && spinner);
  const view = (
    <NativeProgressView
      // Sent as null when left out: a prop that goes from set to unset isn't sent to the native view at all.
      value={value ?? null}
      total={total}
      label={label ?? ''}
      currentValueLabel={currentValueLabel ?? ''}
      timerLower={timerInterval ? timerInterval.lower.getTime() : null}
      timerUpper={timerInterval ? timerInterval.upper.getTime() : null}
      countsDown={countsDown}
      progressStyle={progressStyle}
      size={size}
      // A spinner takes only its own tint: iOS draws it grey under the app's accent colour, tinted only by `.tint`.
      tint={tintColor ?? (circular ? null : appTint) ?? null}
      modifiers={modifiers}
      testID={hosted ? testID : undefined}
      accessibilityLabel={accessibilityLabel}
    />
  );
  if (hosted) return view;
  return (
    // A bar takes the row's width; a spinner or a ring, only its own. A Host keeps the sizing it first laid out with,
    // so a change between the two makes a new one.
    <Host
      key={circular ? 'circular' : 'linear'}
      matchContents={circular ? true : { vertical: true }}
      style={[!circular && styles.row, hidden && styles.hidden, style]}
      testID={testID}>
      {view}
    </Host>
  );
};

const styles = StyleSheet.create({
  row: { alignSelf: 'stretch' },
  hidden: { opacity: 0 },
});
