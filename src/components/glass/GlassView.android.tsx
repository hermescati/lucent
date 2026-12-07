import type { GlassViewProps } from 'expo-glass-effect';
import { useContext, useEffect, useId, useState, type ComponentRef, type Ref } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import { useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';

import { ContainerContext, cornersOf, radiusOf, resolveEffectStyle } from './helpers/shared';
import { AnimatedNativeGlassView } from '../../core/glass/NativeGlass';
import { useGlassMaterial } from '../../core/glass/material';
import { glassPress } from '../../core/glass/presets';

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
  // Its longer side sizes the press's glow; its shorter side, the material (iOS 27's glass changes with it).
  const [side, setSide] = useState(0);
  const [shorter, setShorter] = useState(0);
  const material = useGlassMaterial(effect.style, colorScheme, shorter);
  const presence = useSharedValue(effect.style === 'none' ? 0 : 1);

  useEffect(() => {
    const target = effect.style === 'none' ? 0 : 1;
    presence.set(effect.animate ? withTiming(target, { duration: effect.duration }) : target);
  }, [effect.style, effect.animate, effect.duration, presence]);

  useEffect(() => () => container?.set(id, null), [container, id]);

  const animatedProps = useAnimatedProps(() => ({ presence: presence.get() }));

  const layout = (event: LayoutChangeEvent) => {
    const { x, y, width, height } = event.nativeEvent.layout;
    setSide(Math.max(width, height));
    setShorter(Math.min(width, height));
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
      {...material}
      lift
      animatedProps={animatedProps}
      cornerRadius={radius}
      // UIKit's glass rounds every corner on the continuous curve, whatever borderCurve says (iOS 27.2: a 34pt corner
      // fits it within 0.15pt, its tail reaching 45pt along the edge); 0 is a square corner.
      cornerRadii={corners}
      continuous={1}
      glassTint={tintColor}
      interactive={isInteractive}
      pressGrow={glassPress.grow}
      pressGlow={side >= glassPress.wideFrom ? glassPress.wideGlow : glassPress.glow}
      pressGlowSpread={glassPress.glowSpread}
      style={style}
      onLayout={layout}
      {...rest}>
      {children}
    </AnimatedNativeGlassView>
  );
};
