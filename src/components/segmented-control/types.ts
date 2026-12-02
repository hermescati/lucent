import type {
  NativeSegmentedControlChangeEvent,
  SegmentedControlProps as ExpoSegmentedControlProps,
} from '@expo/ui/community/segmented-control';
import type { AndroidSymbol, SFSymbol } from 'expo-symbols';

export type SegmentedControlChangeEvent = NativeSegmentedControlChangeEvent;

/**
 * SwiftUI's control sizes. iOS 27 draws a segmented control at two heights: 32pt for `mini`, `small` and `regular`,
 * 49pt for `large` and `extraLarge`, its labels the same size at both.
 */
export type SegmentedControlSize = 'mini' | 'small' | 'regular' | 'large' | 'extraLarge';

/** An SF Symbol on iOS and a Material Symbol on Android, as `Button`'s `icon`. */
export interface SegmentedControlIcon {
  sf?: SFSymbol;
  md?: AndroidSymbol;
}

export interface SegmentedControlProps extends ExpoSegmentedControlProps {
  /** Lucent. SwiftUI's `controlSize`. @default 'regular' */
  size?: SegmentedControlSize;
  /**
   * Lucent. A symbol per segment, drawn instead of its label, as a SwiftUI segmented picker draws an `Image`. The
   * segment's entry in `values` stays its name for screen readers and `onValueChange`.
   */
  icons?: (SegmentedControlIcon | undefined)[];
}

export const changeEvent = (index: number, value: string): SegmentedControlChangeEvent => ({
  nativeEvent: { selectedSegmentIndex: index, value },
});
