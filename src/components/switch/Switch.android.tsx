import { requireNativeView } from 'expo';
import { AndroidHaptics, performAndroidHapticsAsync } from 'expo-haptics';
import { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  I18nManager,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type AccessibilityActionEvent,
  type ViewProps,
} from 'react-native';
import { GestureDetector, useManualGesture, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { lensSwitch, lensSwitchFrost, switchButton, switchMetrics, switchMotion } from './tokens';
import type { SwitchProps } from './types';
import { continuousCapsule } from '../../core/glass/continuous';
import { MaterialSymbol } from '../../core/icons/MaterialSymbol';
import { Lens } from '../../core/lens/Lens';
import { useLens, type LensBounds, type ReleaseFrost } from '../../core/lens/useLens';
import { useFontResolver, useLucentTheme } from '../../theme/LucentProvider';

// Holds a sideways drag that starts on the switch for it, so the stack's swipe back doesn't take a dragged thumb
// (SidewaysTouchView).
const SidewaysTouch = requireNativeView<ViewProps>('Lucent', 'LucentSidewaysTouchView');

const { track, thumb, glass, inset, dragFrom, toneAt } = switchMetrics;

// Apple's spring ({ duration: 2π/ω, dampingRatio }) as Reanimated's physical one, which iOS still runs with Reduce
// Motion on: Reanimated's own `duration` is a perceptual one that settles in 1.5 times it.
const physical = ({ duration, dampingRatio }: { duration: number; dampingRatio: number }) => {
  const omega = (2 * Math.PI * 1000) / duration;
  return { mass: 1, stiffness: omega * omega, damping: 2 * dampingRatio * omega, reduceMotion: ReduceMotion.Never };
};
const slideSpring = physical(switchMotion.slide);
const toneOn = physical(switchMotion.toneOn);
const toneOnDrag = physical(switchMotion.toneOnDrag);
const toneOff = physical(switchMotion.toneOff);
const toneSet = physical(switchMotion.toneSet);
const toneReduced = physical(switchMotion.toneReduced);

// The thumb's middle at each end, counted from the track's left edge. Right to left, iOS mirrors the switch: on is at
// the left end.
const rtl = I18nManager.isRTL;
const leftEnd = inset + thumb.width / 2;
const rightEnd = track.width - leftEnd;
const centerOf = (on: boolean) => {
  'worklet';
  return on !== rtl ? rightEnd : leftEnd;
};
// How far along from off to on a position is, 0 to 1 (past the ends, beyond).
const alongOf = (x: number) => {
  'worklet';
  const along = (x - leftEnd) / (rightEnd - leftEnd);
  return rtl ? 1 - along : along;
};

// Follows Reduce Motion live, as iOS switches the moment the setting changes (Reanimated's own hook reads it once).
const useReducedMotion = () => {
  const reduced = useSharedValue(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((on) => reduced.set(on));
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (on) => reduced.set(on));
    return () => subscription.remove();
  }, []);
  return reduced;
};

const tick = (on: boolean) => performAndroidHapticsAsync(on ? AndroidHaptics.Toggle_On : AndroidHaptics.Toggle_Off);

export const Switch = (props: SwitchProps) =>
  props.variant === 'button' ? <ToggleButton {...props} /> : <SwitchControl {...props} />;

/**
 * Keeps a controlled switch honest, as React Native's Switch does: after asking the parent for a change, re-render and
 * check the value it settled on; if it kept the old one, `revert` slides back. Checking on the next frame instead raced
 * slow parent renders.
 */
const useControlled = (value: boolean, shown: SharedValue<boolean>, revert: (to: boolean) => void) => {
  const latest = useRef(value);
  const asked = useRef(false);
  const [, recheck] = useReducer((n: number) => n + 1, 0);
  useLayoutEffect(() => {
    latest.current = value;
  }, [value]);
  useLayoutEffect(() => {
    if (asked.current) {
      asked.current = false;
      if (shown.get() !== value) {
        revert(value);
      }
    }
  });
  return (next: boolean, onValueChange: (value: boolean) => void) => {
    if (next === latest.current) {
      return;
    }
    asked.current = true;
    onValueChange(next);
    recheck();
  };
};

