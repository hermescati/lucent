import Animated from 'react-native-reanimated';

import { PhysicsScrollView } from './PhysicsScrollView';

/**
 * Reanimated's scroll view with iOS's physics: animated styles, scroll handlers and `scrollTo` go to React Native's
 * scroll view inside, through the ref it passes on.
 */
export const AnimatedScrollView = Animated.createAnimatedComponent(
  PhysicsScrollView,
) as unknown as typeof Animated.ScrollView;
