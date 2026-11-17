import { useEffect, useState } from 'react';
import { StyleSheet, Text, View, type ColorValue, type TextLayoutEvent, type TextStyle } from 'react-native';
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

const linear = { easing: Easing.linear, reduceMotion: ReduceMotion.Never };

// A space at the end of a line doesn't count in its width on Android: a no-break space in its place does.
const measurable = (prefix: string) => prefix.replace(/ +$/, (run) => ' '.repeat(run.length));

/**
 * iOS's text cursor, which Android's own can't be made into: 2 wide and a line tall, fading on UIKit's one-second
 * cycle (iOS 27.2: in over 150ms, held 500, out over 150, gone 200) and held solid while the text or the cursor moves.
 * Placed from two hidden copies of the text: the whole of it, for where each line starts, and the part before the
 * cursor, for the line it's on and how far along.
 */
export const Caret = ({ text, at, width, font, lineHeight, align, multiline, origin, pitch, color }: CaretProps) => {
  const [full, setFull] = useState<TextLayoutLine[]>([]);
  const [prefix, setPrefix] = useState<TextLayoutLine[]>([]);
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
    if (p < 0) return { opacity: 0 };
    const t = p * period;
    // Held, out, gone, back in.
    if (t < cycle.on) return { opacity: 1 };
    if (t < cycle.on + cycle.out) return { opacity: 1 - (t - cycle.on) / cycle.out };
    if (t < cycle.on + cycle.out + cycle.off) return { opacity: 0 };
    return { opacity: (t - cycle.on - cycle.out - cycle.off) / cycle.in };
  });

  const before = at === null ? '' : text.slice(0, at);
  let x = 0;
  let y = 0;
  if (pitch !== undefined) {
    // Dots: each one's advance, the row of them aligned as the text is.
    const all = text.length * pitch;
    const start = align === 'center' ? (width - all) / 2 : align === 'right' ? width - all : 0;
    x = Math.max(0, start) + before.length * pitch;
  } else if (!multiline) {
    const all = full[0]?.width ?? 0;
    const start = all >= width ? 0 : align === 'center' ? (width - all) / 2 : align === 'right' ? width - all : 0;
    x = Math.min(width, start + (before ? (prefix[0]?.width ?? 0) : 0));
  } else {
    // The line the cursor's on: a text ending in a new line puts it at the start of the next.
    const breaks = before.endsWith('\n');
    const line = before === '' ? 0 : Math.max(0, prefix.length - 1) + (breaks && prefix.length > 0 ? 1 : 0);
    const along = before === '' || breaks ? 0 : (prefix[prefix.length - 1]?.width ?? 0);
    // Where that line starts, as the text is aligned; a line with nothing on it yet starts at the alignment's edge.
    const empty = align === 'center' ? width / 2 : align === 'right' ? width : 0;
    x = (full[line]?.x ?? empty) + along;
    y = line * lineHeight;
  }

  const mirror = [styles.mirror, font, { lineHeight }, multiline ? { width } : null];
  return (
    <>
      {pitch === undefined && shown ? (
        <View pointerEvents="none" style={styles.hidden}>
          <Text
            allowFontScaling={false}
            style={[mirror, { textAlign: align }]}
            onTextLayout={(event) => setFull(event.nativeEvent.lines)}>
            {measurable(text) || ' '}
          </Text>
          <Text
            allowFontScaling={false}
            style={[mirror, { textAlign: 'left' }]}
            onTextLayout={(event) => setPrefix(event.nativeEvent.lines)}>
            {measurable(before) || ' '}
          </Text>
        </View>
      ) : null}
      {shown ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.caret,
            {
              left: origin.x + x - field.caret.width / 2,
              top: origin.y + y,
              height: lineHeight,
              backgroundColor: color,
            },
            style,
          ]}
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
