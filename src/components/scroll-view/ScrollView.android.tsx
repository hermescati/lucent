import { createElement, useContext, useImperativeHandle, type ComponentProps } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent, ScrollView as NativeScrollView } from 'react-native';
import Animated, { useAnimatedRef, useAnimatedScrollHandler, useComposedEventHandler } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { ListScrollViewContext, PlainScrollView } from '../../core/scroll';

type Props = ComponentProps<typeof NativeScrollView>;
type ScrollCallback = (event: NativeSyntheticEvent<NativeScrollEvent>) => void;

// A Reanimated scroll handler, rather than a function to call on the JS thread.
const isWorkletHandler = (handler: unknown) =>
  typeof handler === 'object' && handler !== null && 'workletEventHandler' in handler;

// Calls a JS callback from the UI thread, with the event in React Native's shape.
const call = (callback: ScrollCallback | undefined, event: NativeScrollEvent) => {
  'worklet';
  if (callback) scheduleOnRN(callback, { nativeEvent: event } as never);
};

/**
 * React Native's ScrollView, with iOS's physics on Android. In Lucent's `Stack` or `NativeTabs` it is the screen's own
 * scroll view, as a UIScrollView is to UIKit's bars: the navigation bar follows it, collapsing its large title, the tab
 * bar minimizes, and with `contentInsetAdjustmentBehavior` other than `never` the content clears the bars.
 */
export const ScrollView = ({
  ref,
  onScroll,
  onScrollBeginDrag,
  onScrollEndDrag,
  onMomentumScrollBegin,
  onMomentumScrollEnd,
  contentInsetAdjustmentBehavior,
  ...props
}: Props) => {
  const Scroll = useContext(ListScrollViewContext);
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const plain = Scroll === PlainScrollView;
  useImperativeHandle(ref, () => scrollRef.current as never, [scrollRef]);
  // The navigators' scroll views take Reanimated handlers, which stand in for every scroll event on the view: the JS
  // callbacks are called from one.
  const jsOnScroll = isWorkletHandler(onScroll) ? undefined : (onScroll as ScrollCallback | undefined);
  const jsHandler = useAnimatedScrollHandler({
    onScroll: (event) => call(jsOnScroll, event),
    onBeginDrag: (event) => call(onScrollBeginDrag, event),
    onEndDrag: (event) => call(onScrollEndDrag, event),
    onMomentumBegin: (event) => call(onMomentumScrollBegin, event),
    onMomentumEnd: (event) => call(onMomentumScrollEnd, event),
  });
  const handler = useComposedEventHandler([
    isWorkletHandler(onScroll) ? (onScroll as unknown as typeof jsHandler) : null,
    jsHandler,
  ]);
  // The screen's scroll view, from context: the same component each render, so drawn with `createElement` rather than
  // as a tag the compiler would take for one made during render. The animated ref is handed on, not read here.
  // eslint-disable-next-line react-hooks/refs
  return createElement(Scroll, {
    ...props,
    ...(plain
      ? {
          ref: scrollRef,
          contentInsetAdjustmentBehavior,
          onScroll,
          onScrollBeginDrag,
          onScrollEndDrag,
          onMomentumScrollBegin,
          onMomentumScrollEnd,
        }
      : {
          scrollRef,
          onScroll: handler as Props['onScroll'],
          clearsBars: contentInsetAdjustmentBehavior !== undefined && contentInsetAdjustmentBehavior !== 'never',
        }),
  });
};
