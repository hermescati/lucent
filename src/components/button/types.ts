import type { ButtonProps as ExpoButtonProps } from '@expo/ui';
import type { AndroidSymbol, SFSymbol } from 'expo-symbols';
import type { StyleProp, ViewStyle } from 'react-native';

/**
 * `filled`, `outlined` and `text` are `@expo/ui`'s variants (SwiftUI's borderedProminent, bordered and plain). Lucent
 * adds `borderless` (an accent label, no fill), `glass` and `glassProminent` (iOS 26's glass buttons: clear glass, and
 * glass tinted with the accent).
 */
export type ButtonVariant = 'filled' | 'outlined' | 'text' | 'borderless' | 'glass' | 'glassProminent';

/** SwiftUI's control sizes. */
export type ButtonSize = 'mini' | 'small' | 'regular' | 'large' | 'extraLarge';

/**
 * SwiftUI's button roles. `destructive` draws the button red; `close`, with no label, is the system's X button; `cancel`
 * and `confirm` mark what the button does for the system (VoiceOver, keyboard shortcuts) and draw as iOS draws them.
 */
export type ButtonRole = 'default' | 'cancel' | 'destructive' | 'close' | 'confirm';

/** SwiftUI's button border shapes. `automatic` is the style's own: a capsule, or a circle for an icon alone. */
export type ButtonShape = 'automatic' | 'capsule' | 'roundedRectangle' | 'circle';

/** An SF Symbol on iOS and a Material Symbol on Android, as in `NativeTabs.Trigger.Icon`. */
export interface ButtonIcon {
  sf?: SFSymbol;
  md?: AndroidSymbol;
}

export interface ButtonProps extends Omit<ExpoButtonProps, 'variant' | 'style'> {
  /** @default 'filled' */
  variant?: ButtonVariant;
  /** Lucent. What the button does, as SwiftUI's `role`. @default 'default' */
  role?: ButtonRole;
  /** Lucent. Shown before the label; without a label the button is a circle. */
  icon?: ButtonIcon;
  /** Lucent. @default 'regular', or `small` in a `ContentUnavailableView`'s actions, as SwiftUI's there */
  size?: ButtonSize;
  /** Lucent. @default 'automatic' */
  shape?: ButtonShape;
  /** Lucent. With `shape="roundedRectangle"`, its corner radius; without it, the system's for the size. */
  cornerRadius?: number;
  /**
   * Lucent. Shows an activity indicator where the icon was, the label kept, as iOS's system button does
   * (`showsActivityIndicator`); it ignores presses meanwhile.
   * @default false
   */
  loading?: boolean;
  /** Lucent. Overrides the accent for this button. Without it, the button uses the app's accent (`LucentProvider`'s `tintColor`). */
  tintColor?: string;
  /** Lucent. Read by screen readers; needed for a button with only an icon. */
  accessibilityLabel?: string;
  /** Layout only: margins, alignment and size. `width: '100%'` (or `alignSelf: 'stretch'`) makes it fill the width. */
  style?: StyleProp<ViewStyle>;
}
