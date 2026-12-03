import { Host } from '@expo/ui';
import { Toggle } from '@expo/ui/swift-ui';
import {
  accessibilityLabel as accessibilityLabelModifier,
  disabled as disabledModifier,
  frame,
  labelsHidden,
  tint,
  toggleStyle,
} from '@expo/ui/swift-ui/modifiers';
import { requireNativeView } from 'expo';
import { StyleSheet, type ViewProps } from 'react-native';

import type { SwitchProps } from './types';
import { useTypefaceModifier } from '../../core/iosTypeface';

// Holds a sideways drag that starts on the switch for it, so the stack's swipe back doesn't take it (SidewaysTouchView).
const SidewaysTouch = requireNativeView<ViewProps>('Lucent', 'SidewaysTouchView');

export const Switch = ({
  value,
  onValueChange,
  label,
  variant = 'switch',
  icon,
  tintColor,
  accessibilityLabel,
  disabled,
  testID,
  modifiers,
  style,
}: SwitchProps) => {
  // A switch alone hugs itself; with a label it's a row as wide as it's given, the label leading and the switch
  // trailing, as SwiftUI lays out a `Toggle`. A button-style toggle hugs its label either way.
  const bare = label == null && icon?.sf == null;
  const row = variant === 'switch' && !bare;
  // LucentProvider's typeface, when it names one: the label in Body, scaling with Dynamic Type.
  const typeface = useTypefaceModifier()('body', 17);
  return (
    <SidewaysTouch style={[row ? styles.row : styles.hug, style]}>
      {/* The host reads `matchContents` once, as it mounts: a new one when the switch turns into a row or back. */}
      <Host
        key={row ? 'row' : 'hug'}
        matchContents={row ? { vertical: true } : true}
        style={row ? styles.row : undefined}>
        <Toggle
          isOn={value}
          onIsOnChange={onValueChange}
          label={label}
          systemImage={icon?.sf}
          testID={testID}
          modifiers={[
            ...(variant === 'button' ? [toggleStyle('button')] : []),
            // A row takes the width it's given, wrapping a long label, as a Toggle in a Form does.
            ...(row ? [frame({ maxWidth: 100000 })] : []),
            ...(bare && variant === 'switch' ? [labelsHidden()] : []),
            ...(tintColor ? [tint(tintColor)] : []),
            ...(typeface ? [typeface] : []),
            ...(accessibilityLabel ? [accessibilityLabelModifier(accessibilityLabel)] : []),
            ...(disabled ? [disabledModifier(true)] : []),
            ...(modifiers ?? []),
          ]}
        />
      </Host>
    </SidewaysTouch>
  );
};

const styles = StyleSheet.create({
  row: { alignSelf: 'stretch' },
  hug: { flexDirection: 'row' },
});
