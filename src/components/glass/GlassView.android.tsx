import type { GlassViewProps } from 'expo-glass-effect';
import { useContext, useEffect, useId, useState, type ComponentRef, type Ref } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import { useAnimatedProps, useReducedMotion } from 'react-native-reanimated';

import { ContainerContext, cornersOf, radiusOf, resolveEffectStyle } from './helpers/shared';
import { useGlassStyleMotion } from './helpers/styleMotion';
import { AnimatedNativeGlassView } from '../../core/glass/NativeGlass';
import { useGlassMaterial } from '../../core/glass/material';
import { glassMorph, glassMorphAt } from '../../core/glass/morph';
import { glassViewPress, glassViewPressOf } from '../../core/glass/presets';
import { useLucentTheme } from '../../theme/LucentProvider';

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
  const { scheme } = useLucentTheme(undefined, colorScheme);
  const press = glassViewPressOf(size.width, size.height, scheme);
  // With Reduce Motion, iOS's pressed glass neither grows nor follows a dragged finger; it still brightens.
  const reduceMotion = useReducedMotion();
  const { clearness, presence } = useGlassStyleMotion(effect.style, effect.animate, effect.duration);

  useEffect(() => () => container?.set(id, null), [container, id]);

  const animatedProps = useAnimatedProps(() => ({
    presence: presence.get(),
    ...glassMorphAt(morph, clearness.get()),
  }));

  // Where it sits in its container, kept so a style change reaches the container without a new layout.
  const [frame, setFrame] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => {
    if (!container || !frame) return;
    container.set(id, {
      ...frame,
      ...size,
      radius,
      style: effect.style,
      animate: effect.animate,
      duration: effect.duration,
      interactive: isInteractive,
      tint: tintColor,
    });
  }, [container, id, frame, size, radius, effect.style, effect.animate, effect.duration, isInteractive, tintColor]);

  const layout = (event: LayoutChangeEvent) => {
    const { x, y, width, height } = event.nativeEvent.layout;
    setSize({ width, height });
    if (container) setFrame({ x, y });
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
