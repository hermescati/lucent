import { Host } from '@expo/ui';
import { Image, Label, ProgressView, Button as SwiftUIButton, Text } from '@expo/ui/swift-ui';
import {
  accessibilityLabel as accessibilityLabelModifier,
  buttonBorderShape,
  buttonStyle,
  controlSize,
  disabled as disabledModifier,
  frame,
  hidden as hiddenModifier,
  labelStyle,
  onAppear as onAppearModifier,
  onDisappear as onDisappearModifier,
  tint,
} from '@expo/ui/swift-ui/modifiers';
import { requireNativeView } from 'expo';
import { isLiquidGlassAvailable } from 'expo-glass-effect';
import { useContext, type ReactElement } from 'react';
import { StyleSheet, type ViewProps } from 'react-native';

import type { ButtonProps, ButtonVariant } from './types';
import { ControlSizeContext } from '../../core/controlSize';
import { useTypefaceModifier } from '../../core/iosTypeface';
import { useLucentTheme } from '../../theme/LucentProvider';

// Holds a sideways drag that starts on the button for it, so the stack's swipe back doesn't take it (SidewaysTouchView).
const SidewaysTouch = requireNativeView<ViewProps>('Lucent', 'SidewaysTouchView');

// @expo/ui's variants map to these SwiftUI styles; the glass ones need iOS 26 and fall back to the closest style below it.
const buttonStyles = {
  filled: 'borderedProminent',
  outlined: 'bordered',
  text: 'plain',
  borderless: 'borderless',
  glass: 'glass',
  glassProminent: 'glassProminent',
} as const;

const fallbacks: Partial<Record<ButtonVariant, ButtonVariant>> = {
  glass: 'outlined',
  glassProminent: 'filled',
};

export const Button = ({
  label,
  children,
  onPress,
  variant = 'filled',
  icon,
  size: givenSize,
  role = 'default',
  shape = 'automatic',
  cornerRadius,
  loading = false,
  tintColor,
  accessibilityLabel,
  disabled,
  hidden,
  onAppear,
  onDisappear,
  testID,
  modifiers,
  style,
}: ButtonProps) => {
  const sizeAround = useContext(ControlSizeContext);
  const size = givenSize ?? sizeAround;
  const shown = isLiquidGlassAvailable() ? variant : (fallbacks[variant] ?? variant);
  const destructive = role === 'destructive';
  // `close` and `confirm` with nothing in them are SwiftUI's role-only buttons, which outside a toolbar are words in the
  // button's style: "Close" and "Done" (iOS 27.2; an X and a checkmark only with an icon-only label style). @expo/ui
  // reaches the close one through SwiftUI's role-only init when it's given no label; it has no confirm role, so that
  // one is SwiftUI's word for it.
  const bare = !label && !children && !icon?.sf;
  const title = label ?? (bare && role === 'close' ? 'Close' : bare && role === 'confirm' ? 'Done' : undefined);
  const sf = icon?.sf;
  const iconOnly = !title && !children && !!sf;
  // Full width, as `buttonSizing(.flexible)`: the label takes all the room the button's given.
  const flat = StyleSheet.flatten(style) ?? {};
  const full = flat.width === '100%' || flat.alignSelf === 'stretch';
  const widen = full ? [frame({ maxWidth: 100000 })] : undefined;
  // The label as SwiftUI's would be, drawn by Lucent when it must be changed: widened, or loading.
  const ownLabel = !children && (full || loading);
  const roleOnly = bare && role === 'close' && !ownLabel;
  // Loading, as UIKit's system button (`showsActivityIndicator`) and the HIG's iOS buttons: a spinner where the icon was,
  // the label kept, in the label's colour, at the regular size whatever the button's (about 20pt in UIKit's at every
  // size, iOS 27.2).
  const { color } = useLucentTheme(tintColor);
  // LucentProvider's typeface, when it names one: the label at its text style's size, scaling with Dynamic Type.
  const small = size === 'mini' || size === 'small';
  const typeface = useTypefaceModifier()(small ? 'subheadline' : 'body', small ? 15 : 17);
  const spinnerInk = disabled
    ? color.buttonDisabled
    : shown === 'filled' || shown === 'glassProminent'
      ? '#FFFFFF'
      : destructive
        ? color.buttonDestructive
        : shown === 'outlined' || shown === 'borderless'
          ? color.tint
          : color.text;
  const spinner = <ProgressView modifiers={[controlSize('regular'), tint(spinnerInk)]} />;
  const labelView = loading ? (
    title ? (
      <Label title={title} icon={spinner} modifiers={widen} />
    ) : (
      spinner
    )
  ) : sf && title ? (
    <Label title={title} systemImage={sf} modifiers={widen} />
  ) : sf ? (
    <Image systemName={sf} modifiers={widen} />
  ) : (
    <Text modifiers={widen}>{title ?? ''}</Text>
  );

  return (
    <SidewaysTouch style={style}>
      {/* Full width reaches the button through the wrapper: the host fills it, and SwiftUI the host. */}
      <Host matchContents={full ? { vertical: true } : true} style={full ? styles.full : undefined}>
        <SwiftUIButton
          label={children || ownLabel || roleOnly ? undefined : (title ?? accessibilityLabel ?? '')}
          systemImage={children || ownLabel ? undefined : sf}
          // @expo/ui has no confirm role: the confirm button is drawn as SwiftUI draws it, without the role.
          role={role === 'default' || role === 'confirm' ? undefined : role}
          // Loading ignores presses, keeping its look.
          onPress={loading ? undefined : onPress}
          testID={testID}
          modifiers={[
            buttonStyle(buttonStyles[shown]),
            controlSize(size),
            // The accent otherwise comes from the tab bar, as with @expo/ui: `.tint()` recolours the whole style (grey bordered
            // buttons turn tinted) and would override the destructive red.
            ...(tintColor && !destructive ? [tint(tintColor)] : []),
            ...(iconOnly ? [labelStyle('iconOnly')] : []),
            ...(typeface ? [typeface] : []),
            ...(shape !== 'automatic'
              ? [buttonBorderShape(shape, cornerRadius)]
              : iconOnly
                ? [buttonBorderShape('circle')]
                : []),
            ...(accessibilityLabel ? [accessibilityLabelModifier(accessibilityLabel)] : []),
            ...(disabled ? [disabledModifier(true)] : []),
            ...(hidden ? [hiddenModifier(true)] : []),
            ...(onAppear ? [onAppearModifier(onAppear)] : []),
            ...(onDisappear ? [onDisappearModifier(onDisappear)] : []),
            ...(modifiers ?? []),
          ]}>
          {(children as ReactElement | undefined) ?? (ownLabel ? labelView : undefined)}
        </SwiftUIButton>
      </Host>
    </SidewaysTouch>
  );
};

const styles = StyleSheet.create({
  full: { alignSelf: 'stretch' },
});
