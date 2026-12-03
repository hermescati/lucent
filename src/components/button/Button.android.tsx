import { requireNativeView } from 'expo';
import { useContext, useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, type ViewProps } from 'react-native';
import { GestureDetector, useManualGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { ButtonColorContext } from './context';
import {
  buttonDisabled,
  buttonGlassPress,
  buttonGrowth,
  buttonSidesGrow,
  buttonMetrics,
  buttonMotion,
  buttonPressed,
  buttonSpinner,
} from './tokens';
import type { ButtonProps } from './types';
import { ControlSizeContext } from '../../core/controlSize';
import { NativeGlassView } from '../../core/glass/NativeGlass';
import { continuousCapsule, continuousRect } from '../../core/glass/continuous';
import { useGlassMaterial } from '../../core/glass/material';
import { glassPress } from '../../core/glass/presets';
import { MaterialSymbol } from '../../core/icons/MaterialSymbol';
import { Spinner } from '../../core/spinner';
import { bodyType, large, subheadline, textCategory } from '../../core/textSize';
import { useFontResolver, useLucentTheme } from '../../theme/LucentProvider';

const onAccent = '#FFFFFF';

// Holds a sideways drag that starts on the button for it, so the stack's swipe back doesn't take it (SidewaysTouchView).
const SidewaysTouch = requireNativeView<ViewProps>('Lucent', 'LucentSidewaysTouchView');

export const Button = ({
  label,
  children,
  onPress,
  variant = 'filled',
  icon,
  size: givenSize,
  shape = 'automatic',
  cornerRadius,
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
  const sizeAround = useContext(ControlSizeContext);
  const size = givenSize ?? sizeAround;
  const { color, scheme } = useLucentTheme(tintColor);
  const font = useFontResolver();
  const { fontScale } = useWindowDimensions();
  // Mini and extra large draw as small and large, as iOS 27.2's do.
  const metrics = buttonMetrics[size === 'mini' ? 'small' : size === 'extraLarge' ? 'large' : size];
  const destructive = role === 'destructive';
  // Full width: the button fills what it's given, as \`buttonSizing(.flexible)\` on iOS.
  const flat = StyleSheet.flatten(style) ?? {};
  const full = flat.width === '100%' || flat.alignSelf === 'stretch';
  // `close` and `confirm` with nothing in them are SwiftUI's role-only buttons: "Close" and "Done" in the button's style,
  // as iOS 27.2 draws them outside a toolbar.
  const bare = !label && !children && !icon?.md;
  const title = label ?? (bare && role === 'close' ? 'Close' : bare && role === 'confirm' ? 'Done' : undefined);
  const md = icon?.md;
  const iconOnly = !title && !children && !!md;
  const glass = variant === 'glass' || variant === 'glassProminent';
  const accent = destructive ? color.buttonDestructive : color.tint;
  const material = useGlassMaterial('regular');
  // The body's size, for its outline: iOS's button is a capsule with Apple's continuous ends (traced on iOS 27.2 within
  // 0.45pt; a semicircle misses by 1.8), which borderRadius can't draw.
  const [body, setBody] = useState({ width: 0, height: 0 });
  const pressed = useSharedValue(0);
  // With Reduce Motion on, iOS 27.2's glass button still lights under the finger but neither grows nor stretches.
  const reduceMotion = useReducedMotion();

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
  // Disabled: glass keeps its glass with a grey label (greyer on prominent glass, which turns grey), borderless a grey
  // label and plain its text colour at half, as on iOS; the filled styles turn grey (the theme's buttonDisabled).
  const greyInk = scheme === 'dark' ? 'rgba(235, 235, 245,' : 'rgba(60, 60, 67,';
  const disabledInk =
    variant === 'glass'
      ? `${greyInk} ${buttonDisabled.glassLabel[scheme]})`
      : variant === 'glassProminent'
        ? `${greyInk} ${buttonDisabled.prominentLabel[scheme]})`
        : variant === 'borderless'
          ? `${greyInk} ${buttonDisabled.borderlessLabel})`
          : variant === 'text'
            ? `${scheme === 'dark' ? 'rgba(255, 255, 255,' : 'rgba(0, 0, 0,'} ${buttonDisabled.plainLabel})`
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
  const pressTo = (value: number, duration: number) => {
    'worklet';
    pressed.set(
      duration > 0
        ? // A fade, not movement: it stays with Reduce Motion on.
          withTiming(value, { duration, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.Never })
        : value,
    );
  };
  // The held look starts as the finger lands and fades as it lifts, on the UI thread, as the glass's own press does:
  // from the press handlers it waited on the JS thread, and lagged the glass whenever JS was busy. Watched without
  // taking the touch, so the Pressable keeps the press, its accessibility, and a finger dragged off it (its press-out).
  const touch = useManualGesture({
    enabled: !disabled && !hidden,
    onTouchesDown: () => {
      'worklet';
      pressTo(1, buttonMotion.pressIn);
    },
    onTouchesUp: () => {
      'worklet';
      pressTo(0, buttonMotion.pressOut);
    },
    onTouchesCancel: () => {
      'worklet';
      pressTo(0, buttonMotion.pressOut);
    },
  });

  // SwiftUI's border shapes: automatic is a capsule, or a circle around a lone icon. A circle is as wide as it's tall,
  // and cuts a label off at its edge as iOS's does; a rounded rectangle takes the size's corner unless given one.
  const kind = shape === 'automatic' ? (iconOnly ? 'circle' : 'capsule') : shape;
  // iOS sizes the label from its text style at the user's text size (subheadline small, body otherwise), and the
  // button grows with the label's line: 1.196 × the size it gained, SF's own line (27.2, every size, within 0.3pt).
  const category = textCategory(fontScale);
  const labelSize = metrics.fontSize === subheadline[large] ? subheadline[category] : bodyType[category][0];
  const grown = buttonGrowth * (labelSize - metrics.fontSize);
  const height = (iconOnly && kind === 'circle' ? metrics.circle : metrics.height) + grown;
  // iOS's padding runs to what's drawn: 14 to an icon, less to a label's text, which has bearings of its own.
  // Past the largest standard text size, iOS pads every size's sides a little more at each step.
  const more = buttonSidesGrow[category];
  const sidePadding =
    title && !children
      ? {
          paddingStart:
            more + (loading ? metrics.padding - buttonSpinner.inset : md ? metrics.padding : metrics.textPadding),
          paddingEnd: more + metrics.textPadding,
        }
      : { paddingHorizontal: more + metrics.padding };
  const corner = kind === 'roundedRectangle' ? Math.min(cornerRadius ?? metrics.corner, height / 2) : height / 2;
  // iOS's plain buttons hug their label, as tall as its line; the others take the shape.
  const plain = variant === 'text' || variant === 'borderless';
  const shapeStyle = plain
    ? null
    : {
        height,
        // Until it's laid out; then the continuous outline below draws it.
        borderRadius: corner,
        ...(kind === 'circle' ? { width: height, overflow: 'hidden' as const } : sidePadding),
      };

  const outline =
    shapeStyle && body.width > 0
      ? kind === 'roundedRectangle'
        ? continuousRect(body.width, body.height, corner)
        : continuousCapsule(body.width, body.height)
      : null;

  const textStyle = [
    styles.label,
    { fontSize: labelSize, lineHeight: metrics.lineHeight + grown },
    font(labelSize, '400'),
  ];
  // Custom content reads the label colour from `useButtonColor()`; bare text gets it directly.
  const contentIn = (ink: string): ReactNode =>
    children != null ? (
      <ButtonColorContext.Provider value={ink}>
        {typeof children === 'string' || typeof children === 'number' ? (
          <Text numberOfLines={1} allowFontScaling={false} style={[textStyle, { color: ink }]}>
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
        ) : md ? (
          // Laid out by its drawing beside a label, as iOS lays out an SF Symbol: a Material Symbol's box has margins of its own.
          <MaterialSymbol
            name={md}
            size={(metrics.icon * labelSize) / metrics.fontSize}
            tintColor={ink}
            trim={!!title}
          />
        ) : null}
        {title ? (
          <Text
            numberOfLines={1}
            allowFontScaling={false}
            style={[
              textStyle,
              { color: ink },
              loading
                ? { marginLeft: metrics.gap - buttonSpinner.gapLess }
                : md
                  ? { marginLeft: metrics.iconGap }
                  : null,
            ]}>
            {title}
          </Text>
        ) : null}
      </>
    );
  const content = contentIn(ink);

  const pressable = (
    <Pressable
      onPress={loading ? undefined : onPress}
      disabled={disabled || hidden}
      // iOS's buttons are silent; Android's click also held the emulator's frames mid-fade.
      android_disableSound
      onPressIn={() => pressTo(1, buttonMotion.pressIn)}
      onPressOut={() => pressTo(0, buttonMotion.pressOut)}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled }}
      testID={testID}
      onLayout={(event) => {
        const { width: w, height: h } = event.nativeEvent.layout;
        setBody({ width: w, height: h });
      }}
      style={[styles.body, shapeStyle, full ? styles.grow : null, fill && !outline ? { backgroundColor: fill } : null]}>
      {outline && fill ? (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, fillStyle]}>
          <Svg width={body.width} height={body.height}>
            <Path d={outline} fill={fill} />
          </Svg>
        </Animated.View>
      ) : null}
      {wash > 0 && shapeStyle ? (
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
            shapeStyle && kind !== 'circle' ? sidePadding : null,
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
          cornerRadius={corner}
          continuous={1}
          glassTint={
            variant !== 'glassProminent' ? undefined : disabled ? buttonDisabled.prominentTint[scheme] : accent
          }
          interactive={!disabled}
          pressGrow={reduceMotion ? 0 : glassPress.grow}
          pressGlow={variant === 'glassProminent' ? buttonGlassPress.prominent[scheme] : buttonGlassPress.clear}
          pressGlowSpread={buttonGlassPress.spread}
          pressFollow={buttonGlassPress.follow}>
          <GestureDetector gesture={touch}>{pressable}</GestureDetector>
        </NativeGlassView>
      ) : (
        <GestureDetector gesture={touch}>{pressable}</GestureDetector>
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
