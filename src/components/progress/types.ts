import type { ModifierConfig } from '@expo/ui/swift-ui/modifiers';
import type { StyleProp, ViewStyle } from 'react-native';

/**
 * Lucent's `ProgressView`, after SwiftUI's: `@expo/ui` has no universal one. A value draws a bar (or, circular, a ring);
 * without one, a spinner, for work of unknown length.
 */
export interface ProgressViewProps {
  /** How far along, from 0 to `total`. Leave it out (or `null`) for a spinner. */
  value?: number | null;
  /** What `value` counts up to. @default 1 */
  total?: number;
  /** What's in progress: below the spinner, or above the bar. */
  label?: string;
  /** Lucent. A second line for how far along, under the bar ("3 of 10 files"), as SwiftUI's `currentValueLabel`. */
  currentValueLabel?: string;
  /**
   * Lucent. Progress that iOS runs by itself across a span of time, as SwiftUI's `ProgressView(timerInterval:)`: the
   * bar empties (or, with `countsDown: false`, fills) as the time passes. In place of `value`.
   */
  timerInterval?: { lower: Date; upper: Date };
  /** Lucent. With `timerInterval`, whether the bar empties as time passes. @default true */
  countsDown?: boolean;
  /** Lucent. SwiftUI's `.progressViewStyle`: a bar, or a ring (a spinner without a value). @default 'automatic' */
  progressStyle?: 'automatic' | 'linear' | 'circular';
  /** Lucent. SwiftUI's `.controlSize`. @default 'regular' */
  size?: 'mini' | 'small' | 'regular' | 'large' | 'extraLarge';
  /** The bar's fill. Without it, the app's accent (`LucentProvider`'s `tintColor`). */
  tintColor?: string;
  /** Hidden, though still taking its room. */
  hidden?: boolean;
  testID?: string;
  /** iOS only: `@expo/ui/swift-ui` modifiers. Ignored on Android. */
  modifiers?: ModifierConfig[];
  /** Lucent. What screen readers call it when it shows no label. */
  accessibilityLabel?: string;
  /** Layout only: margins, alignment and size. */
  style?: StyleProp<ViewStyle>;
}
