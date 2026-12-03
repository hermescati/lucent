import type { SwitchProps as ExpoSwitchProps } from '@expo/ui';
import type { AndroidSymbol, SFSymbol } from 'expo-symbols';
import type { StyleProp, ViewStyle } from 'react-native';

/**
 * SwiftUI's toggle styles: `switch` is the on/off switch, `button` a button that stays highlighted while it's on
 * (`toggleStyle(.button)`).
 */
export type SwitchVariant = 'switch' | 'button';

/** An SF Symbol on iOS and a Material Symbol on Android, as in `NativeTabs.Trigger.Icon`. */
export interface SwitchIcon {
  sf?: SFSymbol;
  md?: AndroidSymbol;
}

export interface SwitchProps extends Omit<ExpoSwitchProps, 'label'> {
  /** Text beside the switch. With a label the switch becomes a full-width row: the label leading, the switch trailing. */
  label?: string;
  /** Lucent. The toggle's style, as SwiftUI's `toggleStyle`. @default 'switch' */
  variant?: SwitchVariant;
  /** Lucent. A symbol before the label, as a SwiftUI `Toggle`'s `systemImage`. */
  icon?: SwitchIcon;
  /** Lucent. The colour of the switch while it's on. Without it, system green (a button-style toggle: the app's accent). */
  tintColor?: string;
  /** Lucent. Read by screen readers in place of the label; needed for a switch without one. */
  accessibilityLabel?: string;
  /** Layout only: margins and alignment. */
  style?: StyleProp<ViewStyle>;
}
