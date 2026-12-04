import { useEffect, useLayoutEffect } from 'react';
import { I18nManager, StyleSheet, type ColorValue } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { field } from './tokens';

export interface CaretProps {
  /** How many dots there are. */
  count: number;
  /** Which dot the cursor's after, `null` to hide it (unfocused, or a range selected). */
  at: number | null;
  /** The width the dots lay out in. */
  width: number;
  lineHeight: number;
  align: 'left' | 'center' | 'right';
  /** How far the dots have scrolled left, to keep the cursor in view. */
  shift: number;
  /** Each dot's advance. */
  pitch: number;
  color: ColorValue;
}

// React Native swaps left and right in a right-to-left layout unless the app turned that off.
const swaps = I18nManager.isRTL && I18nManager.getConstants().doLeftAndRightSwapInRTL;

const linear = { easing: Easing.linear, reduceMotion: ReduceMotion.Never };

/**
 * A secure field's cursor: iOS's, after the dot it follows, kept in step with the dots Lucent draws (any other field's is
 * drawn natively, TextCaret). 2 wide and a line tall, fading on UIKit's one-second cycle (iOS 27.2: held 500ms, out
 * over 150, gone 200, in over 150) and held solid from each key or move.
 */
export const Caret = ({ count, at, width, lineHeight, align, shift, pitch, color }: CaretProps) => {
  // Where in the one-second cycle the cursor is, 0 to 1, -1 while hidden. One timing, repeated, rather than a sequence
  // of four: each step of a sequence starts a frame late, which made the cycle about 80ms long.
  const phase = useSharedValue(-1);
  const left = useSharedValue(0);
  const { cycle } = field;
  const period = cycle.on + cycle.out + cycle.off + cycle.in;

  const shown = at !== null && width > 0;
  useEffect(() => {
    cancelAnimation(phase);
    if (!shown) {
      phase.set(-1);
      return;
    }
    phase.set(0);
    phase.set(withRepeat(withTiming(1, { duration: period, ...linear }), -1, false));
  }, [shown, at, count, phase, period]);

  const all = count * pitch;
  const start = align === 'center' ? (width - all) / 2 : align === 'right' ? width - all : 0;
  // Its left edge after the dot, as UIKit draws it, kept inside the field.
  const x = Math.min(Math.max(0, start) + (at ?? 0) * pitch - shift, Math.max(0, width - field.caret.width));
  // Before paint, so the frame that shows a new dot shows the cursor after it.
  useLayoutEffect(() => left.set(x), [x, left]);

  const style = useAnimatedStyle(() => {
    const p = phase.get();
    const place = { [swaps ? 'right' : 'left']: left.get() };
    if (p < 0) return { ...place, opacity: 0 };
    const t = p * period;
    // Held, out, gone, back in.
    if (t < cycle.on) return { ...place, opacity: 1 };
    if (t < cycle.on + cycle.out) return { ...place, opacity: 1 - (t - cycle.on) / cycle.out };
    if (t < cycle.on + cycle.out + cycle.off) return { ...place, opacity: 0 };
    return { ...place, opacity: (t - cycle.on - cycle.out - cycle.off) / cycle.in };
  });

  return shown ? (
    <Animated.View pointerEvents="none" style={[styles.caret, { height: lineHeight, backgroundColor: color }, style]} />
  ) : null;
};

const styles = StyleSheet.create({
  caret: { position: 'absolute', top: 0, width: field.caret.width, borderRadius: field.caret.width / 2 },
});
