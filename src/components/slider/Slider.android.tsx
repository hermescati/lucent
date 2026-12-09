import { AndroidHaptics, performAndroidHapticsAsync } from 'expo-haptics';
import { useContext, useEffect } from 'react';
import {
  I18nManager,
  StyleSheet,
  View,
  useWindowDimensions,
  type AccessibilityActionEvent,
  type LayoutChangeEvent,
} from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { lensSlider, sliderMetrics, sliderMotion } from './tokens';
import type { SliderIcon, SliderProps } from './types';
import { FormRowContext } from '../../core/hosted';
import { MaterialSymbol } from '../../core/icons/MaterialSymbol';
import { Lens } from '../../core/lens/Lens';
import { useLens, type LensBounds } from '../../core/lens/useLens';
import { bodyType, textCategory } from '../../core/textSize';
import { useLucentTheme } from '../../theme/LucentProvider';
import { contrastTint } from '../../theme/colors';
import { useHighTextContrast } from '../../theme/solid';

const { height, thumb, glass, grabSlop, tick, icon: iconMetrics } = sliderMetrics;
const half = thumb.width / 2;
// iOS 27.2 draws the thumb half a point below the track's centre.
const thumbY = height / 2 + sliderMetrics.thumbDrop;

interface Range {
  min: number;
  max: number;
  step: number;
  // The values the thumb can reach: `lowerLimit`/`upperLimit` within `min`/`max`.
  low: number;
  high: number;
  // Values the thumb lands on (ticks without a step snap there too, as UISlider's allowsTickValuesOnly); empty: any.
  stops: number[];
}

const clamp = (value: number, min: number, max: number) => {
  'worklet';
  return Math.min(max, Math.max(min, value));
};

const snap = (value: number, range: Range) => {
  'worklet';
  const clamped = clamp(value, range.low, range.high);
  if (range.step > 0) {
    const stepped = range.min + Math.round((clamped - range.min) / range.step) * range.step;
    return clamp(stepped, range.low, range.high);
  }
  if (range.stops.length > 0) {
    let best = range.stops[0];
    for (const stop of range.stops) if (Math.abs(stop - clamped) < Math.abs(best - clamped)) best = stop;
    return clamp(best, range.low, range.high);
  }
  return clamped;
};

// Where a value puts the thumb's centre, from the slider's left: its centre travels between the track's ends, inset by
// half its width.
const positionOf = (value: number, range: Range, width: number) => {
  'worklet';
  const span = range.max - range.min;
  const amount = span > 0 ? (clamp(value, range.min, range.max) - range.min) / span : 0;
  return half + amount * Math.max(0, width - thumb.width);
};

const valueAt = (position: number, range: Range, width: number) => {
  'worklet';
  const travel = Math.max(1, width - thumb.width);
  return range.min + ((position - half) / travel) * (range.max - range.min);
};

// UIScrollView's rubber band, past an end.
const band = (past: number) => {
  'worklet';
  const { constant, dimension } = sliderMotion.band;
  return (1 - 1 / ((past * constant) / dimension + 1)) * dimension;
};

// Where the thumb sits for a finger at `want`: there, within its limits; past them, rubber-banded; with steps (or ticks
// that snap), drawn toward the nearer one on iOS's curve.
const placeOf = (want: number, range: Range, width: number) => {
  'worklet';
  const lo = positionOf(range.low, range, width);
  const hi = positionOf(range.high, range, width);
  if (want < lo) return lo - band(lo - want);
  if (want > hi) return hi + band(want - hi);
  const value = valueAt(want, range, width);
  let a = value;
  let b = value;
  if (range.step > 0) {
    a = range.min + Math.floor((value - range.min) / range.step) * range.step;
    b = a + range.step;
  } else if (range.stops.length > 0) {
    a = range.stops[0];
    b = range.stops[range.stops.length - 1];
    for (const stop of range.stops) {
      if (stop <= value) a = stop;
      if (stop >= value) {
        b = stop;
        break;
      }
    }
  } else {
    return want;
  }
  const from = positionOf(clamp(a, range.low, range.high), range, width);
  const to = positionOf(clamp(b, range.low, range.high), range, width);
  if (to - from < 0.5) return from;
  const q = clamp((want - from) / (to - from), 0, 1);
  const n = sliderMotion.magnet;
  const pulled = q ** n / (q ** n + (1 - q) ** n);
  return from + (to - from) * pulled;
};