const SwitchControl = ({
  value,
  onValueChange,
  label,
  icon,
  tintColor,
  accessibilityLabel,
  disabled = false,
  testID,
  style,
}: SwitchProps) => {
  const { color, scheme, solid } = useLucentTheme();
  const font = useFontResolver();
  const { fontScale } = useWindowDimensions();
  const onColor = tintColor ?? color.switchOn;
  const bounds = useSharedValue<LensBounds>({ min: leftEnd, max: rightEnd });
  const lens = useLens(centerOf(value), bounds, {
    ...switchMotion.lens,
    solidSpring: switchMotion.solidSpring[scheme],
  });
  const tone = useSharedValue(value ? 1 : 0);
  const toneTarget = useSharedValue(value ? 1 : 0);
  const moved = useSharedValue(false);
  // The end a drag last reached (-1 none yet, 0 off, 1 on), and whether it reached the other end from where it started.
  const reachedEnd = useSharedValue(-1);
  const crossed = useSharedValue(false);
  // Whether the finger lifted, as against a scroll view taking the touch: only a lift toggles.
  const lifted = useSharedValue(false);
  const shown = useSharedValue(value);
  // Runs a tap's slide after its beat (switchMotion.tapSlideDelay), on the UI thread.
  const wait = useSharedValue(0);
  // Where the thumb was when the finger landed: with Reduce Motion, a dragged thumb keeps where it was grabbed.
  const grabX = useSharedValue(centerOf(value));
  // When the finger landed, to tell a tap from a press (Date.now(), ms).
  const pressedAt = useSharedValue(0);
  // A drop's track colour, waiting for the lens to deflate to `dropAt` and set off (-1 for none).
  const dropTone = useSharedValue(-1);
  const dropAt = useSharedValue(0);
  const reduced = useReducedMotion();

  const toneTo = (on: boolean, spring?: typeof toneOn, delay?: number) => {
    'worklet';
    const to = on ? 1 : 0;
    if (toneTarget.get() !== to) {
      toneTarget.set(to);
      const turn = withSpring(to, spring ?? (reduced.get() ? toneReduced : on ? toneOn : toneOff));
      tone.set(delay ? withDelay(delay, turn) : turn);
    }
  };

  // Set from outside (or by a screen reader, or a parent keeping the old value): the white thumb slides across as it
  // is, without lifting into glass, as iOS 27.2's does.
  const slideTo = (on: boolean) => {
    'worklet';
    shown.set(on);
    lens.x.set(withSpring(centerOf(on), slideSpring));
    toneTo(on, reduced.get() ? toneReduced : toneSet);
  };

  useEffect(() => {
    if (shown.get() !== value) {
      slideTo(value);
    }
  }, [value]);

  const ask = useControlled(value, shown, slideTo);
  const commit = (next: boolean) => {
    tick(next);
    ask(next, onValueChange);
  };

  // The lens slides to where the switch lands; the tone starts with it.
  const land = (
    on: boolean,
    toneDelay?: number,
    frost?: boolean | ReleaseFrost,
    edges?: { lead: number; trail: number },
    wait?: number,
  ) => {
    'worklet';
    if (reduced.get()) {
      lens.x.set(withSpring(centerOf(on), slideSpring));
    } else {
      lens.release(centerOf(on), frost, edges, wait);
    }
    toneTo(on, undefined, toneDelay);
  };

  // A dropping lens's track colour turns as it sets off across.
  useAnimatedReaction(
    () => dropTone.get() >= 0 && lens.form.get() <= dropAt.get(),
    (go) => {
      if (go) {
        const on = dropTone.get() === 1;
        dropTone.set(-1);
        toneTo(on, on ? toneOnDrag : undefined, switchMotion.toneDelay.drop);
      }
    },
  );

  const reach = (end: number) => {
    'worklet';
    reachedEnd.set(end);
    if (end !== (shown.get() ? 1 : 0)) {
      crossed.set(true);
    }
  };

  const pan = usePanGesture({
    enabled: !disabled,
    // The switch keeps a touch that starts on it: a drag from it doesn't scroll, as on iOS.
    minDistance: 0,
    onBegin: (event) => {
      moved.set(false);
      lifted.set(false);
      reachedEnd.set(-1);
      crossed.set(false);
      wait.set(0);
      grabX.set(lens.x.get());
      pressedAt.set(Date.now());
      dropTone.set(-1);
      // A tap whose slide was still waiting when this finger landed never started its tone: start it now, so the
      // track can't stay on the old colour.
      toneTo(shown.get());
      // With Reduce Motion on, iOS 27.2's thumb never lifts into glass.
      if (!reduced.get()) {
        lens.press(event.x);
      }
    },
    onUpdate: (event) => {
      if (Math.abs(event.translationX) > dragFrom) {
        moved.set(true);
      }
      if (!moved.get()) {
        return;
      }
      if (reduced.get()) {
        // Without the lens, the white thumb follows the finger within the track.
        lens.x.set(Math.min(rightEnd, Math.max(leftEnd, grabX.get() + event.translationX)));
      } else {
        lens.move(event.x);
      }
      // The track turns on only as the lens reaches the on end, and off at the off end.
      const along = alongOf(lens.x.get());
      if (along >= toneAt) {
        toneTo(true, reduced.get() ? undefined : toneOnDrag);
        reach(1);
      } else if (along <= 1 - toneAt) {
        toneTo(false);
        reach(0);
      }
    },
    // RNGH reports the lift before the gesture ends; a scroll view taking the touch cancels it with no lift.
    onTouchesUp: () => {
      lifted.set(true);
    },
    onFinalize: (event) => {
      if (!lifted.get()) {
        // Taken by a scroll: nothing changes, and a held lens drops back where it was.
        land(shown.get());
        return;
      }
      // Where the finger lifted, not where the lens has got to: a fast flick leaves the lens behind the finger, and iOS
      // 27.2 lands a flick across on the far end.
      const along = alongOf(event.x);
      if (moved.get()) {
        if (along >= toneAt) {
          reach(1);
        } else if (along <= 1 - toneAt) {
          reach(0);
        }
      }
      // A drag that reached the other end lands on the last end it reached; anything else toggles it as a tap does: a
      // short drag let go nearer where it started, a press dragged off the switch (iOS 27.2 toggled one 164pt below it,
      // drifting sideways), or a drag past the end it started at (iOS 27.2).
      const next = crossed.get() ? reachedEnd.get() === 1 : !shown.get();
      shown.set(next);
      const held = (Date.now() - pressedAt.get()) / 1000;
      const { tapUnder } = switchMotion.drop;
      if (reduced.get()) {
        land(next);
      } else if (!moved.get() && held >= tapUnder) {
        // Held, then let go without moving: iOS 27.2's lens slides across at full size as a tap's does, frosting on the
        // way in both schemes, and shrinks to the thumb as it arrives, whitening slowly.
        const { wait, frost } = switchMotion.holdRelease;
        land(next, switchMotion.toneDelay.hold, frost, switchMotion.lens.holdEdges, wait);
      } else if (moved.get()) {
        // Dragged: iOS 27.2's lens deflates where it is, then the small thumb slides across and the track turns as it
        // sets off.
        const setOff = switchMotion.drop.dropAt;
        dropAt.set(setOff);
        dropTone.set(next ? 1 : 0);
        lens.drop(centerOf(next), setOff);
      } else {
        // A tap's lens stays a beat where it is, then slides.
        wait.set(
          withDelay(
            switchMotion.tapSlideDelay,
            withTiming(1, { duration: 0, reduceMotion: ReduceMotion.Never }, (done) => {
              if (done) {
                const { wait, frost } = scheme === 'dark' ? switchMotion.tapReleaseDark : switchMotion.tapRelease;
                land(next, switchMotion.toneDelay.tap, frost, undefined, wait);
              }
            }),
          ),
        );
      }
      scheduleOnRN(commit, next);
    },
  });

  const toggle = (event: AccessibilityActionEvent) => {
    if (disabled || event.nativeEvent.actionName !== 'activate') {
      return;
    }
    slideTo(!value);
    commit(!value);
  };

  const name = accessibilityLabel ?? label;
  const control = (
    <GestureDetector gesture={pan}>
      <View
        testID={label == null ? testID : undefined}
        accessible={label == null}
        accessibilityRole="switch"
        accessibilityLabel={label == null ? name : undefined}
        accessibilityState={{ checked: value, disabled }}
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={toggle}
        hitSlop={switchMetrics.hitSlop}
        needsOffscreenAlphaCompositing={disabled}
        style={[styles.root, disabled && styles.disabled]}>
        <View style={[styles.track, { backgroundColor: color.switchOff }]}>
          <Fill tone={tone} color={onColor} />
        </View>
        <Lens
          lens={lens}
          thumb={thumb}
          glass={glass}
          centerY={track.height / 2}
          color={color.switchThumb}
          continuous={false}
          tune={lensSwitch}
          frostTune={lensSwitchFrost[scheme]}
          hazeRadius={switchMotion.hazeRadius}
          hazeInset={switchMotion.hazeInset}
          hazeFlatten={1}
          frostAlpha={switchMotion.frostAlpha[scheme]}
          solidLead={switchMotion.solidLead}
          hazeMagnify={switchMotion.hazeMagnify}
          hazeMagnifyY={switchMotion.hazeMagnifyY}
          hazeBlurLead={switchMotion.hazeBlurLead}
          landGlass={!solid}
        />
      </View>
    </GestureDetector>
  );

  if (label == null) {
    return (
      <SidewaysTouch style={[styles.hug, style]} pointerEvents={disabled ? 'none' : 'auto'}>
        {control}
      </SidewaysTouch>
    );
  }

  // With a label, the switch is a row: the label leading (wrapping when long), the switch trailing, as a SwiftUI
  // Toggle lays out.
  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="switch"
      accessibilityLabel={name}
      accessibilityState={{ checked: value, disabled }}
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={toggle}
      style={[styles.row, style]}>
      {icon?.md ? (
        <View style={styles.icon}>
          <MaterialSymbol name={icon.md} size={switchMetrics.iconSize} tintColor={color.text} trim />
        </View>
      ) : null}
      <Text
        style={[
          styles.label,
          { color: color.text, fontSize: switchMetrics.labelSize, lineHeight: switchMetrics.labelLine },
          font(switchMetrics.labelSize, '400', fontScale),
        ]}>
        {label}
      </Text>
      <SidewaysTouch pointerEvents={disabled ? 'none' : 'auto'}>{control}</SidewaysTouch>
    </View>
  );
};

