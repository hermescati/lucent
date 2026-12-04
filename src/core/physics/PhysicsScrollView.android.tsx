import { requireNativeView } from 'expo';
import { useContext, type ComponentProps } from 'react';
import { ScrollView as NativeScrollView, StyleSheet, type ViewProps } from 'react-native';

import { SheetScrollContext } from '../sheetScroll';

interface PhysicsProps extends ViewProps {
  decelerationRate?: number;
  bounces?: boolean;
  alwaysBounce?: boolean;
  scrollEnabled?: boolean;
  refreshLead?: number;
  refreshRest?: number;
  refreshing?: boolean;
}

/** A Lucent list's pull to refresh (ScrollPhysicsView): its 1:1 lead, its rest while running, and whether it runs. */
export interface RefreshPhysics {
  refreshLead?: number;
  refreshRest?: number;
  refreshing?: boolean;
}

// iOS's scroll physics on React Native's own scroll view, which it holds (ScrollPhysicsView).
const ScrollPhysics = requireNativeView<PhysicsProps>('Lucent', 'LucentScrollPhysicsView');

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
  decelerationRate,
  horizontal,
  scrollEnabled,
  refreshLead,
  refreshRest,
  refreshing,
  ...props
}: ComponentProps<typeof NativeScrollView> & RefreshPhysics) => {
  const rate = typeof decelerationRate === 'number' ? decelerationRate : rates[decelerationRate ?? 'normal'];
  // In a sheet, React Native's own scrolling, as before: the sheet's drag decides, frame by frame on the UI thread,
  // whether the sheet or the content takes the finger, and holds the content at its top by scrolling it back, which
  // this view's drag would undo. Sharing one drag between the two is in docs/later.md (Scrolling).
  if (useContext(SheetScrollContext)) {
    return (
      <NativeScrollView
        ref={ref}
        {...props}
        style={style}
        horizontal={horizontal}
        bounces={bounces}
        alwaysBounceVertical={alwaysBounceVertical}
        decelerationRate={decelerationRate}
        scrollEnabled={scrollEnabled}
      />
    );
  }
  return (
    <ScrollPhysics
      style={[styles.base, style]}
      decelerationRate={rate}
      bounces={bounces ?? true}
      // React Native turns it on for a vertical scroll view, so content that fits still bounces.
      alwaysBounce={alwaysBounceVertical ?? !horizontal}
      scrollEnabled={scrollEnabled ?? true}
      refreshLead={refreshLead}
      refreshRest={refreshRest}
      refreshing={refreshing}>
      {/* Its own drag and fling off: this view moves it. */}
      <NativeScrollView ref={ref} {...props} horizontal={horizontal} scrollEnabled={false} style={styles.fill} />
    </ScrollPhysics>
  );
};

const styles = StyleSheet.create({
  // React Native's ScrollView's own base style.
  base: { flexGrow: 1, flexShrink: 1 },
  fill: { flex: 1 },
});
