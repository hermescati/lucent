import { requireNativeView } from 'expo';
import { useCallback, useContext, useEffect, type ComponentProps, type Ref } from 'react';
import { ScrollView as NativeScrollView, StyleSheet, type ScrollViewInstance, type ViewProps } from 'react-native';
import { GestureDetector, useNativeGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedRef } from 'react-native-reanimated';

import { useLucentTheme } from '../../theme/LucentProvider';
import { ScrollGestureOwnedContext, SheetScrollContext } from '../sheetScroll';
import { SidewaysScrollContext } from '../sidewaysScroll';

interface PhysicsProps extends ViewProps {
  decelerationRate?: number;
  bounces?: boolean;
  alwaysBounce?: boolean;
  scrollEnabled?: boolean;
  pagingEnabled?: boolean;
  snapToInterval?: number;
  snapToOffsets?: readonly number[];
  disableIntervalMomentum?: boolean;
  snapToAlignment?: 'start' | 'center' | 'end';
  snapToStart?: boolean;
  snapToEnd?: boolean;
  contentInsetTop?: number;
  contentInsetBottom?: number;
  contentInsetLeft?: number;
  contentInsetRight?: number;
  refreshLead?: number;
  refreshRest?: number;
  refreshing?: boolean;
  showsIndicator?: boolean;
  indicatorColor?: string;
  indicatorInsetTop?: number;
  indicatorInsetBottom?: number;
  indicatorInsetLeft?: number;
  indicatorInsetRight?: number;
  sheetCoupled?: boolean;
  sheetRoom?: number;
  onSheetDrag?: unknown;
}

/** A Lucent list's pull to refresh (ScrollPhysicsView): its 1:1 lead, its rest while running, and whether it runs. */
export interface RefreshPhysics {
  refreshLead?: number;
  refreshRest?: number;
  refreshing?: boolean;
  /** The bars over the scroll view, which the scroll indicator's track keeps clear of (HeaderScrollView). */
  indicatorBarInsets?: { top: number; bottom: number };
}

// UIScrollView's indicator styles (measured on iOS 27.2): `default` is black at 35% in light mode, white at 50% in dark.
const indicatorColors = {
  default: { light: 'rgba(0, 0, 0, 0.35)', dark: 'rgba(255, 255, 255, 0.5)' },
  black: { light: 'rgba(0, 0, 0, 0.5)', dark: 'rgba(0, 0, 0, 0.5)' },
  white: { light: 'rgba(255, 255, 255, 0.5)', dark: 'rgba(255, 255, 255, 0.5)' },
} as const;

// iOS's scroll physics on React Native's own scroll view, which it holds (ScrollPhysicsView).
const ScrollPhysics = requireNativeView<PhysicsProps>('Lucent', 'LucentScrollPhysicsView');
// In a sheet it hands the sheet's share of a drag to a worklet.
const AnimatedScrollPhysics = Animated.createAnimatedComponent(ScrollPhysics);

// UIScrollView.DecelerationRate's normal and fast.
const rates = { normal: 0.998, fast: 0.99 } as const;

/**
 * React Native's ScrollView with iOS's physics on Android: 1:1 drag, UIKit's deceleration, the rubber band past either
 * edge and its spring back. The iOS-only props that set them (`bounces`, `alwaysBounceVertical`, `decelerationRate`)
 * work here too. Its ref is React Native's scroll view, which sends the scroll events, so Reanimated's scroll handlers
 * and `scrollTo` reach it through an animated version of this.
 */
