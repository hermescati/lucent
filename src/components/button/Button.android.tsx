import { requireNativeView } from 'expo';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, type ViewProps } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { ButtonColorContext } from './context';
import { buttonDisabled, buttonGlassPress, buttonMetrics, buttonMotion, buttonPressed, buttonSpinner } from './tokens';
import type { ButtonProps } from './types';
import { NativeGlassView } from '../../core/glass/NativeGlass';
import { continuousCapsule } from '../../core/glass/continuous';
import { useGlassMaterial } from '../../core/glass/material';
import { glassPress } from '../../core/glass/presets';
import { MaterialSymbol } from '../../core/icons/MaterialSymbol';
import { Spinner } from '../../core/spinner';
import { useLucentTheme } from '../../theme/LucentProvider';

const onAccent = '#FFFFFF';

// Holds a sideways drag that starts on the button for it, so the stack's swipe back doesn't take it (SidewaysTouchView).
const SidewaysTouch = requireNativeView<ViewProps>('Lucent', 'LucentSidewaysTouchView');

export const Button = ({
  label,
  children,
  onPress,
  variant = 'filled',
  icon,
  size = 'regular',
  loading = false,
  role = 'default',
  tintColor,
  accessibilityLabel,
  disabled = false,
  hidden = false,
  onAppear,
  onDisappear,
  testID,
  style,
}: ButtonProps) => {
  const { color, scheme } = useLucentTheme(tintColor);
  // Until the redo measures them, mini and extra large draw as small and large.
  const metrics = buttonMetrics[size === 'mini' ? 'small' : size === 'extraLarge' ? 'large' : size];
  const destructive = role === 'destructive';
  // Full width: the button fills what it's given, as \`buttonSizing(.flexible)\` on iOS.
  const flat = StyleSheet.flatten(style) ?? {};
  const full = flat.width === '100%' || flat.alignSelf === 'stretch';
  const iconOnly = !label && !children && !!icon?.md;
  const glass = variant === 'glass' || variant === 'glassProminent';
  const accent = destructive ? color.buttonDestructive : color.tint;
  const material = useGlassMaterial('regular');
  // The body's size, for its outline: iOS's button is a capsule with Apple's continuous ends (traced on iOS 27.2 within
  // 0.45pt; a semicircle misses by 1.8), which borderRadius can't draw.
  const [body, setBody] = useState({ width: 0, height: 0 });
  const pressed = useSharedValue(0);

  useEffect(() => {
    onAppear?.();
    return () => onDisappear?.();
    // Mount and unmount only, like SwiftUI's onAppear and onDisappear.
  }, []);

  // iOS: prominent styles fill with the accent; bordered ones sit on the system fill with an accent label; plain and
  // glass labels use the text colour unless destructive. Disabled drops the accent everywhere.
  const fill = disabled
    ? variant === 'text' || variant === 'borderless' || glass
      ? undefined
      : color.buttonFill
    : variant === 'filled'
      ? accent
      : variant === 'outlined'
        ? color.buttonFill
        : undefined;
  // Disabled glass keeps its glass with a grey label (greyer on prominent glass, which turns grey), as on iOS.
  const disabledInk =
    variant === 'glass' || variant === 'glassProminent'
      ? `${scheme === 'dark' ? 'rgba(235, 235, 245,' : 'rgba(60, 60, 67,'} ${
          variant === 'glass' ? buttonDisabled.glassLabel : buttonDisabled.prominentLabel
        })`
      : color.buttonDisabled;
  const ink = disabled
    ? disabledInk
    : variant === 'filled' || variant === 'glassProminent'
      ? onAccent
      : variant === 'outlined' || variant === 'borderless' || destructive
        ? accent
        : color.text;

  // iOS washes the fill (lighter in dark mode, darker in light mode) and fades the label while the button is held.
  const look = buttonPressed[variant][scheme];
  const wash = look.wash;
  const fillStyle = useAnimatedStyle(() => ({ opacity: 1 - pressed.get() * (1 - look.fill) }));
  const washStyle = useAnimatedStyle(() => ({ opacity: pressed.get() * wash }));
  const labelStyle = useAnimatedStyle(() => ({ opacity: 1 - pressed.get() * (1 - look.label) }));
  // White mixed into the label: the label again in white over it, at that share.
  const liftStyle = useAnimatedStyle(() => ({ opacity: pressed.get() * look.labelLift }));
  const pressTo = (value: number, duration: number) => pressed.set(withTiming(value, { duration }));

  const height = iconOnly ? metrics.circle : metrics.height;
  // iOS's plain buttons hug their label, as tall as its line; the others are capsules, or circles around a lone icon.
  const shape =
    variant === 'text' || variant === 'borderless'
      ? null
      : {
          height,
          // Until it's measured; then the continuous outline below draws it.
          borderRadius: height / 2,
          ...(iconOnly ? { width: metrics.circle } : { paddingHorizontal: metrics.padding }),
        };

  const outline = shape && body.width > 0 ? continuousCapsule(body.width, body.height) : null;

  const textStyle = [styles.label, { fontSize: metrics.fontSize, lineHeight: metrics.lineHeight }];
  // Custom content reads the label colour from `useButtonColor()`; bare text gets it directly.
  const contentIn = (ink: string): ReactNode =>
    children != null ? (
      <ButtonColorContext.Provider value={ink}>
        {typeof children === 'string' || typeof children === 'number' ? (
          <Text numberOfLines={1} style={[textStyle, { color: ink }]}>
            {children}
          </Text>
        ) : (
          children
        )}
      </ButtonColorContext.Provider>
    ) : (
      <>
        {/* Loading, the spinner takes the icon's place in the label's colour, as UIKit's system button's does. */}
        {loading ? (
          <Spinner size={buttonSpinner.size} color={ink} />
        ) : icon?.md ? (
          <MaterialSymbol name={icon.md} size={metrics.icon} tintColor={ink} />
        ) : null}
        {label ? (
          <Text
            numberOfLines={1}
            style={[textStyle, { color: ink }, icon?.md || loading ? { marginLeft: metrics.gap } : null]}>
            {label}
          </Text>
        ) : null}
      </>
    );
  const content = contentIn(ink);

  const pressable = (
    <Pressable
      onPress={loading ? undefined : onPress}
      disabled={disabled || hidden}
      onPressIn={() => pressTo(1, buttonMotion.pressIn)}
      onPressOut={() => pressTo(0, buttonMotion.pressOut)}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      testID={testID}
      onLayout={(event) => {
        const { width: w, height: h } = event.nativeEvent.layout;
        setBody({ width: w, height: h });
      }}
      style={[styles.body, shape, full ? styles.grow : null, fill && !outline ? { backgroundColor: fill } : null]}>
      {outline && fill ? (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, fillStyle]}>
          <Svg width={body.width} height={body.height}>
            <Path d={outline} fill={fill} />
          </Svg>
        </Animated.View>
      ) : null}
      {wash > 0 && shape ? (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, washStyle]}>
          {outline ? (
            <Svg width={body.width} height={body.height}>
              <Path d={outline} fill="#FFFFFF" />
            </Svg>
          ) : null}
        </Animated.View>
      ) : null}
      <Animated.View style={[styles.body, labelStyle]}>{content}</Animated.View>
      {look.labelLift > 0 && children == null ? (
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            styles.body,
            shape ? { paddingHorizontal: iconOnly ? 0 : metrics.padding } : null,
            liftStyle,
          ]}>
          {contentIn('#FFFFFF')}
        </Animated.View>
      ) : null}
    </Pressable>
  );

  return (
    // A row hugs the button's width, as SwiftUI's buttons size to their content.
    <SidewaysTouch style={[styles.row, hidden ? styles.hidden : null, style]} pointerEvents={hidden ? 'none' : 'auto'}>
      {glass ? (
        // Glass has its own press: the native view lifts and glows under the finger without taking the touch.
        <NativeGlassView
          {...material}
          lift
          style={full ? styles.grow : undefined}
          cornerRadius={height / 2}
          continuous={1}
          glassTint={
            variant !== 'glassProminent' ? undefined : disabled ? buttonDisabled.prominentTint[scheme] : accent
          }
          interactive={!disabled}
          pressGrow={glassPress.grow}
          pressGlow={variant === 'glassProminent' ? buttonGlassPress.prominent : buttonGlassPress.clear}
          pressGlowSpread={buttonGlassPress.spread}
          pressFollow={buttonGlassPress.follow}>
          {pressable}
        </NativeGlassView>
      ) : (
        pressable
      )}
    </SidewaysTouch>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  hidden: { opacity: 0 },
  grow: { flexGrow: 1 },
  body: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  label: { includeFontPadding: false },
});