// The ticks' values: a count spread evenly, each tick's own, or (a stepped slider without ticks) every step, as iOS
// 26 draws them.
const tickValues = (ticks: SliderProps['ticks'], min: number, max: number, step: number) => {
  if (Array.isArray(ticks)) return ticks.map((entry) => entry.value);
  const count = typeof ticks === 'number' ? ticks : step > 0 ? Math.floor((max - min) / step + 1e-9) + 1 : 0;
  if (count < 1) return [];
  if (count === 1) return [min];
  return Array.from({ length: count }, (_, index) => min + ((max - min) * index) / (count - 1));
};

const rtl = I18nManager.isRTL;
// The layers hang from the leading edge and move along it: leftward in right-to-left.
const along = rtl ? -1 : 1;

export const Slider = ({
  value,
  onValueChange,
  min = 0,
  max = 1,
  step,
  disabled = false,
  testID,
  tintColor,
  minimumValueIcon,
  maximumValueIcon,
  accessibilityLabel,
  onSlidingStart,
  onSlidingComplete,
  lowerLimit,
  upperLimit,
  neutralValue,
  ticks,
  thumb: thumbVisibility = 'automatic',
  style,
}: SliderProps) => {
  const { color, scheme, solid } = useLucentTheme();
  // Under Reduce Motion iOS 27.2 keeps the thumb as it is while held (no lens, stretch or shrink); its position moves
  // as always. Drawn solid, it does the same.
  const plain = useReducedMotion() || solid;
  // Under Increase Contrast (here, high-contrast text) iOS 27.2 strengthens the fill alone.
  const highContrast = useHighTextContrast();
  const tint = tintColor ?? color.tint;
  const fillColor = highContrast ? contrastTint(tint, scheme) : tint;
  // Drawn solid, the track and ticks are opaque: blended, they vanish over a dark photo in light mode.
  const blend = solid ? 'normal' : scheme === 'dark' ? 'screen' : 'multiply';
  const row = useContext(FormRowContext);
  const { fontScale } = useWindowDimensions();
  const thumbless = thumbVisibility === 'hidden';
  const trackHeight = thumbless ? sliderMetrics.thumblessTrack : sliderMetrics.track;
  const stepSize = step !== undefined && step > 0 ? step : 0;
  const marks = tickValues(ticks, min, max, stepSize);
  const low = Math.max(min, lowerLimit ?? min);
  const high = Math.max(low, Math.min(max, upperLimit ?? max));
  const next: Range = {
    min,
    max,
    step: stepSize,
    low,
    high,
    stops: stepSize > 0 ? [] : ticks !== undefined ? [...marks].sort((a, b) => a - b) : [],
  };

  const range = useSharedValue<Range>(next);
  const width = useSharedValue(0);
  const bounds = useSharedValue<LensBounds>({ min: half, max: half });
  const lens = useLens(half, bounds, sliderMotion.lens);
  const current = useSharedValue(snap(value, next));
  const held = useSharedValue(false);
  const neutral = useSharedValue(neutralValue ?? min);

  const boundsOf = (r: Range, w: number): LensBounds => ({
    min: positionOf(r.low, r, w),
    max: positionOf(r.high, r, w),
  });

  useEffect(() => {
    range.set(next);
    neutral.set(neutralValue ?? min);
    bounds.set(boundsOf(next, width.get()));
    if (!held.get()) {
      const settled = snap(value, next);
      current.set(settled);
      lens.x.set(positionOf(settled, next, width.get()));
    }
  }, [value, min, max, stepSize, low, high, neutralValue, JSON.stringify(marks)]);

  const layout = (event: LayoutChangeEvent) => {
    const w = event.nativeEvent.layout.width;
    width.set(w);
    bounds.set(boundsOf(range.get(), w));
    if (!held.get()) lens.x.set(positionOf(current.get(), range.get(), w));
  };

  const changed = (to: number) => onValueChange(to);
  const started = (at: number) => onSlidingStart?.(at);
  const completed = (at: number) => onSlidingComplete?.(at);
  // A step reached, as iOS 26's stepped slider taps.
  const tickHaptic = () => performAndroidHapticsAsync(AndroidHaptics.Segment_Frequent_Tick);

  // Finger positions arrive from the left; the slider's minimum is at its leading end.
  const fromStart = (x: number) => {
    'worklet';
    return rtl ? width.get() - x : x;
  };

  const grab = useSharedValue(0);
  const pan = usePanGesture({
    enabled: !disabled && !thumbless,
    minDistance: 0,
    hitSlop: sliderMetrics.hitSlop,
    onBegin: (event) => {
      const finger = fromStart(event.x);
      // Only the thumb grabs: a touch on the track does nothing, as on iOS.
      if (Math.abs(finger - lens.x.get()) > half + grabSlop) return;
      held.set(true);
      // It keeps where it was grabbed, moving with the finger one to one.
      grab.set(lens.x.get() - finger);
      lens.press(finger);
      scheduleOnRN(started, current.get());
    },
    onUpdate: (event) => {
      if (!held.get()) return;
      const r = range.get();
      const w = width.get();
      const want = fromStart(event.x) + grab.get();
      lens.x.set(placeOf(want, r, w));
      const to = snap(valueAt(clamp(want, half, Math.max(half, w - half)), r, w), r);
      if (to !== current.get()) {
        current.set(to);
        // The haptic first, so it lands with the step rather than behind the app's render of the new value.
        if (r.step > 0 || r.stops.length > 0) scheduleOnRN(tickHaptic);
        scheduleOnRN(changed, to);
      }
    },
    onFinalize: () => {
      if (!held.get()) return;
      held.set(false);
      const r = range.get();
      const w = width.get();
      const at = lens.x.get();
      const past = at < positionOf(r.low, r, w) - 0.5 || at > positionOf(r.high, r, w) + 0.5;
      // Back to its value's place: from past an end on a slow spring, off a step on a quick one.
      lens.release(positionOf(current.get(), r, w), false, past ? sliderMotion.backFromEnd : undefined);
      scheduleOnRN(completed, current.get());
    },
  });

  // The fill runs from the minimum's end of the track (or the neutral value's thumb position) to the thumb's centre.
  const span = useDerivedValue(() => {
    const w = width.get();
    const r = range.get();
    const from = neutral.get() > r.min ? positionOf(neutral.get(), r, w) : 0;
    const to = thumbless ? positionOf(current.get(), r, w) : lens.x.get();
    // At the minimum the thumb covers the whole fill, as iOS's: none of its rounded end peeks past the thumb's.
    const empty = from === 0 && to <= half + 0.5;
    const start = Math.min(from, to);
    return { start, end: empty ? start : Math.max(from, to) };
  });
  // Drawn with transforms alone, so a drag lays nothing out: two round caps and, between them, a full-width bar scaled
  // to the gap (a plain rectangle scales without distorting; the caps overlap its ends).
  const cap = trackHeight;
  const fillBody = useAnimatedStyle(() => {
    const { start, end } = span.get();
    const w = width.get();
    const length = Math.max(0.01, end - start - cap);
    return {
      opacity: end > start && w > 0 ? 1 : 0,
      transform: [{ translateX: along * ((start + end) / 2 - w / 2) }, { scaleX: w > 0 ? length / w : 1 }],
    };
  });
  const fillStartCap = useAnimatedStyle(() => {
    const { start, end } = span.get();
    return { opacity: end > start ? 1 : 0, transform: [{ translateX: along * start }] };
  });
  const fillEndCap = useAnimatedStyle(() => {
    const { start, end } = span.get();
    return { opacity: end > start ? 1 : 0, transform: [{ translateX: along * (end - cap) }] };
  });

  // The resting thumb's shadow, under the lens (which draws the white thumb itself). Plain, the thumb stays a thumb
  // while held, so its shadow stays too.
  const shadowStyle = useAnimatedStyle(() => ({
    opacity: plain ? 1 : lens.solid.get(),
    transform: [{ translateX: along * (lens.x.get() - half) }],
  }));

  const adjust = (event: AccessibilityActionEvent) => {
    const direction =
      event.nativeEvent.actionName === 'increment' ? 1 : event.nativeEvent.actionName === 'decrement' ? -1 : 0;
    if (disabled || direction === 0) return;
    const r = range.get();
    const amount = stepSize > 0 ? stepSize : (max - min) / sliderMetrics.accessibilitySteps;
    const to = snap(current.get() + direction * amount, r);
    if (to === current.get()) return;
    current.set(to);
    lens.x.set(positionOf(to, r, width.get()));
    onValueChange(to);
  };

  const iconSize = bodyType[textCategory(fontScale)][0] * iconMetrics.scale;
  const iconOf = (entry: SliderIcon | undefined, side: 'start' | 'end') =>
    entry?.md ? (
      <View style={side === 'start' ? styles.iconStart : styles.iconEnd}>
        <MaterialSymbol name={entry.md} size={iconSize} tintColor={color.text} trim />
      </View>
    ) : null;

  const slider = (
    <View style={[styles.row, disabled && styles.disabled]} needsOffscreenAlphaCompositing={disabled}>
      {iconOf(minimumValueIcon, 'start')}
      <GestureDetector gesture={pan}>
        <View
          testID={testID}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={accessibilityLabel}
          accessibilityState={{ disabled }}
          accessibilityValue={{ min, max, now: value }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={adjust}
          onLayout={layout}
          style={styles.slider}>
          {/* The track and ticks blend into what's behind, as iOS 27.2's: multiplied in light mode, screened in dark. */}
          <View
            style={[
              styles.track,
              {
                height: trackHeight,
                marginTop: -trackHeight / 2,
                borderRadius: trackHeight / 2,
                backgroundColor: color.sliderTrack,
                mixBlendMode: blend,
              },
            ]}
          />
          <Animated.View
            pointerEvents="none"
            style={[
              styles.track,
              { height: trackHeight, marginTop: -trackHeight / 2, backgroundColor: fillColor },
              fillBody,
            ]}
          />
          {[fillStartCap, fillEndCap].map((capStyle, index) => (
            <Animated.View
              key={index}
              pointerEvents="none"
              style={[
                styles.cap,
                {
                  width: cap,
                  height: cap,
                  marginTop: -cap / 2,
                  borderRadius: cap / 2,
                  backgroundColor: fillColor,
                },
                capStyle,
              ]}
            />
          ))}
          {thumbless
            ? null
            : marks.map((mark) => (
                <TickDot key={mark} value={mark} range={range} width={width} color={color.sliderTick} blend={blend} />
              ))}
          {thumbless ? null : (
            <>
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.shadow,
                  { boxShadow: `0px 0.5px 4px ${color.sliderShadow}, 0px 6px 13px ${color.sliderShadowFar}` },
                  shadowStyle,
                ]}
              />
              <Lens
                lens={lens}
                thumb={thumb}
                glass={glass}
                centerY={thumbY}
                color={color.sliderThumb}
                bend="pull"
                tune={lensSlider}
                plain={plain}
                fromStart
              />
            </>
          )}
        </View>
      </GestureDetector>
      {iconOf(maximumValueIcon, 'end')}
    </View>
  );

  if (!row) return <View style={[styles.alone, style]}>{slider}</View>;
  return (
    <View style={[{ paddingHorizontal: row.margin, paddingVertical: sliderMetrics.rowPadding }, style]}>
      {slider}
      {row.last ? null : (
        <View
          // Inset at both ends under a slider, as iOS 27.2's form draws it.
          style={[
            styles.separator,
            { start: row.margin, end: row.margin, height: row.separatorWidth, backgroundColor: row.separator },
          ]}
          pointerEvents="none"
        />
      )}
    </View>
  );
};

