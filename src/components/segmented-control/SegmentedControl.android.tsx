import { requireNativeView } from 'expo';
import { AndroidHaptics, performAndroidHapticsAsync } from 'expo-haptics';
import { useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  I18nManager,
  StyleSheet,
  View,
  type AccessibilityActionEvent,
  type LayoutChangeEvent,
  type ViewProps,
} from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
  Easing,
  ReduceMotion,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { segmentedLayout, segmentedMetrics, segmentedMotion } from './tokens';
import { changeEvent, type SegmentedControlProps } from './types';
import { MaterialSymbol } from '../../core/icons/MaterialSymbol';
import { Lens } from '../../core/lens/Lens';
import { useLens, type LensBounds } from '../../core/lens/useLens';
import { LucentSchemeOverride, useFontResolver, useLucentTheme } from '../../theme/LucentProvider';
import type { LucentFontStyle } from '../../theme/typography';

// Holds a sideways drag that starts on the control for it, so the stack's swipe back doesn't take a dragged thumb
// (SidewaysTouchView).
const SidewaysTouch = requireNativeView<ViewProps>('Lucent', 'LucentSidewaysTouchView');

const { inset, grow, label, weight, dragFrom, icon } = segmentedLayout;

// Apple's spring ({ duration: 2π/ω, dampingRatio }) as Reanimated's physical one: Reanimated's own `duration` is a
// perceptual one that settles in 1.5 times it.
const physical = ({ duration, dampingRatio }: { duration: number; dampingRatio: number }) => {
  const omega = (2 * Math.PI * 1000) / duration;
  return { mass: 1, stiffness: omega * omega, damping: 2 * dampingRatio * omega, reduceMotion: ReduceMotion.Never };
};
const programmatic = physical(segmentedMotion.programmatic);

const clamp = (value: number, min: number, max: number) => {
  'worklet';
  return Math.min(max, Math.max(min, value));
};

const segmentWidth = (width: number, count: number) => {
  'worklet';
  return Math.max(0, width) / Math.max(1, count);
};

// Right to left, the segments run from the right, as iOS mirrors them: React Native reverses the label row, and the
// thumb's and the finger's positions count from the left, so they mirror the index.
const rtl = I18nManager.isRTL;

const centerOf = (index: number, width: number, count: number) => {
  'worklet';
  return segmentWidth(width, count) * ((rtl ? count - 1 - index : index) + 0.5);
};

const indexAt = (x: number, width: number, count: number) => {
  'worklet';
  const slot = clamp(Math.floor(x / Math.max(1, segmentWidth(width, count))), 0, count - 1);
  return rtl ? count - 1 - slot : slot;
};

export const SegmentedControl = ({ appearance, ...props }: SegmentedControlProps) =>
  // `appearance` forces the control's scheme, as iOS's colorScheme environment does.
  appearance ? (
    <LucentSchemeOverride colorScheme={appearance}>
      <Control {...props} />
    </LucentSchemeOverride>
  ) : (
    <Control {...props} />
  );

