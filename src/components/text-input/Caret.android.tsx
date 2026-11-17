import { useEffect, useLayoutEffect, useState } from 'react';
import {
  I18nManager,
  StyleSheet,
  Text,
  View,
  type ColorValue,
  type TextLayoutEvent,
  type TextStyle,
} from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { field } from './tokens';

type TextLayoutLine = TextLayoutEvent['nativeEvent']['lines'][number];
interface Measured {
  of: string | null;
  lines: TextLayoutLine[];
}

export interface CaretProps {
  /** The text as laid out, unmasked. */
  text: string;
  /** Where the caret is, as an index into `text`; `null` hides it (unfocused, or a range selected). */
  at: number | null;
  /** The width the text lays out in. */
  width: number;
  /** The text's font, as the field draws it. */
  font: TextStyle;
  lineHeight: number;
  align: 'left' | 'center' | 'right';
  multiline: boolean;
  /** Where the text's first line starts in the caret's container: the field's padding, less how far it's scrolled. */
  origin: { x: number; y: number };
  /** A secure field's dots: each character's advance, so the caret goes after the dot it follows. */
  pitch?: number;
  color: ColorValue;
}

// React Native swaps left and right in a right-to-left layout unless the app turned that off.
const swaps = I18nManager.isRTL && I18nManager.getConstants().doLeftAndRightSwapInRTL;

const linear = { easing: Easing.linear, reduceMotion: ReduceMotion.Never };

// A space at the end of a line doesn't count in its width on Android: a no-break space in its place does.
const measurable = (prefix: string) => prefix.replace(/ +$/, (run) => '\u00A0'.repeat(run.length));

/**
 * iOS's text cursor, which Android's own can't be made into: 2 wide and a line tall, fading on UIKit's one-second
 * cycle (iOS 27.2: in over 150ms, held 500, out over 150, gone 200) and held solid while the text or the cursor moves.
 * Placed from two hidden copies of the text: the whole of it, for where each line starts, and the part before the
 * cursor, for the line it's on and how far along.
 */
export const Caret = ({ text, at, width, font, lineHeight, align, multiline, origin, pitch, color }: CaretProps) => {
  // Each layout with the string it measured: only a layout of the text as it is now places the cursor.
  const [full, setFull] = useState<Measured>({ of: null, lines: [] });
  const [prefix, setPrefix] = useState<Measured>({ of: null, lines: [] });
  // Where the cursor's drawn, on the UI thread: set before paint from a current layout, kept while one is pending.
  const left = useSharedValue(0);
  const top = useSharedValue(0);
  const placed = useSharedValue(false);
  // Where in the one-second cycle the cursor is, 0 to 1, -1 while hidden. One timing, repeated, rather than a sequence
  // of four: each step of a sequence starts a frame late, which made the cycle about 80ms long.
  const phase = useSharedValue(-1);
  const { cycle } = field;
  const period = cycle.on + cycle.out + cycle.off + cycle.in;

  const shown = at !== null && width > 0;
  // Each move or edit shows it solid and starts the cycle over from there (iOS 27.2: 500ms after the last key).
  useEffect(() => {
    cancelAnimation(phase);
    if (!shown) {
      phase.set(-1);
      return;
    }
    phase.set(0);
    phase.set(withRepeat(withTiming(1, { duration: period, ...linear }), -1, false));
  }, [shown, at, text, phase, period]);
  const style = useAnimatedStyle(() => {
    const p = phase.get();
    const place = { [swaps ? 'right' : 'left']: left.get(), top: top.get() };
    if (p < 0 || !placed.get()) return { ...place, opacity: 0 };
    const t = p * period;
    // Held, out, gone, back in.
    if (t < cycle.on) return { ...place, opacity: 1 };
    if (t < cycle.on + cycle.out) return { ...place, opacity: 1 - (t - cycle.on) / cycle.out };
    if (t < cycle.on + cycle.out + cycle.off) return { ...place, opacity: 0 };
    return { ...place, opacity: (t - cycle.on - cycle.out - cycle.off) / cycle.in };
  });

  // Unfocused, the part before the cursor is laid out as the whole text: where a tap usually puts it, so it's ready.
  const wholeText = measurable(text) || ' ';
  const before = at === null ? text : text.slice(0, at);
  const beforeText = measurable(before) || ' ';
  let spot: { x: number; y: number } | null = null;
  if (pitch !== undefined) {
    // Dots: each one's advance, the row of them aligned as the text is.
    const all = text.length * pitch;
    const start = align === 'center' ? (width - all) / 2 : align === 'right' ? width - all : 0;
    spot = { x: Math.max(0, start) + before.length * pitch, y: 0 };
  } else if (full.of === wholeText && prefix.of === beforeText) {
    if (!multiline) {
      const all = full.lines[0]?.width ?? 0;
      const start = all >= width ? 0 : align === 'center' ? (width - all) / 2 : align === 'right' ? width - all : 0;
      spot = { x: Math.min(width, start + (before ? (prefix.lines[0]?.width ?? 0) : 0)), y: 0 };
    } else {
      // The line the cursor's on: a text ending in a new line puts it at the start of the next.
      const lines = prefix.lines;
      const breaks = before.endsWith('\n');
      const line = before === '' ? 0 : Math.max(0, lines.length - 1) + (breaks && lines.length > 0 ? 1 : 0);
      const along = before === '' || breaks ? 0 : (lines[lines.length - 1]?.width ?? 0);
      // Where that line starts, as the text is aligned; a line with nothing on it yet starts at the alignment's edge.
      const empty = align === 'center' ? width / 2 : align === 'right' ? width : 0;
      spot = { x: (full.lines[line]?.x ?? empty) + along, y: line * lineHeight };
    }
  }
  const spotX = spot === null ? null : origin.x + spot.x - field.caret.width / 2;
  const spotY = spot === null ? null : origin.y + spot.y;
  // Before paint, so the frame that shows new text shows the cursor where it goes, or still where it was.
  useLayoutEffect(() => {
    if (!shown) {
      placed.set(false);
      return;
    }
    if (spotX === null || spotY === null) return;
    left.set(spotX);
    top.set(spotY);
    placed.set(true);
  }, [shown, spotX, spotY, left, top, placed]);

  const mirror = [styles.mirror, font, { lineHeight }, multiline ? { width } : null];
  return (
    <>
      {pitch === undefined && width > 0 ? (
        <View pointerEvents="none" style={styles.hidden}>
          <Text
            allowFontScaling={false}
            style={[mirror, { textAlign: align }]}
            onTextLayout={(event) => setFull({ of: wholeText, lines: event.nativeEvent.lines })}>
            {wholeText}
          </Text>
          <Text
            allowFontScaling={false}
            style={[mirror, { textAlign: 'left' }]}
            onTextLayout={(event) => setPrefix({ of: beforeText, lines: event.nativeEvent.lines })}>
            {beforeText}
          </Text>
        </View>
      ) : null}
      {shown ? (
        <Animated.View
          pointerEvents="none"
          style={[styles.caret, { height: lineHeight, backgroundColor: color }, style]}
        />
      ) : null}
    </>
  );
};

const styles = StyleSheet.create({
  hidden: { position: 'absolute', left: 0, top: 0, opacity: 0 },
  mirror: { position: 'absolute', left: 0, top: 0, includeFontPadding: false, padding: 0 },
  caret: { position: 'absolute', width: field.caret.width, borderRadius: field.caret.width / 2 },
});
