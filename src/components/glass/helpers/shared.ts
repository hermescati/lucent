import type { GlassStyle, GlassViewProps } from 'expo-glass-effect';
import { I18nManager, StyleSheet, type ColorValue, type StyleProp, type ViewStyle } from 'react-native';

import { createLucentContext } from '../../../theme/context';

export interface GlassShape {
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
  style: GlassStyle;
  // How a change to its style moves (glassEffectStyle's animate and animationDuration, in ms).
  animate: boolean;
  duration: number;
  interactive: boolean;
  tint?: ColorValue;
}

export interface GlassContainerContext {
  set: (id: string, shape: GlassShape | null) => void;
}

export const ContainerContext = createLucentContext<GlassContainerContext | null>('GlassContainer', null);

export const resolveEffectStyle = (value: GlassViewProps['glassEffectStyle']) => {
  if (value === undefined) {
    return { style: 'regular' as GlassStyle, animate: false, duration: 0 };
  }
  if (typeof value === 'string') {
    return { style: value, animate: false, duration: 0 };
  }
  return { style: value.style, animate: value.animate ?? false, duration: (value.animationDuration ?? 0) * 1000 };
};

export const radiusOf = (style: StyleProp<ViewStyle>): number => {
  if (Array.isArray(style)) {
    return style.reduce<number>((found, part) => radiusOf(part) || found, 0);
  }
  if (style && typeof style === 'object' && 'borderRadius' in style && typeof style.borderRadius === 'number') {
    return style.borderRadius;
  }
  return 0;
};

const numberOr = (...values: unknown[]) => values.find((value): value is number => typeof value === 'number');

/**
 * Each corner's radius as UIKit's glass gets it from expo-glass-effect: top-left, top-right, bottom-right, bottom-left,
 * a side's own radius over its start/end one (flipped right to left), then `borderRadius`, then 0 (a square corner).
 */
export const cornersOf = (style: StyleProp<ViewStyle>): [number, number, number, number] => {
  const flat = StyleSheet.flatten(style) ?? {};
  const rtl = I18nManager.isRTL;
  const all = numberOr(flat.borderRadius) ?? 0;
  const topStart = numberOr(flat.borderTopStartRadius);
  const topEnd = numberOr(flat.borderTopEndRadius);
  const bottomStart = numberOr(flat.borderBottomStartRadius);
  const bottomEnd = numberOr(flat.borderBottomEndRadius);
  return [
    numberOr(flat.borderTopLeftRadius, rtl ? topEnd : topStart) ?? all,
    numberOr(flat.borderTopRightRadius, rtl ? topStart : topEnd) ?? all,
    numberOr(flat.borderBottomRightRadius, rtl ? bottomStart : bottomEnd) ?? all,
    numberOr(flat.borderBottomLeftRadius, rtl ? bottomEnd : bottomStart) ?? all,
  ];
};