const Control = ({
  values = [],
  selectedIndex = -1,
  enabled = true,
  onChange,
  onValueChange,
  tintColor,
  size = 'regular',
  icons,
  accessibilityLabel,
  style,
  testID,
}: Omit<SegmentedControlProps, 'appearance'>) => {
  const { color, scheme, solid } = useLucentTheme();
  const font = useFontResolver();
  // Mini and small draw at regular's height, extra large at large's, as on iOS 27.2.
  const { height } = segmentedMetrics[size === 'large' || size === 'extraLarge' ? 'large' : 'regular'];
  const thumbHeight = height - inset * 2;
  const knob = tintColor ?? color.segmentedThumb;
  const count = values.length;
  const [selected, setSelected] = useState(selectedIndex);
  const [given, setGiven] = useState(selectedIndex);
  if (given !== selectedIndex) {
    setGiven(selectedIndex);
    setSelected(selectedIndex);
  }
  const [width, setWidth] = useState(0);
  const layoutWidth = useSharedValue(0);
  const total = useSharedValue(count);
  const shown = useSharedValue(selectedIndex);
  const bounds = useSharedValue<LensBounds>({ min: 0, max: 0 });
  const lens = useLens(0, bounds, segmentedMotion.lens);
  // Reduce Motion: the thumb fades in where it lands instead of gliding, and never lifts into glass. Followed live, as
  // iOS switches the moment the setting changes (Reanimated's own hook reads it once, at launch).
  const reduced = useSharedValue(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((on) => reduced.set(on));
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (on) => reduced.set(on));
    return () => subscription.remove();
  }, []);
  const appear = useSharedValue(1);
  const fadeTo = (index: number) => {
    'worklet';
    lens.x.set(centerOf(index, layoutWidth.get(), total.get()));
    appear.set(0);
    appear.set(
      withTiming(1, {
        duration: segmentedMotion.reducedFadeIn,
        easing: Easing.out(Easing.cubic),
        reduceMotion: ReduceMotion.Never,
      }),
    );
  };
  const grabbing = useSharedValue(false);
  const moved = useSharedValue(false);
  // Whether the finger lifted, as against a parent scroll view taking the touch: only a lift chooses a segment.
  const lifted = useSharedValue(false);
  const hover = useSharedValue(-1);
  // The segment whose label is medium: set on the UI thread as the thumb starts to move, as iOS moves the weight at the
  // start of a tap's glide and with the lens under a drag, rather than after React's commit.
  const strong = useSharedValue(selectedIndex);
  const glow = useSharedValue(1);
  // The segment whose label is dimmed under the finger (-1 for none), and whether the finger has lifted, when the dim
  // leaves faster.
  const pressed = useSharedValue(-1);
  const released = useSharedValue(false);
  const { dim } = segmentedMotion;
  // A released lens shrinks back more slowly than a tapped one, so it reaches `landedBelow` later: its dip starts at
  // once, to land ~50ms after the glass does, as iOS 27.2's does for both.
  const dipDelay = useSharedValue<number>(dim.delay);

  // The label dims and comes back as the lens lands back in the track, as iOS 27.2's does just after the drop (before
  // the thumb turns white). Drawn solid there's no glass to drop, so no dip either.
  useAnimatedReaction(
    () => lens.form.get() < dim.landedBelow,
    (landed, previous) => {
      if (landed && previous === false && !solid) {
        glow.set(0);
        glow.set(withDelay(dipDelay.get(), withSpring(1, dim.spring)));
      }
    },
  );

  // Dragged, the medium weight follows the segment under the lens.
  useAnimatedReaction(
    () => (grabbing.get() && moved.get() ? indexAt(lens.x.get(), layoutWidth.get(), total.get()) : -1),
    (next) => {
      if (next >= 0 && next !== strong.get()) {
        strong.set(next);
      }
    },
  );

  const place = (index: number, at: number, segments: number) => {
    total.set(segments);
    const ends = [centerOf(0, at, segments), centerOf(segments - 1, at, segments)];
    bounds.set({ min: Math.min(...ends), max: Math.max(...ends) });
    if (index >= 0 && !grabbing.get()) {
      lens.x.set(centerOf(index, at, segments));
    }
  };

  // Segments added or taken away: the labels change at once and the thumb takes its new width there, but it glides from
  // where it was to its segment's new middle, clipped to the track on the way, as iOS 27.2's does (the same glide as a
  // selection set from outside).
  const [clipped, setClipped] = useState(false);
  const [counted, setCounted] = useState(count);
  if (counted !== count) {
    setCounted(count);
    if (shown.get() >= 0 && shown.get() < count && layoutWidth.get() > 0 && !reduced.get()) setClipped(true);
  }
  useEffect(() => {
    const index = shown.get();
    const at = layoutWidth.get();
    const from = lens.x.get();
    place(index, at, count);
    if (index < 0 || index >= count || at <= 0 || grabbing.get()) return;
    if (reduced.get()) {
      fadeTo(index);
      return;
    }
    lens.x.set(from);
    lens.x.set(
      withSpring(centerOf(index, at, count), programmatic, (finished) => {
        if (finished) scheduleOnRN(setClipped, false);
      }),
    );
  }, [count]);

  // A selection changed from outside slides the thumb as it is, on iOS 27.2's spring, without lifting it into glass.
  useEffect(() => {
    if (selectedIndex === shown.get()) {
      return;
    }
    const from = shown.get();
    shown.set(selectedIndex);
    strong.set(selectedIndex);
    if (from >= 0 && selectedIndex >= 0 && selectedIndex < total.get() && reduced.get()) {
      fadeTo(selectedIndex);
    } else if (from >= 0 && selectedIndex >= 0 && selectedIndex < total.get()) {
      lens.x.set(withSpring(centerOf(selectedIndex, layoutWidth.get(), total.get()), programmatic));
    } else {
      place(selectedIndex, layoutWidth.get(), total.get());
    }
  }, [selectedIndex]);

  const layout = (event: LayoutChangeEvent) => {
    const next = event.nativeEvent.layout.width;
    layoutWidth.set(next);
    setWidth(next);
    place(shown.get(), next, total.get());
  };

  const tick = () => performAndroidHapticsAsync(AndroidHaptics.Segment_Frequent_Tick);

  const commit = (index: number) => {
    setSelected(index);
    const value = values[index] ?? '';
    onValueChange?.(value);
    onChange?.(changeEvent(index, value));
  };

  const pan = usePanGesture({
    enabled: enabled && count > 0,
    // The control keeps a touch that starts on it, as iOS 27.2's does inside a scroll view: a vertical drag from it
    // doesn't scroll. The dim follows through the touches, so it reads the same whichever state the pan is in.
    minDistance: 0,
    onBegin: (event) => {
      moved.set(false);
      lifted.set(false);
      const index = indexAt(event.x, layoutWidth.get(), total.get());
      grabbing.set(index === shown.get() && !reduced.get());
      if (grabbing.get()) {
        // A held thumb lifts into glass past the track, which a glide's clipping would cut off.
        scheduleOnRN(setClipped, false);
        hover.set(index);
        lens.press(event.x);
        return;
      }
      // Pressed, another segment's label dims and nothing else moves, as iOS 27.2's does; it's chosen at the lift.
      released.set(false);
      pressed.set(index === shown.get() ? -1 : index);
    },
    onTouchesMove: (event) => {
      const touch = event.allTouches[0];
      if (grabbing.get() || !touch) {
        return;
      }
      // The dim follows the finger over the other segments (not the selected one), within iOS's reach above and
      // below the control and anywhere sideways, and leaves past it.
      const reach = segmentedLayout.pressReach;
      const inside = touch.y >= -reach && touch.y <= height + reach;
      const under = inside ? indexAt(touch.x, layoutWidth.get(), total.get()) : -1;
      const next = under === shown.get() ? -1 : under;
      if (pressed.get() !== next) {
        pressed.set(next);
      }
    },
    onUpdate: (event) => {
      if (!grabbing.get()) {
        return;
      }
      if (Math.abs(event.translationX) > dragFrom) {
        moved.set(true);
      }
      if (moved.get()) {
        lens.move(event.x);
        const now = indexAt(event.x, layoutWidth.get(), total.get());
        if (now !== hover.get()) {
          hover.set(now);
          scheduleOnRN(tick);
        }
      }
    },
    // RNGH reports the lift before the gesture ends; when a scroll view takes the touch instead, the pointer is
    // cancelled and there's no lift. The gesture's own canceled flag can't tell them apart: a tap that never moved
    // ends as failed too.
    onTouchesUp: () => {
      lifted.set(true);
    },
    onFinalize: () => {
      const at = layoutWidth.get();
      const segments = total.get();
      let next = shown.get();
      // Taken by a scroll, nothing is chosen, as on iOS 27.2: the dim fades and a held thumb drops back where it was.
      const target = lifted.get() ? pressed.get() : -1;
      released.set(true);
      pressed.set(-1);
      if (grabbing.get()) {
        grabbing.set(false);
        if (moved.get() && lifted.get()) {
          next = indexAt(lens.x.get(), at, segments);
        }
        strong.set(next);
        dipDelay.set(0);
        lens.release(centerOf(next, at, segments));
      } else if (target >= 0 && target < segments) {
        // Lifted over another segment, it's chosen, and the thumb glides there as a tap's does.
        next = target;
        strong.set(next);
        dipDelay.set(dim.delay);
        if (shown.get() < 0) {
          lens.x.set(centerOf(next, at, segments));
        } else if (reduced.get()) {
          fadeTo(next);
        } else {
          lens.slide(centerOf(next, at, segments), segmentedMotion.tapForm);
        }
      }
      if (next !== shown.get()) {
        shown.set(next);
        scheduleOnRN(commit, next);
      }
    },
  });

  const choose = (index: number) => (event: AccessibilityActionEvent) => {
    if (!enabled || event.nativeEvent.actionName !== 'activate' || index === shown.get()) {
      return;
    }
    shown.set(index);
    strong.set(index);
    if (reduced.get()) {
      fadeTo(index);
    } else {
      lens.x.set(withSpring(centerOf(index, layoutWidth.get(), total.get()), programmatic));
    }
    commit(index);
  };

  const segment = segmentWidth(width, count);
  const thumb = { width: Math.max(0, segment - inset * 2), height: thumbHeight };
  const glass = { width: segment + grow.x, height: thumbHeight + grow.y };
  const visible = width > 0 && count > 0 && selected >= 0 && selected < count;

  const labels = (
    <View pointerEvents="box-none" style={styles.labels}>
      {values.map((value, index) => {
        const md = icons?.[index]?.md;
        return (
          <View
            key={index}
            accessible
            accessibilityRole="button"
            accessibilityLabel={value}
            accessibilityState={{ selected: index === selected, disabled: !enabled }}
            accessibilityActions={[{ name: 'activate' }]}
            onAccessibilityAction={choose(index)}
            style={styles.segment}>
            <PressDim
              index={index}
              pressed={pressed}
              released={released}
              dim={segmentedMotion.pressedLabel.opacity[scheme]}>
              {md ? (
                <MaterialSymbol name={md} size={icon} tintColor={color.text} />
              ) : (
                <SegmentLabel
                  index={index}
                  strong={strong}
                  glow={glow}
                  text={value}
                  color={color.text}
                  normal={font(label.fontSize, weight.normal)}
                  selected={font(label.fontSize, weight.selected)}
                />
              )}
            </PressDim>
          </View>
        );
      })}
    </View>
  );

  return (
    <SidewaysTouch style={style}>
      <GestureDetector gesture={pan}>
        <View
          testID={testID}
          accessibilityRole="tablist"
          accessibilityLabel={accessibilityLabel}
          hitSlop={segmentedLayout.hitSlop}
          needsOffscreenAlphaCompositing={!enabled}
          onLayout={layout}
          style={[
            { height, borderRadius: height / 2, backgroundColor: color.segmentedTrack },
            clipped && styles.clipped,
            !enabled && styles.disabled,
          ]}>
          {visible ? (
            <>
              {/* The thumb, and the glass it lifts into while held. iOS's thumb and track are plain capsules (their
                  ends trace semicircles within 0.03pt), not Apple's continuous curve. */}
              <Lens
                lens={lens}
                thumb={thumb}
                glass={glass}
                centerY={height / 2}
                color={knob}
                continuous={false}
                variant="thumb"
                bend="bulge"
                tune={segmentedLayout.lensTune[scheme]}
                thumbOpacity={appear}>
                {labels}
              </Lens>
            </>
          ) : (
            labels
          )}
        </View>
      </GestureDetector>
    </SidewaysTouch>
  );
};

