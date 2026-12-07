import type { GlassViewProps } from 'expo-glass-effect';
import { useContext, useEffect, useId, useRef, useState, type ComponentRef, type Ref } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import {
  Easing,
  ReduceMotion,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { ContainerContext, cornersOf, radiusOf, resolveEffectStyle } from './helpers/shared';
import { AnimatedNativeGlassView } from '../../core/glass/NativeGlass';
import { useGlassMaterial } from '../../core/glass/material';
import { glassMorph, glassMorphAt } from '../../core/glass/morph';
import { glassViewPress, glassViewPressOf } from '../../core/glass/presets';

// A style change with `animate`, as expo-glass-effect asks UIKit for one (iOS 27.2, simulator):
// - without `animationDuration`, UIView.animate's default spring, critically damped: the glass moves as ω 12.5 between
//   regular and clear and back from none, ω 28 going to none (the material drops out ahead of the spring);
// - with one, UIKit's ease-in-out over that many seconds.
// Reduce Motion leaves it as it is (iOS 27.2 keeps the same curves), so Reanimated mustn't skip it.
const styleOmega = { between: 12.5, toNone: 28 };
const easeInOut = Easing.bezier(0.42, 0, 0.58, 1);

const styleMotion = (target: number, omega: number, duration: number) =>
  duration > 0
    ? withTiming(target, { duration, easing: easeInOut, reduceMotion: ReduceMotion.Never })
    : withSpring(target, { stiffness: omega * omega, damping: 2 * omega, mass: 1, reduceMotion: ReduceMotion.Never });

export const GlassView = ({
  glassEffectStyle,
  tintColor,
  isInteractive = false,
  colorScheme = 'auto',
  style,
  children,
  onLayout,
  ref,
  ...rest
}: GlassViewProps) => {
  const container = useContext(ContainerContext);
  const id = useId();
  const effect = resolveEffectStyle(glassEffectStyle);
  const radius = radiusOf(style);
  const corners = cornersOf(style);
  // Its shorter side sets the material (iOS 27's glass changes with it); both sides, the press.
  const [size, setSize] = useState({ width: 0, height: 0 });
  const shorter = Math.min(size.width, size.height);
  // Both materials, so a style change morphs from one to the other on the UI thread.
  const morph = glassMorph(
    useGlassMaterial('regular', colorScheme, shorter),
    useGlassMaterial('clear', colorScheme, shorter),
  );
  const press = glassViewPressOf(size.width, size.height);
  // With Reduce Motion, iOS's pressed glass neither grows nor follows a dragged finger; it still brightens.
  const reduceMotion = useReducedMotion();
  const clearness = useSharedValue(effect.style === 'clear' ? 1 : 0);
  const presence = useSharedValue(effect.style === 'none' ? 0 : 1);
  const shown = useRef(effect.style);

  useEffect(() => {
    const from = shown.current;
    shown.current = effect.style;
    if (from === effect.style) return;
    const clear = effect.style === 'clear' ? 1 : 0;
    if (!effect.animate) {
      if (effect.style !== 'none') clearness.set(clear);
      presence.set(effect.style === 'none' ? 0 : 1);
    } else if (effect.style === 'none') {
      presence.set(styleMotion(0, styleOmega.toNone, effect.duration));
    } else if (from === 'none') {
      // Back from none, the glass arrives already as its style.
      clearness.set(clear);
      presence.set(styleMotion(1, styleOmega.between, effect.duration));
    } else {
      clearness.set(styleMotion(clear, styleOmega.between, effect.duration));
    }
  }, [effect.style, effect.animate, effect.duration, clearness, presence]);

  useEffect(() => () => container?.set(id, null), [container, id]);

  const animatedProps = useAnimatedProps(() => ({
    presence: presence.get(),
    ...glassMorphAt(morph, clearness.get()),
  }));

  const layout = (event: LayoutChangeEvent) => {
    const { x, y, width, height } = event.nativeEvent.layout;
    setSize({ width, height });
    container?.set(id, {
      x,
      y,
      width,
      height,
      radius,
      style: effect.style,
      interactive: isInteractive,
      tint: tintColor,
    });
    onLayout?.(event);
  };

  if (container) {
    return (
      <View ref={ref} style={style} onLayout={layout} {...rest}>
        {children}
      </View>
    );
  }

  return (
    <AnimatedNativeGlassView
      ref={ref as unknown as Ref<ComponentRef<typeof AnimatedNativeGlassView>>}
      {...morph.same}
      lift
      animatedProps={animatedProps}
      cornerRadius={radius}
      // UIKit's glass rounds every corner on the continuous curve, whatever borderCurve says (iOS 27.2: a 34pt corner
      // fits it within 0.15pt, its tail reaching 45pt along the edge); 0 is a square corner.
      cornerRadii={corners}
      continuous={1}
      glassTint={tintColor}
      interactive={isInteractive}
      pressSpring={glassViewPress.spring}
      pressPull={glassViewPress.pull}
      pressLean={glassViewPress.lean}
      pressGrow={reduceMotion ? 0 : press.grow}
      pressGlow={press.glow}
      pressGlowSpread={glassViewPress.glowSpread}
      style={style}
      onLayout={layout}
      {...rest}>
      {children}
    </AnimatedNativeGlassView>
  );
};