// A tick: a dot under the track, at its value along the thumb's travel; the thumb covers the one it rests on.
const TickDot = ({
  value,
  range,
  width,
  color,
  blend,
}: {
  blend: 'screen' | 'multiply' | 'normal';
  value: number;
  range: ReturnType<typeof useSharedValue<Range>>;
  width: ReturnType<typeof useSharedValue<number>>;
  color: string;
}) => {
  const style = useAnimatedStyle(() => {
    const at = positionOf(value, range.get(), width.get());
    return { transform: [{ translateX: along * (at - tick.size / 2) }] };
  });
  return (
    <Animated.View pointerEvents="none" style={[styles.tick, { backgroundColor: color, mixBlendMode: blend }, style]} />
  );
};

const styles = StyleSheet.create({
  alone: { alignSelf: 'stretch' },
  row: { flexDirection: 'row', alignItems: 'center' },
  slider: { flex: 1, height, justifyContent: 'center' },
  track: { position: 'absolute', start: 0, end: 0, top: height / 2 },
  cap: { position: 'absolute', start: 0, top: height / 2 },
  tick: {
    position: 'absolute',
    start: 0,
    top: height / 2 + tick.below - tick.size / 2,
    width: tick.size,
    height: tick.size,
    borderRadius: tick.size / 2,
  },
  shadow: {
    position: 'absolute',
    start: 0,
    top: thumbY - thumb.height / 2,
    width: thumb.width,
    height: thumb.height,
    borderRadius: thumb.height / 2,
  },
  iconStart: { marginStart: iconMetrics.inset, marginEnd: iconMetrics.gap },
  iconEnd: { marginStart: iconMetrics.gap, marginEnd: iconMetrics.inset },
  separator: { position: 'absolute', bottom: 0 },
  disabled: { opacity: sliderMetrics.disabledOpacity },
});
