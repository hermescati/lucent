import { useContext, useEffect, useState, type ReactNode } from 'react';
import { I18nManager, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import {
  bar,
  currentLabel,
  label as labelText,
  progressContrastTrack,
  rowPadding,
  spinnerGap,
  spinnerSizes,
} from './tokens';
import type { ProgressViewProps } from './types';
import { FormRowContext } from '../../core/hosted';
import { Spinner, spinner } from '../../core/spinner';
import { useFontResolver, useLucentTheme } from '../../theme/LucentProvider';
import { useHighTextContrast } from '../../theme/solid';

// A timer's label, as iOS's: minutes and seconds, the time left rounded up (6.85s left reads 0:07), or, not counting
// down, the time gone by rounded down.
const clock = (seconds: number, countsDown: boolean) => {
  const whole = Math.max(0, countsDown ? Math.ceil(seconds - 1e-3) : Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
};

/**
 * A timer's progress: where it is now, from 0 to 1 (filled), and, once a second, the clock for its label. The bar
 * moves every frame on the UI thread, linearly, as iOS's does.
 */
const useTimer = (interval: ProgressViewProps['timerInterval'], countsDown: boolean) => {
  const lower = interval?.lower.getTime();
  const upper = interval?.upper.getTime();
  const fraction = useSharedValue(0);
  // The label's text: set every tick, it re-renders only when the shown second changes.
  const [label, setLabel] = useState('0:00');
  useEffect(() => {
    if (lower === undefined || upper === undefined || upper <= lower) return;
    const span = upper - lower;
    const at = (now: number) => Math.min(Math.max((now - lower) / span, 0), 1);
    const shown = (gone: number) => (countsDown ? 1 - gone : gone);
    const now = Date.now();
    fraction.set(shown(at(now)));
    if (now < upper) {
      // Counting down, iOS stops on the last frame before empty, so a timer watched to its end keeps the smallest fill
      // (one already over when it's drawn has none).
      fraction.set(
        withTiming(countsDown ? 1e-6 : 1, {
          duration: upper - Math.max(now, lower),
          easing: Easing.linear,
          // Progress is information, not decoration: it keeps moving with Reduce Motion on, as iOS's does.
          reduceMotion: ReduceMotion.Never,
        }),
      );
    }
    const tick = () => {
      const time = Date.now();
      const gone = Math.min(Math.max(time - lower, 0), span);
      setLabel(clock((countsDown ? span - gone : gone) / 1000, countsDown));
    };
    tick();
    // Often enough that the label turns within a frame or so of the second, as iOS's does.
    const id = setInterval(tick, 50);
    return () => {
      clearInterval(id);
      cancelAnimation(fraction);
    };
  }, [lower, upper, countsDown, fraction]);
  return { running: lower !== undefined, fraction, clock: label };
};

export const ProgressView = ({
  value,
  total = 1,
  label,
  currentValueLabel,
  timerInterval,
  countsDown = true,
  progressStyle = 'automatic',
  size = 'regular',
  tintColor,
  hidden,
  testID,
  accessibilityLabel,
  style,
}: ProgressViewProps) => {
  const { color, scheme } = useLucentTheme(tintColor);
  const contrast = useHighTextContrast();
  const secondary = contrast ? spinner.contrast[scheme] : color.progressSecondary;
  const track = contrast ? progressContrastTrack[scheme] : color.progressTrack;
  const fontScale = useWindowDimensions().fontScale;
  const font = useFontResolver();
  const labelFont = font(labelText.fontSize, '400', fontScale);
  const currentFont = font(currentLabel.fontSize, '400', fontScale);
  const timer = useTimer(timerInterval, countsDown);
  const determinate = value != null || timer.running;
  const fraction = value != null ? Math.min(Math.max(value / (total > 0 ? total : 1), 0), 1) : 0;
  const current = timer.running ? timer.clock : currentValueLabel;

  // The fill is the track's full width, slid back so only its share shows: a transform, so a running timer moves it
  // every frame without laying the bar out again. The track's rounded clip draws the leading end; the fill's own,
  // the trailing one. Any value above 0 shows at least `minFill`.
  const trackWidth = useSharedValue(0);
  const fill = useAnimatedStyle(() => {
    const width = trackWidth.get();
    const shown = timer.running ? timer.fraction.get() : fraction;
    const drawn = shown > 0 ? Math.min(Math.max(shown * width, bar.minFill), width) : 0;
    const back = (width - drawn) * (I18nManager.isRTL ? 1 : -1);
    return { opacity: width > 0 && drawn > 0 ? 1 : 0, transform: [{ translateX: back }] };
  });

  // Read as VoiceOver reads iOS's: one element, the label and the current value ("Downloading, 3 of 10 files", 30%).
  const name = [label ?? accessibilityLabel, determinate ? current : undefined].filter(Boolean).join(', ') || undefined;
  const percent = Math.round((timer.running ? 0 : fraction) * 100);
  const spoken = determinate && !timer.running ? { min: 0, max: 100, now: percent, text: `${percent}%` } : undefined;

  const row = useContext(FormRowContext);
  // In a list, a row as iOS 27.2's form draws it: inset by the form's margin, with the separator inset at both ends.
  const inRow = (content: ReactNode, padding: number) =>
    row ? (
      <View style={{ paddingHorizontal: row.margin, paddingVertical: padding }}>
        {content}
        {row.last ? null : (
          <View
            pointerEvents="none"
            style={[
              styles.separator,
              { start: row.margin, end: row.margin, height: row.separatorWidth, backgroundColor: row.separator },
            ]}
          />
        )}
      </View>
    ) : (
      content
    );

  // No value, or circular: iOS draws the spinner (it has no ring on iPhone), its label and current value under it.
  if (progressStyle === 'circular' || (progressStyle === 'automatic' && !determinate)) {
    return inRow(
      <View
        testID={testID}
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={name}
        accessibilityValue={spoken}
        accessibilityState={{ busy: true }}
        // In a list the spinner and its label sit at the row's leading edge, as iOS's do; elsewhere, centred.
        style={[styles.circular, row && styles.leading, hidden && styles.hidden, style]}>
        {/* A spinner takes only its own tint: iOS draws it grey under the app's accent colour. */}
        <Spinner size={spinnerSizes[size]} color={tintColor ?? secondary} />
        {label ? (
          <Text style={[styles.label, labelFont, styles.spinnerLabel, { color: secondary }]}>{label}</Text>
        ) : null}
        {determinate && current ? (
          <Text style={[styles.current, currentFont, { color: secondary }]}>{current}</Text>
        ) : null}
      </View>,
      rowPadding.spinner,
    );
  }

  return inRow(
    <View
      testID={testID}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={name}
      accessibilityValue={spoken}
      style={[styles.linear, hidden && styles.hidden, style]}>
      {label ? <Text style={[styles.label, labelFont, styles.barLabel, { color: color.text }]}>{label}</Text> : null}
      <View
        style={[styles.track, { backgroundColor: track }]}
        onLayout={({ nativeEvent }) => trackWidth.set(nativeEvent.layout.width)}>
        {determinate ? (
          <Animated.View style={[styles.fill, { backgroundColor: color.tint, backgroundImage: bar.fillShade }, fill]} />
        ) : null}
      </View>
      {current ? (
        <Text style={[styles.current, currentFont, styles.barCurrent, { color: secondary }]}>{current}</Text>
      ) : null}
    </View>,
    rowPadding.bar,
  );
};

const styles = StyleSheet.create({
  hidden: { opacity: 0 },
  circular: { alignSelf: 'center', alignItems: 'center' },
  leading: { alignSelf: 'flex-start' },
  separator: { position: 'absolute', bottom: 0 },
  linear: { alignSelf: 'stretch' },
  label: { fontSize: labelText.fontSize, lineHeight: labelText.lineHeight, includeFontPadding: false },
  current: { fontSize: currentLabel.fontSize, lineHeight: currentLabel.lineHeight, includeFontPadding: false },
  spinnerLabel: { marginTop: spinnerGap, textAlign: 'center' },
  barLabel: { marginBottom: bar.labelGap },
  barCurrent: { marginTop: bar.currentGap },
  track: { height: bar.height, borderRadius: bar.height / 2, overflow: 'hidden' },
  fill: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, borderRadius: bar.height / 2 },
});
