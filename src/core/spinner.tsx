import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { useLucentTheme } from '../theme/LucentProvider';
import { useHighTextContrast } from '../theme/solid';

/** iOS 27.2's activity indicator, measured on the iPhone 18 Pro Max simulator, in points. */
export const spinner = {
  size: 20,
  spokes: 8,
  // From the middle: where each spoke starts and ends, and how thick it is, at 20pt. The small (14) and large (35)
  // spinners have spokes of their own; other sizes scale the 20pt one.
  inner: 3.67,
  outer: 10.33,
  width: 2.67,
  sizes: {
    14: { inner: 3.33, outer: 7, width: 2 },
    35: { inner: 5, outer: 17.67, width: 5 },
  } as Record<number, { inner: number; outer: number; width: number } | undefined>,
  // The spoke at the head of the turn, the three behind it fading off, and the rest, over the spinner's colour (the
  // secondary label grey, or a tint): fitted over the page in each scheme.
  shade: { light: [0.83, 0.7, 0.56, 0.42], dark: [0.79, 0.64, 0.5, 0.36] },
  rest: { light: 0.27, dark: 0.28 },
  // The grey under Increase Contrast (Android's high-contrast text): iOS draws the spinner and its labels stronger.
  contrast: { light: 'rgba(60, 60, 67, 0.8)', dark: 'rgba(235, 235, 245, 0.7)' },
  // One turn, taken in a step per spoke: a step every 0.1s.
  period: 800,
  // Drawn a spoke at a time (pull to refresh), each spoke comes in this light and darkens as more come after it.
  drawnFrom: 0.25,
  drawnTo: 0.7,
} as const;

const turn = 360 / spinner.spokes;

// The spokes, clockwise from the top; the head is the last, so the fade trails behind it as the spinner turns.
const shadesOf = (scheme: 'light' | 'dark') =>
  Array.from({ length: spinner.spokes }, (_, index) => {
    const behind = spinner.spokes - 1 - index;
    return spinner.shade[scheme][behind] ?? spinner.rest[scheme];
  });
const shades = { light: shadesOf('light'), dark: shadesOf('dark') };

const Spoke = ({
  index,
  shade,
  color,
  scale,
  size,
  drawn,
  spinning,
}: {
  index: number;
  shade: number;
  color: string;
  scale: number;
  size: number;
  drawn?: SharedValue<number>;
  spinning: boolean;
}) => {
  const look = useAnimatedStyle(() => {
    if (spinning || !drawn) return { opacity: shade };
    // Drawn a spoke at a time: this one comes in as the count reaches it, and darkens as later ones come.
    const age = drawn.get() - index;
    const shown = Math.min(Math.max(age, 0), 1);
    const dark = Math.min(Math.max(age / spinner.spokes, 0), 1);
    return { opacity: shown * (spinner.drawnFrom + (spinner.drawnTo - spinner.drawnFrom) * dark) };
  });
  const own = spinner.sizes[size];
  const inner = own?.inner ?? spinner.inner * scale;
  const outer = own?.outer ?? spinner.outer * scale;
  const width = own?.width ?? spinner.width * scale;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ rotate: `${index * turn}deg` }] }]}>
      <Animated.View
        style={[
          styles.spoke,
          {
            left: size / 2 - width / 2,
            top: size / 2 - outer,
            width,
            height: outer - inner,
            borderRadius: width / 2,
            backgroundColor: color,
          },
          look,
        ]}
      />
    </Animated.View>
  );
};

/**
 * iOS's activity indicator: grey spokes that turn a spoke at a time. Shared by `ProgressView` and pull to refresh, which
 * draws it larger and, with `drawn` and not yet `spinning`, a spoke at a time as the content comes down.
 */
export const Spinner = ({
  color,
  size = spinner.size,
  drawn,
  spinning = true,
}: {
  color?: string;
  size?: number;
  drawn?: SharedValue<number>;
  spinning?: boolean;
}) => {
  const { color: theme, scheme } = useLucentTheme();
  // Under Increase Contrast iOS draws the grey stronger.
  const grey = useHighTextContrast() ? spinner.contrast[scheme] : theme.progressSecondary;
  const step = useSharedValue(0);
  useEffect(() => {
    if (!spinning) return;
    step.set(0);
    // It keeps turning with Reduce Motion on, as iOS's activity indicator does: a still spinner reads as stuck.
    step.set(
      withRepeat(
        withTiming(spinner.spokes, {
          duration: spinner.period,
          easing: Easing.linear,
          reduceMotion: ReduceMotion.Never,
        }),
        -1,
        false,
        undefined,
        ReduceMotion.Never,
      ),
    );
    return () => cancelAnimation(step);
  }, [step, spinning]);
  const rotation = useAnimatedStyle(() => ({
    transform: [{ rotate: `${Math.floor(step.get()) * turn}deg` }],
  }));
  const scale = size / spinner.size;
  return (
    <Animated.View style={[{ width: size, height: size }, rotation]}>
      {shades[scheme].map((shade, index) => (
        <Spoke
          key={index}
          index={index}
          shade={shade}
          color={color ?? grey}
          scale={scale}
          size={size}
          drawn={drawn}
          spinning={spinning}
        />
      ))}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  spoke: { position: 'absolute' },
});