/** The track's on colour, faded in over the off colour as the switch turns on. */
const Fill = ({ tone, color }: { tone: SharedValue<number>; color: string }) => {
  const style = useAnimatedStyle(() => ({ opacity: tone.get() }));
  return <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: color }, style]} />;
};

/**
 * `variant="button"`: SwiftUI's `toggleStyle(.button)`, a button that stays highlighted while it's on. iOS 27.2 draws a
 * regular bordered button's capsule filled with the accent at 18% under an accent label when on, and the bare label
 * when off; the label keeps its place either way.
 */
const ToggleButton = ({
  value,
  onValueChange,
  label,
  icon,
  tintColor,
  accessibilityLabel,
  disabled = false,
  testID,
  style,
}: SwitchProps) => {
  const { color, scheme } = useLucentTheme(tintColor);
  const font = useFontResolver();
  const { fontScale } = useWindowDimensions();
  const metrics = switchButton;
  const [body, setBody] = useState({ width: 0, height: 0 });
  const on = useSharedValue(value ? 1 : 0);
  const pressed = useSharedValue(0);
  useEffect(() => {
    on.set(value ? 1 : 0);
  }, [value]);
  const ink = disabled ? color.buttonDisabled : color.tint;
  const look = switchButton.pressed[scheme];
  const fillStyle = useAnimatedStyle(() => ({
    opacity: on.get() * switchButton.fill * (1 - pressed.get() * (1 - look.fill)),
  }));
  const labelStyle = useAnimatedStyle(() => ({ opacity: 1 - pressed.get() * (1 - look.label) }));
  const pressTo = (to: number, duration: number) => {
    'worklet';
    pressed.set(
      duration > 0
        ? withTiming(to, { duration, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.Never })
        : to,
    );
  };
  const touch = useManualGesture({
    enabled: !disabled,
    onTouchesDown: () => {
      'worklet';
      pressTo(1, switchButton.pressIn);
    },
    onTouchesUp: () => {
      'worklet';
      pressTo(0, switchButton.pressOut);
    },
    onTouchesCancel: () => {
      'worklet';
      pressTo(0, switchButton.pressOut);
    },
  });
  const flip = () => {
    tick(!value);
    onValueChange(!value);
  };
  const outline = body.width > 0 ? continuousCapsule(body.width, body.height) : null;
  const md = icon?.md;
  return (
    <SidewaysTouch style={[styles.hug, style]}>
      <GestureDetector gesture={touch}>
        <Pressable
          onPress={flip}
          disabled={disabled}
          android_disableSound
          testID={testID}
          accessibilityRole="switch"
          accessibilityLabel={accessibilityLabel ?? label}
          accessibilityState={{ checked: value, disabled }}
          onLayout={(event) => {
            const { width, height } = event.nativeEvent.layout;
            setBody({ width, height });
          }}
          style={[
            styles.button,
            {
              height: metrics.height,
              paddingStart: md ? metrics.padding : metrics.textPadding,
              paddingEnd: label ? metrics.textPadding : metrics.padding,
            },
          ]}>
          {outline ? (
            <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, fillStyle]}>
              <Svg width={body.width} height={body.height}>
                <Path d={outline} fill={ink} />
              </Svg>
            </Animated.View>
          ) : null}
          <Animated.View style={[styles.buttonContent, labelStyle]}>
            {md ? <MaterialSymbol name={md} size={metrics.icon} tintColor={ink} trim={!!label} /> : null}
            {label ? (
              <Text
                numberOfLines={1}
                style={[
                  styles.buttonLabel,
                  { color: ink, fontSize: metrics.fontSize, lineHeight: metrics.lineHeight },
                  font(metrics.fontSize, '400', fontScale),
                  md ? { marginStart: metrics.iconGap } : null,
                ]}>
                {label}
              </Text>
            ) : null}
          </Animated.View>
        </Pressable>
      </GestureDetector>
    </SidewaysTouch>
  );
};

const styles = StyleSheet.create({
  hug: { flexDirection: 'row' },
  root: { width: track.width, height: track.height },
  // iOS's track is a plain capsule (its ends trace semicircles within 0.04pt).
  track: { flex: 1, borderRadius: track.height / 2, overflow: 'hidden' },
  disabled: { opacity: switchMetrics.disabledOpacity },
  row: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', gap: switchMetrics.labelGap },
  // iOS centres the symbol in its slot (a 22.7pt one, iOS 27.2's airplane drawn 22–40.7pt in), the label 29pt in.
  icon: {
    width: switchMetrics.iconWidth,
    alignItems: 'center',
    marginEnd: switchMetrics.iconSlot - switchMetrics.iconWidth - switchMetrics.labelGap,
  },
  label: { flex: 1, includeFontPadding: false },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  buttonLabel: { includeFontPadding: false },
  buttonContent: { flexDirection: 'row', alignItems: 'center' },
});