export const PhysicsScrollView = ({
  ref,
  style,
  bounces,
  alwaysBounceVertical,
  alwaysBounceHorizontal,
  decelerationRate,
  horizontal,
  scrollEnabled,
  pagingEnabled,
  snapToInterval,
  snapToOffsets,
  disableIntervalMomentum,
  snapToAlignment,
  snapToStart,
  snapToEnd,
  contentInset,
  keyboardDismissMode,
  refreshLead,
  refreshRest,
  refreshing,
  indicatorBarInsets,
  showsVerticalScrollIndicator,
  showsHorizontalScrollIndicator,
  indicatorStyle,
  scrollIndicatorInsets,
  ...props
}: ComponentProps<typeof NativeScrollView> & RefreshPhysics) => {
  const { scheme } = useLucentTheme();
  // Horizontal, it tells the stack's swipe back where it is, which leaves its sideways drags to it.
  const sideways = useAnimatedRef<ScrollViewInstance>();
  const register = useContext(SidewaysScrollContext);
  const sidewaysOn = horizontal === true && scrollEnabled !== false;
  useEffect(() => (register && sidewaysOn ? register(sideways as never) : undefined), [register, sidewaysOn, sideways]);
  const setRef = useCallback(
    (node: ScrollViewInstance | null) => {
      sideways(node);
      if (typeof ref === 'function') ref(node);
      else if (ref) (ref as { current: ScrollViewInstance | null }).current = node;
    },
    [sideways, ref],
  );
  const rate = typeof decelerationRate === 'number' ? decelerationRate : rates[decelerationRate ?? 'normal'];
  // In a sheet, one drag shared with the sheet: this view decides each move, as UIKit's sheet does, and tells the sheet
  // when a finger lands here so the sheet's own drag leaves that touch alone. Its native gesture runs alongside the
  // sheet's (gesture handler would otherwise cancel this view's touch as the sheet's drag activates), unless the owner
  // (a `List`) already wraps it in one.
  const sheetScroll = useContext(SheetScrollContext);
  const owned = useContext(ScrollGestureOwnedContext);
  const native = useNativeGesture(sheetScroll ? { simultaneousWith: sheetScroll.pan } : {});
  const Physics = sheetScroll ? AnimatedScrollPhysics : ScrollPhysics;
  const view = (
    <Physics
      style={[styles.base, style]}
      sheetCoupled={sheetScroll != null && !horizontal}
      sheetRoom={sheetScroll?.room ?? 0}
      onSheetDrag={sheetScroll && !horizontal ? sheetScroll.drag : undefined}
      decelerationRate={rate}
      bounces={bounces ?? true}
      // React Native turns it on along the scroll view's axis, so content that fits still bounces.
      alwaysBounce={(horizontal ? alwaysBounceHorizontal : alwaysBounceVertical) ?? true}
      scrollEnabled={scrollEnabled ?? true}
      // A page per swipe, or the flick's landing moved to a snap point (React Native's props, as UIKit settles them).
      pagingEnabled={pagingEnabled ?? false}
      snapToInterval={snapToInterval ?? 0}
      snapToOffsets={snapToOffsets ?? []}
      disableIntervalMomentum={disableIntervalMomentum ?? false}
      snapToAlignment={snapToAlignment ?? 'start'}
      snapToStart={snapToStart ?? true}
      snapToEnd={snapToEnd ?? true}
      // Room around the content, reached at either end, with iOS's negative offsets before it.
      contentInsetTop={contentInset?.top ?? 0}
      contentInsetBottom={contentInset?.bottom ?? 0}
      contentInsetLeft={contentInset?.left ?? 0}
      contentInsetRight={contentInset?.right ?? 0}
      refreshLead={refreshLead}
      refreshRest={refreshRest}
      refreshing={refreshing}
      showsIndicator={(horizontal ? showsHorizontalScrollIndicator : showsVerticalScrollIndicator) ?? true}
      indicatorColor={indicatorColors[indicatorStyle ?? 'default'][scheme]}
      indicatorInsetTop={(indicatorBarInsets?.top ?? 0) + (scrollIndicatorInsets?.top ?? 0)}
      indicatorInsetBottom={(indicatorBarInsets?.bottom ?? 0) + (scrollIndicatorInsets?.bottom ?? 0)}
      indicatorInsetLeft={scrollIndicatorInsets?.left ?? 0}
      indicatorInsetRight={scrollIndicatorInsets?.right ?? 0}>
      {/* Its own drag, fling and scroll bar off: this view moves it and draws iOS's indicator. */}
      <NativeScrollView
        ref={setRef as Ref<ScrollViewInstance>}
        {...props}
        // React Native closes the keyboard at a drag's start for on-drag only; interactive does the same here until
        // the keyboard can follow the finger (docs/later.md, Scrolling).
        keyboardDismissMode={keyboardDismissMode === 'interactive' ? 'on-drag' : keyboardDismissMode}
        horizontal={horizontal}
        scrollEnabled={false}
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        style={styles.fill}
      />
    </Physics>
  );
  return sheetScroll && !owned ? <GestureDetector gesture={native}>{view}</GestureDetector> : view;
};

const styles = StyleSheet.create({
  // React Native's ScrollView's own base style.
  base: { flexGrow: 1, flexShrink: 1 },
  fill: { flex: 1 },
});
