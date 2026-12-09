import type { ModifierConfig } from '@expo/ui/swift-ui/modifiers';
import type { StyleProp, ViewStyle } from 'react-native';

/**
 * Lucent's `Stepper`, after SwiftUI's: `@expo/ui` has no universal one. Minus and plus buttons that step `value`
 * between `min` and `max`; each side disables at its end.
 */
export interface StepperProps {
  /** The current value. Any number, whole or not. */
  value?: number;
  /** Called with the new value on each step. */
  onValueChange?: (value: number) => void;
  /** @default 0 */
  min?: number;
  /** @default 100 */
  max?: number;
  /** @default 1 */
  step?: number;
  /** With a label, the stepper is a full-width row with the label at its leading edge, as in an iOS list. */
  label?: string;
  disabled?: boolean;
  /** Hidden, though still taking its room. */
  hidden?: boolean;
  testID?: string;
  /** iOS only: `@expo/ui/swift-ui` modifiers. Ignored on Android. */
  modifiers?: ModifierConfig[];
  /** Lucent. What screen readers call the stepper when it shows no label. */
  accessibilityLabel?: string;
  /** Lucent. Called as a side is pressed, as SwiftUI's `onEditingChanged(true)`. */
  onSteppingStart?: (value: number) => void;
  /** Lucent. Called as it's let go, as `onEditingChanged(false)`. */
  onSteppingComplete?: (value: number) => void;
  /**
   * Lucent. Steps of the app's own, as SwiftUI's `Stepper(label:onIncrement:onDecrement:)`: given either handler, the
   * stepper calls these in place of stepping `value`, with no bounds, and a side without one is disabled.
   */
  onIncrement?: () => void;
  /** Lucent. The minus side's own step; see `onIncrement`. */
  onDecrement?: () => void;
  /** Lucent. The glyphs' colour, as SwiftUI's `.tint`, where iOS draws it. */
  tintColor?: string;
  /** Lucent. SwiftUI's `.controlSize`. @default 'regular' */
  size?: 'regular' | 'small' | 'mini';
  /** Layout only: margins, alignment and size. */
  style?: StyleProp<ViewStyle>;
}
