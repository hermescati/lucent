import type { NativeStackNavigationOptions } from 'expo-router/native-stack';
import { useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { I18nManager, Keyboard, StyleSheet, useWindowDimensions, View, type ColorValue } from 'react-native';
import { GestureDetector, useCompetingGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller';
import Animated, {
  cancelAnimation,
  Easing,
  ReduceMotion,
  useAnimatedProps,
  useAnimatedReaction,
  useAnimatedStyle,
  useEvent,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';

import { displayCornerRadius } from '../../../core/display/corner.android';
import { AnimatedNativeGlassView, NativeGlassView } from '../../../core/glass/NativeGlass';
import { useGlassMaterial } from '../../../core/glass/material';
import { SheetScrollContext } from '../../../core/sheetScroll';
import {
  holdSheetRoute,
  releaseSheetRoute,
  SheetEntryContext,
  useSheetDims,
  useSheetStack,
} from '../../../core/sheets';
import { useLucentTheme } from '../../../theme/LucentProvider';
import { createLucentContext } from '../../../theme/context';
import { useHighTextContrast } from '../../../theme/solid';
import { glassOpacity as level } from '../../../theme/tokens';
import { BarFillContext } from '../header/BarCapsule.android';
import { pageBackground } from '../page.android';
import { sheet, sheetColors, sheetMotion } from '../tokens';

type Options = NativeStackNavigationOptions;

// The presentations iOS shows as a sheet on an iPhone. Lucent draws them itself, over a transparent modal.
const sheetPresentations = new Set(['formSheet', 'pageSheet']);
export const sheetKey = 'lucentSheet';

const rightToLeft = I18nManager.isRTL;

/** A sheet's options as the stack takes them: a transparent modal with no motion of its own, which Lucent draws in. */
export const asSheet = (options: Options): Options => {
  if (!sheetPresentations.has(options.presentation ?? 'card')) return options;
  return {
    ...options,
    [sheetKey]: options.presentation,
    // A sheet's first screen has nothing to go back to in it: it's dismissed.
    headerBackVisible: options.headerBackVisible ?? false,
    presentation: 'transparentModal',
    animation: 'none',
  } as Options;
};

export const isSheet = (options: Options) => Boolean((options as Record<string, unknown>)[sheetKey]);

/** Where the bar's row starts inside a sheet, or null outside one. */
export const SheetBarTopContext = createLucentContext<number | null>('SheetBarTop', null);

export const useSheetBarTop = () => useContext(SheetBarTopContext);

const detentsOf = (options: Options): number[] => {
  if ((options as Record<string, unknown>)[sheetKey] === 'pageSheet') return [1];
  const given = options.sheetAllowedDetents;
  // Fitting the content needs its height, which comes with the motion; until then it opens large.
  if (!Array.isArray(given) || given.length === 0) return [1];
  return [...given].sort((a, b) => a - b);
};

const initialOf = (options: Options, count: number) => {
  const given = options.sheetInitialDetentIndex;
  if (given === 'last') return count - 1;
  return Math.min(Math.max(0, given ?? 0), count - 1);
};

// The largest detent that leaves the page undimmed, as an index; -1 dims at every detent.
const undimmedOf = (options: Options, count: number) => {
  const given = options.sheetLargestUndimmedDetentIndex;
  if (given === 'last') return count - 1;
  if (given === 'none' || given === undefined) return -1;
  return given;
};

/**
 * A sheet's top, in dp from the screen's top, at a detent: iOS 27 measures a detent up from `base` above the floating
 * sheet's bottom edge, on the screen less the status bar and `reserve`; the large one reaches the status bar, here
 * `shadeReach` short of it, clear of the drag Android keeps for the notification shade.
 */
export const detentTop = (fraction: number, height: number, statusBar: number) =>
  fraction >= 1
    ? statusBar + sheet.shadeReach
    : height - sheet.inset - sheet.base - fraction * (height - statusBar - sheet.reserve);

interface SheetFrameProps {
  options: Options;
  // The stack's navigation for this screen, and its route: the sheet slides away before it's popped.
  navigation: SheetNavigation;
  routeKey: string;
  children: ReactNode;
}

interface SheetNavigation {
  goBack: () => void;
  dispatch: (action: never) => void;
}

// iOS 27.2 moves a sheet the same with Reduce Motion on, so Android's Remove animations leaves it moving too.
const motion = { reduceMotion: ReduceMotion.Never } as const;

const sheetSpring = {
  ...motion,
  mass: 1,
  stiffness: sheetMotion.omega * sheetMotion.omega,
  damping: 2 * sheetMotion.omega,
  overshootClamping: true,
} as const;

const presentSpring = {
  ...motion,
  mass: 1,
  stiffness: sheetMotion.presentOmega * sheetMotion.presentOmega,
  damping: 2 * sheetMotion.presentOmega,
  overshootClamping: true,
} as const;

const tapAwayEasing = Easing.bezier(...sheetMotion.tapAway.curve);

const clamp01 = (value: number) => {
  'worklet';
  return Math.min(1, Math.max(0, value));
};

// TalkBack's double tap, on the dimming and the grabber.
const activate = [{ name: 'activate' }];

// Where a gesture let go at `velocity` (dp/s) would come to rest, as UIKit projects a scroll's deceleration.
const project = (velocity: number) => {
  'worklet';
  return ((velocity / 1000) * sheetMotion.deceleration) / (1 - sheetMotion.deceleration);
};

/**
 * A screen presented as a sheet: the page under it dimmed, and the sheet at its detent, its content inside. The dimming
 * and the sheet are lifted glass on a layer of their own, so they draw over the tab bar, as iOS presents a sheet over
 * everything. One value, the sheet's top, moves it all: the sheet, the dimming, the inset it floats at and its corners.
 */
export const SheetFrame = ({ options, navigation, routeKey, children }: SheetFrameProps) => {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { scheme, glassOpacity, color, solid } = useLucentTheme();
  const colors = sheetColors[scheme];
  const highContrast = useHighTextContrast();
  // Toward Tinted, the glass grows more opaque; toward Clear, it stays.
  const tinted = Math.min(1, Math.max(0, (glassOpacity - level.default) / (1 - level.default)));
  const tint = `rgba(${colors.tint.default.map((value, i) => value + (colors.tint.tinted[i] - value) * tinted).join(', ')})`;
  const material = useGlassMaterial('regular');
  // Among the sheets up: a sheet over another opens 10pt lower at its large detent, and sets the one below back.
  const floatAmount = useSharedValue(1);
  const opaque = useSharedValue(0);
  const { entry, depth, above } = useSheetStack(floatAmount, opaque);
  // keyboard-controller's height is negative while the keyboard is up.
  const { height: keyboard } = useReanimatedKeyboardAnimation();

  const detents = detentsOf(options);
  const largeTop = detentTop(1, height, insets.top) + depth * sheet.stacked.drop;
  // Fitting its content, the sheet's one detent is the content's height, up to large; it opens once that's measured
  // (or, where nothing reports it, after a moment, at large).
  const fits = options.sheetAllowedDetents === 'fitToContents';
  const [fitHeight, setFitHeight] = useState<number | null>(null);
  useEffect(() => {
    if (!fits) return;
    const fallback = setTimeout(() => setFitHeight((now) => now ?? 0), sheetMotion.fitWait);
    return () => clearTimeout(fallback);
  }, [fits]);
  const ready = !fits || fitHeight !== null;
  // Floating, the content shows scaled to the inset sheet's width.
  const fitTop = fitHeight
    ? Math.max(largeTop, height - sheet.inset - (fitHeight * (width - 2 * sheet.inset)) / width)
    : largeTop;
  // Each detent's top, the smallest (lowest) first.
  const tops = fits
    ? [fitTop]
    : detents.map((fraction) => (fraction >= 1 ? largeTop : detentTop(fraction, height, insets.top)));
  const highest = tops[tops.length - 1];
  // With the keyboard up, iOS 27.2 takes a sheet with a larger detent to its largest, the keyboard over its bottom
  // (iPhone 18 Pro Max: medium to Expanded on a field's focus); one with nowhere larger to go rides up on it, whole.
  const rides = tops.length === 1 && (fits || detents[0] < 1);
  const lowest = tops[0];
  const hasLarge = fits ? fitTop <= largeTop + 0.5 : detents[detents.length - 1] >= 1;
  // Between the large detent and the one below it, the sheet comes away from the edges; with no large detent it floats.
  const floatFrom = hasLarge ? highest : -1;
  const floatTo = hasLarge ? (tops.length > 1 ? tops[tops.length - 2] : height) : -1;
  const dismissible = options.gestureEnabled !== false;
  const radius =
    options.sheetCornerRadius != null && options.sheetCornerRadius >= 0 ? options.sheetCornerRadius : sheet.radius;
  const displayRadius = useMemo(() => displayCornerRadius(), []);
  const undimmed = undimmedOf(options, detents.length);
  // The page darkens from nothing, off screen or at the largest undimmed detent, to full at the next detent up.
  const dimFrom = undimmed < 0 ? height : tops[undimmed];
  const dimTo = undimmed < 0 ? lowest : (tops[undimmed + 1] ?? -1);
  const dimAlpha = sheet.dim[scheme];
  // The app's page background fills the sheet; without one, it's glass, opaque at the large detent. Either way the
  // sheet counts as opaque past the middle, where iOS turns a list's cards from grey to solid.
  const own = (options as Record<string, unknown>)[pageBackground] as ColorValue | undefined;
  const materialSwitch = hasLarge ? (highest + floatTo) / 2 : -1;

  const initial = initialOf(options, detents.length);
  const [settled, setSettled] = useState(initial);
  const y = useSharedValue(height);
  const last = useSharedValue(0);
  // The detent it rests at, off screen till it's in.
  const rest = useSharedValue(height);
  const closing = useRef(false);
  // Going away on Back, Done or a tap: the slide plays out untouched, as UIKit's dismissal does; caught, the screen's
  // removal would stay held with the sheet still up.
  const leaving = useSharedValue(false);
  // A scroll view inside: how far it has scrolled, whether it can, and whether it's held at its top.
  const expands = options.sheetExpandsWhenScrolledToEdge !== false && tops.length > 1;
  const scrollY = useSharedValue(0);
  const scrollable = useSharedValue(false);
  const pinned = useSharedValue(expands && initial < tops.length - 1);
  const moved = useSharedValue(false);
  const touched = useSharedValue(false);
  // A touch on a scroll view inside, which shares its drag with the sheet itself (ScrollPhysicsView): the sheet's own
  // drag leaves it alone.
  const scrollOwns = useSharedValue(false);
  // Whether that scroll view is mid-drag: the finger is on the sheet until it ends, whatever the sheet's own drag does.
  const scrollDragging = useSharedValue(false);

  // In from below, to its first detent, once it knows where that is; a fitted sheet follows its content's height after.
  // It sets off once it's on screen, below it: started before, its first frames would pass unseen.
  const [laidOut, setLaidOut] = useState(false);
  const target = tops[settled];
  useEffect(() => {
    // A drag that settles sets its own spring, carrying the finger's speed.
    if (!ready || !laidOut || closing.current || Math.abs(rest.get() - target) < 0.5) return;
    // In from off screen on the present's spring; to a new height (a fitted sheet's content changed) on the settle's.
    const presenting = rest.get() >= height;
    rest.set(target);
    y.set(withSpring(target, presenting ? presentSpring : sheetSpring));
  }, [ready, laidOut, target, y, rest]);

  // The detent the keyboard took it from: with the keyboard gone (a tap off the field, Back), iOS 27.2 puts the sheet
  // back there, unless it was moved meanwhile.
  const beforeKeyboard = useSharedValue(-1);
  useAnimatedReaction(
    () => keyboard.get() < -1,
    (up, was) => {
      if (was === null || up === was || rides || leaving.get()) return;
      if (up) {
        if (Math.abs(rest.get() - highest) < 0.5) return;
        beforeKeyboard.set(rest.get());
        rest.set(highest);
        pinned.set(false);
        y.set(withSpring(highest, sheetSpring));
        scheduleOnRN(setSettled, tops.length - 1);
        return;
      }
      const back = beforeKeyboard.get();
      beforeKeyboard.set(-1);
      if (back < 0 || Math.abs(rest.get() - highest) >= 0.5) return;
      let at = 0;
      for (let i = 1; i < tops.length; i++) if (Math.abs(back - tops[i]) < Math.abs(back - tops[at])) at = i;
      rest.set(tops[at]);
      pinned.set(expands && at < tops.length - 1);
      y.set(withSpring(tops[at], sheetSpring));
      scheduleOnRN(setSettled, at);
    },
  );

  // Brought down from there with the keyboard still up, it lets the field go and the keyboard closes, as iOS 27.2's
  // does: a sheet held under the keyboard at a smaller detent would hide what's being typed.
  const letGo = useCallback(() => Keyboard.dismiss(), []);
  useAnimatedReaction(
    () => rest.get() > highest + 0.5 && rest.get() < height,
    (down, was) => {
      if (down && was === false && !rides && keyboard.get() < -1) scheduleOnRN(letGo);
    },
  );

  // Glass to opaque past the middle between the large detent and the next, on a clock of its own, as iOS does.
  useAnimatedReaction(
    () => materialSwitch >= 0 && y.get() < materialSwitch,
    (now, before) => {
      if (now === before) return;
      opaque.set(
        withTiming(now ? 1 : 0, { ...motion, duration: sheetMotion.material, easing: Easing.out(Easing.quad) }),
      );
    },
  );

  const tapped = useRef(false);
  const leave = useCallback(
    (action: unknown) => {
      releaseSheetRoute(routeKey);
      navigation.dispatch(action as never);
    },
    [routeKey, navigation],
  );

  // Back, Done or a tap on the dimming: the stack's router holds the screen's removal while the sheet slides away,
  // then the sheet repeats it.
  useEffect(
    () =>
      holdSheetRoute(routeKey, (action) => {
        if (closing.current) return;
        closing.current = true;
        leaving.set(true);
        const done = (finished?: boolean) => {
          'worklet';
          if (finished) scheduleOnRN(leave, action);
        };
        // A tap on the dimming throws it away; Done or Back lets it go on the spring.
        y.set(
          tapped.current
            ? withTiming(height, { ...motion, duration: sheetMotion.tapAway.duration, easing: tapAwayEasing }, done)
            : withSpring(height, sheetSpring, done),
        );
      }),
    [routeKey, height, y, leave, leaving],
  );
  // Dragged away, it's off screen already: the screen goes at once.
  const gone = useCallback(() => {
    closing.current = true;
    releaseSheetRoute(routeKey);
    navigation.goBack();
  }, [routeKey, navigation]);
  const dismiss = useCallback(() => {
    tapped.current = true;
    navigation.goBack();
  }, [navigation]);

  // The dimming takes a tap, and swallows a drag as iOS's does: the sheet stays and the page under it doesn't scroll.
  // A Pressable wouldn't: gesture handler sees past a view without a gesture of its own, to the page's scroll view.
  const tapAway = useTapGesture({
    onDeactivate: (event) => {
      if (!event.canceled && dismissible) scheduleOnRN(dismiss);
    },
  });
  const holdStill = usePanGesture({});
  const dimGesture = useCompetingGestures(tapAway, holdStill);

  // A tap on the grabber steps the sheet to its next detent, back to its first from its largest, as iOS 27.2's does
  // (medium and large: one tap expands it, the next brings it back).
  const stepDetent = () => {
    'worklet';
    if (leaving.get()) return;
    let at = 0;
    for (let i = 1; i < tops.length; i++) if (Math.abs(rest.get() - tops[i]) < Math.abs(rest.get() - tops[at])) at = i;
    const next = at < tops.length - 1 ? at + 1 : 0;
    rest.set(tops[next]);
    pinned.set(expands && next < tops.length - 1);
    y.set(withSpring(tops[next], sheetSpring));
    scheduleOnRN(setSettled, next);
  };
  // A mouse wheel turned on the content while it's held: up to the next detent, where the content takes the wheel.
  const wheel = () => {
    'worklet';
    if (leaving.get()) return;
    let at = 0;
    for (let i = 1; i < tops.length; i++) if (Math.abs(rest.get() - tops[i]) < Math.abs(rest.get() - tops[at])) at = i;
    if (at >= tops.length - 1) return;
    rest.set(tops[at + 1]);
    pinned.set(expands && at + 1 < tops.length - 1);
    y.set(withSpring(tops[at + 1], sheetSpring));
    scheduleOnRN(setSettled, at + 1);
  };
  const grabberTap = useTapGesture({
    enabled: tops.length > 1,
    onDeactivate: (event) => {
      if (!event.canceled) stepDetent();
    },
  });
  const grabberAction = useCallback(() => scheduleOnUI(stepDetent), [stepDetent]);

  // Where a finger takes the sheet, short of its largest detent and, unless it can't be dismissed, past its smallest.
  const follow = (next: number) => {
    'worklet';
    if (next < highest) return highest;
    if (next > lowest && !dismissible) {
      const over = next - lowest;
      return lowest + (over * height * 0.55) / (height + 0.55 * over);
    }
    return next;
  };

  // Let go after a drag that moved it, at `velocity` (dp/s, down positive): to the detent nearest where that would
  // carry it, or away.
  const settleFrom = (velocity: number) => {
    'worklet';
    const now = y.get();
    const aim = now + project(velocity);
    let target = 0;
    let best = Number.MAX_VALUE;
    for (let i = 0; i < tops.length; i++) {
      const off = Math.abs(aim - tops[i]);
      if (off < best) {
        best = off;
        target = i;
      }
    }
    if (dismissible && Math.abs(aim - height) < best) {
      y.set(
        withSpring(height, { ...sheetSpring, velocity }, (finished) => {
          if (finished) scheduleOnRN(gone);
        }),
      );
      return;
    }
    rest.set(tops[target]);
    pinned.set(expands && target < tops.length - 1);
    y.set(withSpring(tops[target], { ...sheetSpring, velocity }));
    scheduleOnRN(setSettled, target);
  };

  const pan = usePanGesture({
    activeOffsetY: [-sheetMotion.slop, sheetMotion.slop],
    onBegin: () => {
      touched.set(true);
      if (leaving.get()) return;
      cancelAnimation(y);
      last.set(0);
      moved.set(false);
    },
    onUpdate: (event) => {
      if (leaving.get() || scrollOwns.get()) return;
      const dy = event.translationY - last.get();
      last.set(event.translationY);
      const now = y.get();
      // With a scroll view that can scroll, the content takes the drag where it can: up once the sheet is at its
      // detent (or its largest, when it expands), down while it isn't at its top. The sheet takes the rest.
      let sheetMoves = true;
      if (scrollable.get()) {
        sheetMoves =
          dy < 0 ? now > rest.get() + 0.5 || (expands && now > highest + 0.5) : moved.get() || scrollY.get() <= 0.5;
      }
      if (!sheetMoves) return;
      moved.set(true);
      pinned.set(true);
      y.set(follow(now + dy));
    },
    onFinalize: () => {
      if (scrollDragging.get()) return;
      touched.set(false);
      scrollOwns.set(false);
    },
    onDeactivate: (event) => {
      if (leaving.get() || scrollOwns.get()) return;
      if (!moved.get()) {
        pinned.set(expands && rest.get() > highest + 0.5);
        return;
      }
      settleFrom(event.velocityY);
    },
  });

  // The scroll view inside (ScrollPhysicsView) shares its drag with the sheet: it sends the sheet its part of each move,
  // and at the end the release's speed if the sheet took the last move.
  const scrollDrag = useEvent<{
    phase: 'touch' | 'begin' | 'move' | 'end';
    dy?: number;
    moved?: boolean;
    velocity?: number;
  }>(
    (step) => {
      'worklet';
      if (step.phase === 'touch') {
        scrollOwns.set(true);
        return;
      }
      if (step.phase === 'begin') {
        touched.set(true);
        scrollDragging.set(true);
        moved.set(false);
        return;
      }
      if (step.phase === 'move') {
        if (leaving.get()) return;
        if (!moved.get()) {
          cancelAnimation(y);
          moved.set(true);
        }
        pinned.set(true);
        y.set(follow(y.get() + (step.dy ?? 0)));
        return;
      }
      touched.set(false);
      scrollDragging.set(false);
      scrollOwns.set(false);
      if (leaving.get() || !moved.get()) return;
      moved.set(false);
      settleFrom(step.velocity ?? 0);
    },
    ['onSheetDrag'],
  );
  // How far the sheet can rise from its detent, for the scroll view to know when the content takes over: up to the
  // largest, when it expands on scroll.
  const room = expands ? Math.max(tops[settled] - highest, 0) : 0;
  const sheetScroll = useMemo(
    () => ({
      pan,
      scrollY,
      scrollable,
      pinned,
      touched,
      wheel,
      drag: scrollDrag,
      room,
      reportHeight: fits ? setFitHeight : undefined,
    }),
    [pan, scrollY, scrollable, pinned, touched, wheel, scrollDrag, room, fits],
  );

  // How far it floats, 0 flush at the large detent to 1 at the next one down.
  const floating = (top: number) => {
    'worklet';
    return floatFrom < 0 ? 1 : clamp01((top - floatFrom) / (floatTo - floatFrom));
  };
  useAnimatedReaction(
    () => floating(y.get() + (rides ? keyboard.get() : 0)),
    (now) => floatAmount.set(now),
  );
  // The sheet's frame for its top (keyboard lift included) and how far a sheet over it has risen. Values in, as nested
  // worklets don't track the shared values they read.
  const frame = (top: number, lift: number, aboveFloat: number) => {
    'worklet';
    const floats = sheet.inset * floating(top);
    // A sheet over this one, rising to its large detent, sets this one back to a card.
    const inset = Math.max(floats, sheet.stacked.inset * (1 - aboveFloat));
    // Short of the smallest detent, it keeps that height and slides down; above it, it reaches down to its bottom inset.
    const bottom = Math.max(height - floats + lift, top + (height - sheet.inset - lowest));
    return { inset, height: bottom - top, scale: (width - 2 * inset) / width };
  };
  const sheetStyle = useAnimatedStyle(() => {
    const lift = rides ? keyboard.get() : 0;
    const top = y.get() + lift;
    const { inset, height: tall } = frame(top, lift, above ? above.float.get() : 1);
    return { left: inset, right: inset, top, height: tall };
  });
  // iOS lays a sheet's content out at the screen's width and scales it to the sheet's (iPhone 18 Pro Max, iOS 27.2: at
  // medium, rows 50.1 tall for 52, by 424 / 440), so a drag or a sheet set back only rescales it, as one with the sheet.
  // Only its height lays out as the sheet moves, which costs no more than a still sheet.
  const contentStyle = useAnimatedStyle(() => {
    const lift = rides ? keyboard.get() : 0;
    const { height: tall, scale } = frame(y.get() + lift, lift, above ? above.float.get() : 1);
    // Shrunk toward the edge it's placed from: the top left, or the top right in a right-to-left layout, where React
    // Native places it from the right (its `left` swapped) and the screen-wide content overhangs the sheet's left.
    const shrink = 1 - scale;
    return {
      height: tall / scale,
      transform: [
        { translateX: ((rightToLeft ? 1 : -1) * width * shrink) / 2 },
        { translateY: (-(tall / scale) * shrink) / 2 },
        { scale },
      ],
    };
  });
  // The bottom corners keep to the screen's, less the inset, all the way from large down (iOS 27.2, iPhone 18 Pro Max:
  // 68 flush, 61 at medium's 8 in), so pulling away from the edges, the sheet stays rounded as the screen is.
  const cornersStyle = useAnimatedStyle(() => {
    const bottomRadius = Math.max(0, displayRadius - sheet.inset * floating(y.get() + (rides ? keyboard.get() : 0)));
    return { borderBottomLeftRadius: bottomRadius, borderBottomRightRadius: bottomRadius };
  });
  const glassProps = useAnimatedProps(() => ({
    radiusBottom: Math.max(0, displayRadius - sheet.inset * floating(y.get() + (rides ? keyboard.get() : 0))),
  }));
  const dimStyle = useAnimatedStyle(() => ({
    opacity: dimTo < 0 ? 0 : dimAlpha * clamp01((dimFrom - y.get()) / (dimFrom - dimTo)),
  }));
  const fillStyle = useAnimatedStyle(() => ({ opacity: opaque.get() }));
  // Scaled with the content; set back behind another sheet, it hides, as iOS's does.
  const grabberStyle = useAnimatedStyle(() => {
    const lift = rides ? keyboard.get() : 0;
    const aboveFloat = above ? above.float.get() : 1;
    return { opacity: aboveFloat, transform: [{ scale: frame(y.get() + lift, lift, aboveFloat).scale }] };
  });

  // The content's insets come from the detent it rests at: no status bar, and the home indicator only under a large
  // sheet.
  const restInset = tops[settled] === floatFrom ? 0 : sheet.inset;
  const reduceMotion = useReducedMotion();
  // With a footer along the bottom, the content above it has no bottom edge of the screen to keep clear of.
  const footer = (options as { unstable_sheetFooter?: () => ReactNode }).unstable_sheetFooter;
  const sheetInsets = useMemo(
    () => ({ top: 0, left: 0, right: 0, bottom: restInset === 0 && !footer ? insets.bottom : 0 }),
    [restInset, insets.bottom, footer],
  );
  const topCorners = { borderTopLeftRadius: radius, borderTopRightRadius: radius };
  const dimmed = settled > undimmed;
  useSheetDims(entry, dimmed);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {/* Glass drawing nothing of its own, on the sheet's layer: the dimming goes over the tab bar's glass too. */}
      <NativeGlassView lift liftLayer={1} presence={0} style={StyleSheet.absoluteFill} pointerEvents="box-none">
        <Animated.View style={[StyleSheet.absoluteFill, styles.dim, dimStyle]} pointerEvents="none" />
        {dimmed ? (
          <GestureDetector gesture={dimGesture}>
            <View
              accessible
              accessibilityLabel="Dismiss"
              accessibilityRole="button"
              accessibilityActions={activate}
              onAccessibilityAction={dismissible ? dismiss : undefined}
              style={StyleSheet.absoluteFill}
            />
          </GestureDetector>
        ) : null}
      </NativeGlassView>
      <GestureDetector gesture={pan}>
        <AnimatedNativeGlassView
          {...material}
          lift
          liftLayer={1}
          blurRadius={sheet.blurRadius}
          saturation={sheet.saturation[scheme]}
          haze={0}
          // A plain frosted panel: its tint over the blurred page, without the bars' tone curve or the level's lean.
          toneOn={0}
          tonePre={false}
          levelClear={0}
          levelFrostClear={0}
          levelLean={0}
          tint={tint}
          cornerRadius={radius}
          // Floating and dark, a touch anywhere on it presses it, grown evenly and lit under the finger, through a drag
          // of the sheet until the finger lifts; it neither leans nor stretches after the finger (pressPull of nothing).
          // Drawn solid, a press would only shade the whole sheet: it doesn't press.
          interactive={restInset !== 0 && scheme === 'dark' && !solid}
          holdPress
          pressGrow={reduceMotion ? 0 : sheet.press.grow}
          pressGlow={sheet.press.glow}
          pressGlowSpread={sheet.press.glowSpread}
          pressGlowOver
          pressLean={0}
          pressPull={[0, 0]}
          animatedProps={glassProps}
          // Two frames on, past the frames that mounting the screen takes, so its start isn't lost.
          onLayout={
            laidOut ? undefined : () => requestAnimationFrame(() => requestAnimationFrame(() => setLaidOut(true)))
          }
          style={[styles.sheet, topCorners, sheetStyle, cornersStyle]}>
          <Animated.View style={[styles.clip, topCorners, cornersStyle, own ? { backgroundColor: own } : null]}>
            {own === undefined ? (
              <Animated.View
                pointerEvents="none"
                style={[StyleSheet.absoluteFill, { backgroundColor: colors.opaque }, fillStyle]}
              />
            ) : null}
            <Animated.View style={[styles.content, { width }, contentStyle]}>
              <SafeAreaInsetsContext value={sheetInsets}>
                <SheetEntryContext value={entry}>
                  <SheetBarTopContext value={sheet.barTop}>
                    {/* Drawn solid, the bar's buttons on a sheet take One UI's raised fill, the sheet's own being the bars'. */}
                    <BarFillContext value={color.barFallbackPill}>
                      <SheetScrollContext value={sheetScroll}>
                        {footer ? (
                          // A footer takes its height off the content's bottom, as iOS's does: the content stops
                          // above it and the sheet's own material shows behind it (iPhone 18 Pro Max, medium and large).
                          <>
                            <View style={styles.body}>{children}</View>
                            {footer()}
                          </>
                        ) : (
                          children
                        )}
                      </SheetScrollContext>
                    </BarFillContext>
                  </SheetBarTopContext>
                </SheetEntryContext>
              </SafeAreaInsetsContext>
            </Animated.View>
          </Animated.View>
          {options.sheetGrabberVisible ? (
            // Glass drawing nothing of its own, after the content: the grabber draws over the bar's scroll edge, which
            // is glass too and would otherwise cover it once the content scrolls under the bar.
            <NativeGlassView lift liftLayer={1} presence={0} style={styles.grabberLayer} pointerEvents="box-none">
              <GestureDetector gesture={grabberTap}>
                {/* iOS's grabber is a button reading the detent: "Half screen", or "Expanded" at the largest. */}
                <Animated.View
                  accessible
                  accessibilityLabel="Sheet Grabber"
                  accessibilityRole="button"
                  accessibilityValue={{ text: settled === tops.length - 1 ? 'Expanded' : 'Half screen' }}
                  accessibilityActions={tops.length > 1 ? activate : undefined}
                  onAccessibilityAction={grabberAction}
                  style={[styles.grabberTarget, grabberStyle]}>
                  <View
                    style={[
                      styles.grabber,
                      { backgroundColor: highContrast ? colors.grabberContrast : colors.grabber },
                    ]}
                  />
                </Animated.View>
              </GestureDetector>
            </NativeGlassView>
          ) : null}
        </AnimatedNativeGlassView>
      </GestureDetector>
    </View>
  );
};

const styles = StyleSheet.create({
  sheet: { position: 'absolute' },
  clip: { flex: 1, overflow: 'hidden' },
  body: { flex: 1, overflow: 'hidden' },
  content: { position: 'absolute', top: 0, left: 0 },
  dim: { backgroundColor: '#000000' },
  // The grabber's touch target, 100 by 24 around it as iOS's (iPhone 18 Pro Max accessibility frame, scaled with the content).
  grabberLayer: { position: 'absolute', top: 0, left: 0, right: 0, height: sheet.grabber.target.height },
  grabberTarget: {
    position: 'absolute',
    transformOrigin: 'center top',
    top: 0,
    alignSelf: 'center',
    width: sheet.grabber.target.width,
    height: sheet.grabber.target.height,
    alignItems: 'center',
  },
  grabber: {
    marginTop: sheet.grabber.top,
    width: sheet.grabber.width,
    height: sheet.grabber.height,
    borderRadius: sheet.grabber.height / 2,
  },
});
