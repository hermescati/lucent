import type { GlassStyle } from 'expo-glass-effect';
import { useEffect, useRef } from 'react';
import { Easing, ReduceMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnUI } from 'react-native-worklets';

// A style change with `animate`, as expo-glass-effect asks UIKit for one (iOS 27.2, simulator):
// - without `animationDuration`, UIView.animate's default spring, critically damped: the glass moves as ω 12.5 between
//   regular and clear and back from none, ω 28 going to none (the material drops out ahead of the spring);
// - with one, UIKit's ease-in-out over that many seconds.
// Reduce Motion leaves it as it is (iOS 27.2 keeps the same curves), so Reanimated mustn't skip it.
const styleOmega = { between: 12.5, toNone: 28 };
const easeInOut = Easing.bezier(0.42, 0, 0.58, 1);
// Below this much presence the glass can't be seen, so its material can change at once.
const unseen = 0.02;

const styleMotion = (target: number, omega: number, duration: number) => {
  'worklet';
  return duration > 0
    ? withTiming(target, { duration, easing: easeInOut, reduceMotion: ReduceMotion.Never })
    : withSpring(target, { stiffness: omega * omega, damping: 2 * omega, mass: 1, reduceMotion: ReduceMotion.Never });
};

/**
 * How clear (0 regular, 1 clear) and how present (0 none, 1 there) the glass is, moving as UIKit's does when its style
 * changes. Every change starts from where the glass is, on the UI thread: one coming back from none while the glass is
 * still fading out turns its material from where it is instead of jumping.
 */
export const useGlassStyleMotion = (style: GlassStyle, animate: boolean, duration: number) => {
  const clearness = useSharedValue(style === 'clear' ? 1 : 0);
  const presence = useSharedValue(style === 'none' ? 0 : 1);
  const shown = useRef(style);

  useEffect(() => {
    const from = shown.current;
    shown.current = style;
    if (from === style) return;
    const clear = style === 'clear' ? 1 : 0;
    scheduleOnUI(() => {
      'worklet';
      if (!animate) {
        if (style !== 'none') clearness.set(clear);
        presence.set(style === 'none' ? 0 : 1);
      } else if (style === 'none') {
        presence.set(styleMotion(0, styleOmega.toNone, duration));
      } else {
        // Back from none, a glass already gone arrives as its style; one still fading turns as it comes back.
        if (from === 'none' && presence.get() < unseen) clearness.set(clear);
        else clearness.set(styleMotion(clear, styleOmega.between, duration));
        presence.set(styleMotion(1, styleOmega.between, duration));
      }
    });
  }, [style, animate, duration, clearness, presence]);

  return { clearness, presence };
};
