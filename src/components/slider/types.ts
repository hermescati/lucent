import type { SliderProps as ExpoSliderProps } from '@expo/ui';
import type { AndroidSymbol, SFSymbol } from 'expo-symbols';
import type { StyleProp, ViewStyle } from 'react-native';

/** An SF Symbol on iOS and a Material Symbol on Android, as in `NativeTabs.Trigger.Icon`. */
export interface SliderIcon {
  sf?: SFSymbol;
  md?: AndroidSymbol;
}

/** A tick on the track, at `value`, with an optional label for screen readers (SwiftUI's `SliderTick`). */
export interface SliderTick {
  value: number;
  label?: string;
}

export interface SliderProps extends ExpoSliderProps {
  /** Lucent. The colour of the filled part of the track. Without it, the app's accent. */
  tintColor?: string;
  /** Lucent. A symbol at the minimum end, as SwiftUI's `minimumValueLabel`. */
  minimumValueIcon?: SliderIcon;
  /** Lucent. A symbol at the maximum end, as SwiftUI's `maximumValueLabel`. */
  maximumValueIcon?: SliderIcon;
  /** Lucent. Read by screen readers, as SwiftUI's slider `label` (never shown on iOS). */
  accessibilityLabel?: string;
  /** Lucent. Called with the value when a drag starts, as SwiftUI's `onEditingChanged(true)`. */
  onSlidingStart?: (value: number) => void;
  /** Lucent. Called with the value when a drag ends, as SwiftUI's `onEditingChanged(false)`. */
  onSlidingComplete?: (value: number) => void;
  /** Lucent. The lowest value the thumb can reach; the track still spans `min` to `max` (iOS 26's `enabledBounds`). */
  lowerLimit?: number;
  /** Lucent. The highest value the thumb can reach; the track still spans `min` to `max` (iOS 26's `enabledBounds`). */
  upperLimit?: number;
  /** Lucent. Where the fill starts from, in place of `min` (iOS 26's `neutralValue`). */
  neutralValue?: number;
  /** Lucent. Tick marks: a count spread evenly from `min` to `max`, or each tick's value (iOS 26's `ticks`). */
  ticks?: number | SliderTick[];
  /** Lucent. `hidden` draws the track alone, as a media scrubber (iOS 26's `sliderThumbVisibility`). @default 'automatic' */
  thumb?: 'automatic' | 'hidden';
  /** Layout only: margins and alignment. */
  style?: StyleProp<ViewStyle>;
}
