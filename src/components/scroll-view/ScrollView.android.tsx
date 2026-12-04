import { requireNativeView } from 'expo';
import type { ComponentProps } from 'react';
import { ScrollView as NativeScrollView, StyleSheet, type ViewProps } from 'react-native';

interface PhysicsProps extends ViewProps {
  decelerationRate?: number;
  bounces?: boolean;
  alwaysBounce?: boolean;
}

// iOS's scroll physics on React Native's own scroll view, which it holds (ScrollPhysicsView).
const ScrollPhysics = requireNativeView<PhysicsProps>('Lucent', 'LucentScrollPhysicsView');

// UIScrollView.DecelerationRate's normal and fast.
const rates = { normal: 0.998, fast: 0.99 } as const;

/**
 * React Native's ScrollView with iOS's physics on Android: 1:1 drag, UIKit's deceleration, the rubber band past either
 * edge and its spring back. The iOS-only props that set them (`bounces`, `alwaysBounceVertical`, `decelerationRate`)
 * work here too.
 */
export const ScrollView = ({
  ref,
  style,
  bounces,
  alwaysBounceVertical,
  decelerationRate,
  horizontal,
  ...props
}: ComponentProps<typeof NativeScrollView>) => {
  const rate = typeof decelerationRate === 'number' ? decelerationRate : rates[decelerationRate ?? 'normal'];
  return (
    <ScrollPhysics
      style={[styles.base, style]}
      decelerationRate={rate}
      bounces={bounces ?? true}
      // React Native turns it on for a vertical scroll view, so content that fits still bounces.
      alwaysBounce={alwaysBounceVertical ?? !horizontal}>
      <NativeScrollView ref={ref} {...props} horizontal={horizontal} style={styles.fill} />
    </ScrollPhysics>
  );
};

const styles = StyleSheet.create({
  // React Native's ScrollView's own base style.
  base: { flexGrow: 1, flexShrink: 1 },
  fill: { flex: 1 },
});
