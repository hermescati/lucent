import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import Animated, {
  scrollTo,
  useAnimatedRef,
  useComposedEventHandler,
  type AnimatedRef,
  type SharedValue,
  type useAnimatedScrollHandler,
} from 'react-native-reanimated';
import { scheduleOnUI } from 'react-native-worklets';

import { registerFocusedScroll } from './helpers/reselect';
import { TabScrollMarker, useTabBarInset, useTabBarScroll } from './scroll';
import { HeaderScrollView, type HeaderScrollViewProps } from '../../core/header/HeaderScrollView';
import { useHeaderOffset, useHeaderSnap } from '../../core/header/scroll';

// Back to the top on the UI thread, where the scroll view's animated ref is read. As react-native-screens does on iOS
// (to the top inset, which shrinks to the small bar once the large title collapses): with the large title collapsed,
// to the content's top under the small bar, the title staying collapsed; otherwise to the very top.
const scrollToTop = (ref: AnimatedRef<Animated.ScrollView>, offset: SharedValue<number> | undefined, snap: number) => {
  'worklet';
  if (!offset) {
    scrollTo(ref, 0, 0, true);
    return;
  }
  const at = offset.get();
  const top = snap > 0 && at >= snap ? snap : 0;
  if (Math.abs(at - top) < 0.5) return;
  scrollTo(ref, 0, top, true);
};

export type TabScrollViewProps = Omit<HeaderScrollViewProps, 'bottomInset' | 'onScroll'> & {
  onScroll?: ReturnType<typeof useAnimatedScrollHandler>;
};

/**
 * A tab's scroll view: it minimizes the tab bar as it scrolls, clears the tab bar's reach, and goes back to the top when
 * its tab is tapped again; in a Lucent stack on Android, the header follows it too (`HeaderScrollView`).
 */
export const TabScrollView = ({ onScroll, scrollRef: givenRef, ...props }: TabScrollViewProps) => {
  // A caller's own ref, as a list's that scrolls itself while a row is dragged, or this one's.
  const ownRef = useAnimatedRef<Animated.ScrollView>();
  const scrollRef = givenRef ?? ownRef;
  const tabScroll = useTabBarScroll();
  const handler = useComposedEventHandler([tabScroll ?? null, onScroll ?? null]);

  const offset = useHeaderOffset();
  const snap = useHeaderSnap();
  useFocusEffect(
    useCallback(
      () => registerFocusedScroll(() => scheduleOnUI(scrollToTop, scrollRef, offset, snap)),
      [scrollRef, offset, snap],
    ),
  );

  return (
    <TabScrollMarker>
      <HeaderScrollView {...props} scrollRef={scrollRef} bottomInset={useTabBarInset()} onScroll={handler} />
    </TabScrollMarker>
  );
};
