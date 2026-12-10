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
import Animated, {
  Easing,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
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
// How far the thumb's shadow (0 6 13) reaches past the slider's edges.
const shadowRoom = 20;

// The track pulled past an end: where its ends are, from the leading edge, and its thickness as a fraction.
interface Pull {
  start: number;
  end: number;
  thick: number;
}

interface Range {
  min: number;
  max: number;
  step: number;
  // The values the thumb can reach: `lowerLimit`/`upperLimit` within `min`/`max`.
  low: number;
  high: number;
  // Values the thumb lands on (ticks without a step snap there too, as UISlider's allowsTickValuesOnly); empty: any.
  stops: number[];
  // How far in from the track's ends the value's position runs: half the thumb, or none for a thumbless slider.
  ends: number;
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
// half its width. Thumbless, the value runs the track's full length.
const positionOf = (value: number, range: Range, width: number) => {
  'worklet';
  const span = range.max - range.min;
  const amount = span > 0 ? (clamp(value, range.min, range.max) - range.min) / span : 0;
  return range.ends + amount * Math.max(0, width - 2 * range.ends);
};

const valueAt = (position: number, range: Range, width: number) => {
  'worklet';
  const travel = Math.max(1, width - 2 * range.ends);
  return range.min + ((position - range.ends) / travel) * (range.max - range.min);
};

// Ticks without a step are stops the thumb lands on, as iOS 27.2's are, unless any of them has a label: then SwiftUI
// keeps the value wherever it's set or dragged, and the ticks only mark it.
const snapsToTicks = (ticks: SliderProps['ticks']) =>
  ticks !== undefined && (typeof ticks === 'number' || !ticks.some((tick) => !!tick.label));

// A rubber band, past an end.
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
    stops: stepSize > 0 || !snapsToTicks(ticks) ? [] : [...marks].sort((a, b) => a - b),
    ends: thumbless ? 0 : half,
  };

  const range = useSharedValue<Range>(next);
  const width = useSharedValue(0);
  const bounds = useSharedValue<LensBounds>({ min: half, max: half });
  const lens = useLens(half, bounds, sliderMotion.lens);
  const current = useSharedValue(snap(value, next));
  const held = useSharedValue(false);
  // The track's thickness: thumbless, iOS 27.2's grows while held (a scrubber), as its thumb would lift.
  const thickness = useSharedValue<number>(trackHeight);
  const heldThickness = thumbless ? sliderMetrics.thumblessHeld : trackHeight;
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
      thickness.set(trackHeight);
    }
  }, [value, min, max, stepSize, low, high, neutralValue, thumbless, JSON.stringify(marks)]);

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

  // Each value icon's scale: dragged onto its end (the range's own, not a limit), it bounces, as iOS 27.2's do.
  const minIcon = useSharedValue(1);
  const maxIcon = useSharedValue(1);
  const bounce = (icon: SharedValue<number>) => {
    'worklet';
    const { delay, peak, rise, settle } = sliderMotion.iconBounce;
    icon.set(
      withDelay(
        delay,
        withSequence(withTiming(peak, { duration: rise, easing: Easing.out(Easing.quad) }), withSpring(1, settle)),
      ),
    );
  };

  const grab = useSharedValue(0);
  // Held but not yet moving: as SwiftUI's drag, the thumb stays put until the finger has gone `dragSlop` from where it
  // pressed, then follows one to one from there (keeping that distance behind).
  const moving = useSharedValue(false);
  const pan = usePanGesture({
    enabled: !disabled,
    minDistance: 0,
    hitSlop: sliderMetrics.hitSlop,
    onBegin: (event) => {
      const finger = fromStart(event.x);
      // Only the thumb grabs: a touch on the track does nothing, as on iOS. Thumbless, the whole track grabs.
      if (!thumbless && Math.abs(finger - lens.x.get()) > half + grabSlop) return;
      held.set(true);
      moving.set(false);
      grab.set(lens.x.get() - finger);
      // Thumbless, the lens isn't drawn but still carries the position, as the thumb's does.
      lens.press(finger);
      if (thumbless) thickness.set(withSpring(heldThickness, sliderMotion.thumbless.press));
      scheduleOnRN(started, current.get());
    },
    onUpdate: (event) => {
      if (!held.get()) return;
      const finger = fromStart(event.x);
      if (!moving.get()) {
        if (Math.hypot(event.translationX, event.translationY) < sliderMotion.dragSlop) return;
        moving.set(true);
        // From here it moves with the finger one to one, from where it is.
        grab.set(lens.x.get() - finger);
      }
      const r = range.get();
      const w = width.get();
      const want = finger + grab.get();
      lens.x.set(placeOf(want, r, w));
      const to = snap(valueAt(clamp(want, r.ends, Math.max(r.ends, w - r.ends)), r, w), r);
      if (to !== current.get()) {
        current.set(to);
        if (to === r.min) bounce(minIcon);
        if (to === r.max) bounce(maxIcon);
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
      lens.release(
        positionOf(current.get(), r, w),
        false,
        past ? sliderMotion.backFromEnd : undefined,
        past ? undefined : sliderMotion.snapWait,
      );
      if (thumbless) thickness.set(withSpring(trackHeight, sliderMotion.thumbless.release));
      scheduleOnRN(completed, current.get());
    },
  });

  // Past either end, the track stretches after the thumb as iOS 27.2's does, by how far past it is (whatever the drag's
  // start or speed): its near end goes with the thumb, its far end follows a third as far, and it thins with the pull.
  // Let go, it springs back with the thumb.
  // The stretched track's ends (from the leading edge) and its thickness, shared with the ticks, which ride along.
  const pull = useDerivedValue<Pull>(() => {
    const w = width.get();
    const x = lens.x.get();
    const e = range.get().ends;
    const past = w <= 0 ? 0 : x < e ? x - e : x > w - e ? x - (w - e) : 0;
    if (past === 0) return { start: 0, end: w, thick: 1 };
    const { follow, thin, thinThumbless } = sliderMotion.trackPull;
    return {
      start: past < 0 ? past : follow * past,
      end: past < 0 ? w + follow * past : w + past,
      thick: Math.max(0.5, 1 - (thumbless ? thinThumbless : thin) * Math.abs(past)),
    };
  });
  // The fill runs from the minimum's end of the track (or the neutral value's thumb position) to the thumb's centre.
  const span = useDerivedValue(() => {
    const w = width.get();
    const r = range.get();
    const from = neutral.get() > r.min ? positionOf(neutral.get(), r, w) : 0;
    const to = lens.x.get();
    // Thumbless, it ends at the track's ends: past them it's the track that stretches (iOS 27.2 shows no fill there).
    if (thumbless) {
      const at = clamp(to, 0, w);
      return { start: Math.min(from, at), end: Math.max(from, at) };
    }
    // Near an end, iOS 27.2 lets the fill's edge at the thumb run ahead of it, at `fillLead` times its pace, so it meets
    // the track's end as the thumb does (seen through the held lens): off the minimum the fill grows from a dot, and at
    // the maximum it fills the track to its end. From about 7pt in, the edge is at the thumb's centre.
    const lead = sliderMotion.fillLead;
    const nearMin = Math.min(to, Math.max(0, (to - half) * lead));
    const nearMax = Math.min(w, Math.max(to, w - Math.max(0, (w - half - to) * lead)));
    if (from === 0) return { start: 0, end: to * 2 < w ? nearMin : nearMax };
    return to >= from ? { start: from, end: nearMax } : { start: nearMin, end: from };
  });
  // Drawn with transforms alone, so a drag (or a thumbless track thickening) lays nothing out: the pieces are drawn at
  // the held thickness `drawn` and scaled to the current one. The fill is two round caps and, between them, a full-width
  // bar scaled to the gap (a plain rectangle scales without distorting; the caps overlap its ends).
  const drawn = heldThickness;
  // The track's thickness now is `thickness.get() * pull.get().thick`: thickened while held (thumbless), thinned by a pull
  // past an end. Read in each style itself, so the styles track both (nested reads aren't tracked).
  const fillBody = useAnimatedStyle(() => {
    const { start, end } = span.get();
    const w = width.get();
    const cap = thickness.get() * pull.get().thick;
    const length = Math.max(0.01, end - start - cap);
    return {
      opacity: end - start > cap && w > 0 ? 1 : 0,
      transform: [
        { translateX: along * ((start + end) / 2 - w / 2) },
        { scaleX: w > 0 ? length / w : 1 },
        { scaleY: cap / drawn },
      ],
    };
  });
  const fillStartCap = useAnimatedStyle(() => {
    const { start, end } = span.get();
    const cap = thickness.get() * pull.get().thick;
    return {
      opacity: end - start >= cap ? 1 : 0,
      transform: [{ translateX: along * (start + cap / 2 - drawn / 2) }, { scale: cap / drawn }],
    };
  });
  // Shorter than the track is tall, the fill is a dot that shrinks with it.
  const fillEndCap = useAnimatedStyle(() => {
    const { start, end } = span.get();
    const cap = thickness.get() * pull.get().thick;
    const length = end - start;
    const dot = Math.min(1, length / cap);
    return {
      opacity: length > 0.05 ? 1 : 0,
      transform: [
        { translateX: along * ((dot < 1 ? start + length / 2 : end - cap / 2) - drawn / 2) },
        { scale: Math.max(0.01, (dot * cap) / drawn) },
      ],
    };
  });
  // The track: a bar between two round ends, overlapping freely (the group they're in blends as one).
  const trackBody = useAnimatedStyle(() => {
    const w = width.get();
    const t = thickness.get() * pull.get().thick;
    return { transform: [{ scaleX: w > 0 ? Math.max(0.01, w - t) / w : 1 }, { scaleY: t / drawn }] };
  });
  const trackStart = useAnimatedStyle(() => {
    const t = thickness.get() * pull.get().thick;
    return { transform: [{ translateX: (along * (t - drawn)) / 2 }, { scale: t / drawn }] };
  });
  const trackEnd = useAnimatedStyle(() => {
    const t = thickness.get() * pull.get().thick;
    return { transform: [{ translateX: (along * (drawn - t)) / 2 }, { scale: t / drawn }] };
  });

  // The resting thumb's shadow, under the lens (which draws the white thumb itself). Plain, the thumb stays a thumb
  // while held, so its shadow stays too.
  const shadowStyle = useAnimatedStyle(() => ({
    opacity: plain ? 1 : lens.solid.get(),
    transform: [{ translateX: along * (lens.x.get() - half) }],
  }));

  const trackShape = useAnimatedStyle(() => {
    const w = width.get();
    const { start, end, thick } = pull.get();
    // Stretched along only: the pieces thin themselves, keeping their ends round.
    if (w <= 0 || thick === 1) return { transform: [{ translateX: 0 }, { scaleX: 1 }] };
    return { transform: [{ translateX: along * ((start + end) / 2 - w / 2) }, { scaleX: (end - start) / w }] };
  });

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
  const minIconStyle = useAnimatedStyle(() => ({ transform: [{ scale: minIcon.get() }] }));
  const maxIconStyle = useAnimatedStyle(() => ({ transform: [{ scale: maxIcon.get() }] }));
  const iconOf = (entry: SliderIcon | undefined, side: 'start' | 'end') =>
    entry?.md ? (
      <Animated.View
        style={[side === 'start' ? styles.iconStart : styles.iconEnd, side === 'start' ? minIconStyle : maxIconStyle]}>
        <MaterialSymbol name={entry.md} size={iconSize} tintColor={color.text} trim />
      </Animated.View>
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
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, trackShape]}>
            {/* One group, blended as a whole, so the overlapping pieces darken evenly. */}
            <View pointerEvents="none" style={[StyleSheet.absoluteFill, { mixBlendMode: blend }]}>
              <Animated.View
                style={[
                  styles.track,
                  { height: drawn, marginTop: -drawn / 2, backgroundColor: color.sliderTrack },
                  trackBody,
                ]}
              />
              {[trackStart, trackEnd].map((endStyle, index) => (
                <Animated.View
                  key={index}
                  style={[
                    styles.cap,
                    index === 1 && styles.capEnd,
                    {
                      width: drawn,
                      height: drawn,
                      marginTop: -drawn / 2,
                      borderRadius: drawn / 2,
                      backgroundColor: color.sliderTrack,
                    },
                    endStyle,
                  ]}
                />
              ))}
            </View>
            <Animated.View
              pointerEvents="none"
              style={[styles.track, { height: drawn, marginTop: -drawn / 2, backgroundColor: fillColor }, fillBody]}
            />
            {[fillStartCap, fillEndCap].map((capStyle, index) => (
              <Animated.View
                key={index}
                pointerEvents="none"
                style={[
                  styles.cap,
                  {
                    width: drawn,
                    height: drawn,
                    marginTop: -drawn / 2,
                    borderRadius: drawn / 2,
                    backgroundColor: fillColor,
                  },
                  capStyle,
                ]}
              />
            ))}
          </Animated.View>
          {thumbless
            ? null
            : marks.map((mark) => (
                <TickDot
                  key={mark}
                  value={mark}
                  range={range}
                  width={width}
                  pull={pull}
                  color={color.sliderTick}
                  blend={blend}
                />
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

// A tick: a dot under the track, at its value along the thumb's travel; the thumb covers the one it rests on. When the
// track stretches past an end, the dot moves with it, along and toward it, keeping its round shape (iOS 27.2).
const TickDot = ({
  value,
  range,
  width,
  pull,
  color,
  blend,
}: {
  blend: 'screen' | 'multiply' | 'normal';
  value: number;
  range: ReturnType<typeof useSharedValue<Range>>;
  width: ReturnType<typeof useSharedValue<number>>;
  pull: SharedValue<Pull>;
  color: string;
}) => {
  const style = useAnimatedStyle(() => {
    const w = width.get();
    const at = positionOf(value, range.get(), w);
    const { start, end, thick } = pull.get();
    const x = w > 0 ? start + (at * (end - start)) / w : at;
    return {
      transform: [{ translateX: along * (x - tick.size / 2) }, { translateY: -(1 - thick) * tick.below }],
    };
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
  capEnd: { start: undefined, end: 0 },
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
  // Faded as one layer (so the thumb doesn't show the track through it), with room around the row for the thumb's
  // shadow, which the layer would otherwise clip at the row's edges.
  disabled: {
    opacity: sliderMetrics.disabledOpacity,
    margin: -shadowRoom,
    padding: shadowRoom,
  },
});
