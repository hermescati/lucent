import { useContext, useEffect, useState } from 'react';
import { Platform, StyleSheet, type ScrollViewProps } from 'react-native';
import Animated, {
  scrollTo,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useComposedEventHandler,
  type AnimatedRef,
} from 'react-native-reanimated';

import {
  useHeaderInset,
  useHeaderScroll,
  useHeaderSnap,
  useHeaderStart,
  useSearchLift,
  useToolbarInset,
} from './scroll';
import { AnimatedScrollView } from '../physics/AnimatedScrollView';
import { SheetScrollContext } from '../sheetScroll';

export type HeaderScrollViewProps = Omit<ScrollViewProps, 'onScroll'> & {
  onScroll?: ReturnType<typeof useAnimatedScrollHandler>;
  /** Its animated ref, for a caller that scrolls it itself. */
  scrollRef?: AnimatedRef<Animated.ScrollView>;
  /** Another bar's reach over its bottom, as a tab bar's; it clears whichever of that and a bottom toolbar is taller. */
  bottomInset?: number;
  /** Whether the content clears the bars over it, as UIKit's `contentInsetAdjustmentBehavior` other than `never`. */
  clearsBars?: boolean;
};

const scrollEventThrottle = 16;

/**
 * A scroll view that a Lucent header follows on Android: it tells the header how far it has scrolled, sits under the
 * bar, collapses the large title and snaps it to an end, clears a bottom toolbar, and rises with a search focused in the
 * bar. On iOS, UIKit's bars do all of that themselves, and this is a plain scroll view.
 */
export const HeaderScrollView = ({
  onScroll,
  onLayout,
  onContentSizeChange,
  contentContainerStyle,
  scrollRef: givenRef,
  bottomInset = 0,
  clearsBars = true,
  ...props
}: HeaderScrollViewProps) => {
  const ownRef = useAnimatedRef<Animated.ScrollView>();
  const scrollRef = givenRef ?? ownRef;
  const toolbarInset = useToolbarInset();
  const inset = clearsBars ? Math.max(bottomInset, toolbarInset) : 0;
  const headerScroll = useHeaderScroll(scrollRef);
  const barInset = useHeaderInset();
  const headerInset = clearsBars ? barInset : 0;
  // Past a search field that iOS starts hidden under the title.
  const start = useHeaderStart();
  // Focused, a search in the navigation bar rises into the bar's row and the content follows it up.
  const lift = useSearchLift();
  const liftStyle = useAnimatedStyle(() => ({ marginTop: lift ? -lift.get() : 0 }));
  // In a sheet, it tells the sheet how far it has scrolled, and holds at its top while the sheet moves.
  const sheetScroll = useContext(SheetScrollContext);
  const sheetHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      if (!sheetScroll) return;
      // A mouse wheel turned on the held content expands the sheet and leaves the content at its top; a finger's drag is
      // shared with the sheet by the scroll view itself, which scrolls the content only once the sheet has risen.
      if (sheetScroll.pinned.get() && !sheetScroll.touched.get() && event.contentOffset.y > 0) {
        sheetScroll.wheel();
        scrollTo(scrollRef, 0, 0, false);
        sheetScroll.scrollY.set(0);
        return;
      }
      sheetScroll.scrollY.set(event.contentOffset.y);
    },
  });
  const handler = useComposedEventHandler([headerScroll ?? null, onScroll ?? null, sheetScroll ? sheetHandler : null]);
  // Content that scrolls, but not far enough to collapse the large title, gets the room at its end that it lacks, as
  // iOS gives it: the title collapses all the way rather than stopping partway.
  const snap = useHeaderSnap();
  const [viewport, setViewport] = useState(0);
  const [size, setSize] = useState({ height: 0, room: 0 });
  const natural = size.height - size.room;
  useEffect(() => {
    sheetScroll?.scrollable.set(viewport > 0 && natural > viewport + 1);
    if (natural > 0) sheetScroll?.reportHeight?.(natural);
  }, [sheetScroll, viewport, natural]);
  const room = snap > 0 && viewport > 0 && natural > viewport ? Math.max(viewport + snap - natural, 0) : 0;

  const content = StyleSheet.flatten(contentContainerStyle) ?? {};
  const basePadding = content.paddingBottom ?? content.paddingVertical ?? content.padding ?? 0;
  const baseTop = content.paddingTop ?? content.paddingVertical ?? content.padding ?? 0;
  // A horizontal scroll view's content clears the navigation bar but runs under the bars below, as UIKit adjusts only its
  // top; its scroll indicator still clears them (measured on iOS 27.2).
  const contentBottom = props.horizontal ? 0 : inset;
  const padded = [
    contentContainerStyle,
    (contentBottom > 0 || room > 0) && typeof basePadding === 'number'
      ? { paddingBottom: basePadding + contentBottom + room }
      : null,
    headerInset > 0 && typeof baseTop === 'number' ? { paddingTop: baseTop + headerInset } : null,
  ];

  return (
    <AnimatedScrollView
      ref={scrollRef}
      contentInsetAdjustmentBehavior="automatic"
      scrollEventThrottle={scrollEventThrottle}
      contentOffset={start > 0 ? { x: 0, y: start } : undefined}
      // Android's scroll indicator (PhysicsScrollView) runs between the bars, as iOS insets its own.
      {...(Platform.OS === 'android' ? { indicatorBarInsets: { top: headerInset, bottom: inset } } : null)}
      {...props}
      style={[props.style, liftStyle]}
      onScroll={handler}
      onLayout={(event) => {
        setViewport(event.nativeEvent.layout.height);
        onLayout?.(event);
      }}
      onContentSizeChange={(width, height) => {
        // Measured with the room given, which it takes back off to tell what the content needs.
        setSize((current) => (current.height === height && current.room === room ? current : { height, room }));
        onContentSizeChange?.(width, height);
      }}
      contentContainerStyle={padded}
    />
  );
};