const pressIn = physical(segmentedMotion.pressedLabel.spring);
const pressOut = physical(segmentedMotion.pressedLabel.release);

/**
 * Dims a segment's label or symbol while a finger is on it and it isn't the selected one, as iOS 27.2's.
 */
const PressDim = ({
  index,
  pressed,
  released,
  dim,
  children,
}: {
  index: number;
  pressed: SharedValue<number>;
  released: SharedValue<boolean>;
  dim: number;
  children: React.ReactNode;
}) => {
  const amount = useSharedValue(0);
  useAnimatedReaction(
    () => pressed.get() === index,
    (on, previous) => {
      if (previous !== null && on !== previous) {
        amount.set(withSpring(on ? 1 : 0, on || !released.get() ? pressIn : pressOut));
      }
    },
  );
  const style = useAnimatedStyle(() => ({
    opacity: 1 - (1 - dim) * amount.get(),
  }));
  return <Animated.View style={style}>{children}</Animated.View>;
};

/**
 * A segment's label in both weights, one over the other: which one shows follows `strong` on the UI thread, so the
 * weight moves with the thumb, not with React's commit. The medium one sits in the flow (it's the wider), and dims and
 * comes back as the thumb lands, as iOS 27.2's label does.
 */
const SegmentLabel = ({
  index,
  strong,
  glow,
  text,
  color,
  normal,
  selected,
}: {
  index: number;
  strong: SharedValue<number>;
  glow: SharedValue<number>;
  text: string;
  color: string;
  normal: LucentFontStyle;
  selected: LucentFontStyle;
}) => {
  const { depth } = segmentedMotion.dim;
  const mediumStyle = useAnimatedStyle(() => {
    const g = glow.get();
    return { opacity: strong.get() === index ? 1 - depth * 4 * g * (1 - g) : 0 };
  });
  const regularStyle = useAnimatedStyle(() => ({ opacity: strong.get() === index ? 0 : 1 }));
  const base = [styles.label, { color, fontSize: label.fontSize, lineHeight: label.lineHeight }];
  return (
    <View>
      <Animated.Text numberOfLines={1} allowFontScaling={false} style={[base, selected, mediumStyle]}>
        {text}
      </Animated.Text>
      <Animated.Text numberOfLines={1} allowFontScaling={false} style={[base, normal, styles.over, regularStyle]}>
        {text}
      </Animated.Text>
    </View>
  );
};

const styles = StyleSheet.create({
  over: { position: 'absolute', left: 0, right: 0 },
  labels: { ...StyleSheet.absoluteFill, flexDirection: 'row' },
  segment: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  label: { includeFontPadding: false, textAlign: 'center' },
  disabled: { opacity: segmentedLayout.disabledOpacity },
  clipped: { overflow: 'hidden' },
});
