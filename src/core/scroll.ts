import type { ComponentType } from 'react';
import type { ScrollViewProps } from 'react-native';
import type Animated from 'react-native-reanimated';
import type { AnimatedRef } from 'react-native-reanimated';

import { AnimatedScrollView } from './physics/AnimatedScrollView';
import { createLucentContext } from '../theme/context';

/**
 * The scroll view a Lucent list scrolls in on Android. Plain by default (with iOS's physics); inside Lucent's `Stack` or `NativeTabs` the
 * navigation entry puts its own here, which collapses the large title, minimizes the tab bar and clears the bars, so a
 * list on a screen behaves as a SwiftUI list does under UIKit's bars. The root entry, which a list is in, never
 * imports the navigation entry's peers.
 */
/** A list's scroll view props, with the animated ref a navigation entry's own scroll view takes for it. */
export type ListScrollViewProps = ScrollViewProps & {
  scrollRef?: AnimatedRef<Animated.ScrollView>;
  /**
   * Whether the content clears the bars over it (the navigation bar, a bottom toolbar, the tab bar), as UIKit's
   * `contentInsetAdjustmentBehavior` other than `never` does. On for Lucent's own lists.
   */
  clearsBars?: boolean;
};

/**
 * The scroll view a list has outside Lucent's navigation: Reanimated's, so its scroll handlers run, with iOS's physics on
 * Android. It takes its animated ref as `ref`; the navigators' own take it as `scrollRef`.
 */
export const PlainScrollView = AnimatedScrollView as unknown as ComponentType<ListScrollViewProps>;

export const ListScrollViewContext = createLucentContext<ComponentType<ListScrollViewProps>>(
  'ListScrollView',
  PlainScrollView,
);
