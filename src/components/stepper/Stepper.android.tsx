import { useContext, useEffect, useRef, useState } from 'react';
import { PixelRatio, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { stepperMetrics, stepperMotion } from './tokens';
import type { StepperProps } from './types';
import { FormRowContext } from '../../core/hosted';
import { useFontResolver, useLucentTheme } from '../../theme/LucentProvider';
import type { LucentColors } from '../../theme/colors';

const { width, height, dividerWidth, dividerInset, glyph, stroke } = stepperMetrics;
// The halves meet on a whole pixel, so the seam under the divider doesn't show what's behind through a blended edge.
const half = PixelRatio.roundToNearestPixel(width / 2);

const Glyph = ({ plus, color }: { plus: boolean; color: string }) => (
  <View style={styles.glyph}>
    <View style={[styles.bar, { backgroundColor: color }]} />
    {plus ? <View style={[styles.bar, styles.upright, { backgroundColor: color }]} /> : null}
  </View>
);

interface SideProps {
  plus: boolean;
  // Whether this side can step (not at its end, or with a handler of its own).
  enabled: boolean;
  disabled: boolean;
  color: LucentColors;
  blend: 'multiply' | 'screen' | 'normal';
  pressedBlend: 'multiply' | 'normal';
  name?: string;
  value: string;
  onStep: () => void;
  onHold: (holding: boolean) => void;
}

/** One half: it steps as it's touched and keeps stepping while held, faster the longer, as iOS 27.2's does. */
const Side = ({ plus, enabled, disabled, color, blend, pressedBlend, name, value, onStep, onHold }: SideProps) => {
  const [pressed, setPressed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The latest step, for a hold that outlives the render it started in.
  const step = useRef(onStep);
  useEffect(() => {
    step.current = onStep;
  });
  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => stop, []);
  useEffect(() => {
    if (!enabled) stop();
  }, [enabled]);

  // When the side was pressed: each repeat is timed from it, so the steps keep iOS's pace rather than drifting by the
  // time each step and render take.
  const pressedAt = useRef(0);
  // `held`: when (since the press) the last step was due; the next is due one interval later.
  const repeat = (held: number) => {
    const every =
      held < stepperMotion.fastFrom
        ? stepperMotion.slow
        : held < stepperMotion.fastestFrom
          ? stepperMotion.fast
          : stepperMotion.fastest;
    const due = held + every;
    // eslint-disable-next-line react-hooks/purity -- runs in a timer, not during render
    const wait = Math.max(0, due - (Date.now() - pressedAt.current));
    timer.current = setTimeout(() => {
      step.current();
      repeat(due);
    }, wait);
  };

  const usable = enabled && !disabled;
  return (
    <Pressable
      disabled={!usable}
      accessibilityRole="button"
      accessibilityLabel={`${name ? `${name}, ` : ''}${plus ? 'Increment' : 'Decrement'}`}
      accessibilityValue={{ text: value }}
      accessibilityState={{ disabled: !usable }}
      onPressIn={() => {
        setPressed(true);
        onHold(true);
        pressedAt.current = Date.now();
        step.current();
        repeat(0);
      }}
      onPressOut={() => {
        setPressed(false);
        stop();
        onHold(false);
      }}
      style={[
        styles.side,
        plus ? styles.end : styles.start,
        // Pressed, the half darkens what's behind it more, in both schemes (black over black in dark mode).
        pressed
          ? { backgroundColor: color.stepperPressed, mixBlendMode: pressedBlend }
          : { backgroundColor: color.stepperFill, mixBlendMode: blend },
      ]}>
      <Glyph plus={plus} color={enabled ? color.text : color.stepperGlyphOff} />
    </Pressable>
  );
};

export const Stepper = ({
  value = 0,
  onValueChange,
  min = 0,
  max = 100,
  step = 1,
  label,
  disabled = false,
  hidden = false,
  testID,
  accessibilityLabel,
  onSteppingStart,
  onSteppingComplete,
  onIncrement,
  onDecrement,
  style,
}: StepperProps) => {
  const { color, scheme, solid } = useLucentTheme();
  const labelFont = useFontResolver()(stepperMetrics.label.fontSize, '400', useWindowDimensions().fontScale);
  const row = useContext(FormRowContext);
  // As iOS 27.2's: the fill multiplies into what's behind in light mode and screens onto it in dark; drawn solid, it's
  // opaque.
  const blend = solid ? 'normal' : scheme === 'dark' ? 'screen' : 'multiply';
  const pressedBlend = solid ? 'normal' : 'multiply';
  const custom = onIncrement !== undefined || onDecrement !== undefined;
  // The value it's shown, kept between renders so a held side steps from where it got to.
  const current = useRef(value);
  useEffect(() => {
    current.current = value;
  }, [value]);

  const stepBy = (delta: number) => {
    const next = Math.min(max, Math.max(min, current.current + delta));
    if (next === current.current) return;
    current.current = next;
    onValueChange?.(next);
  };
  const hold = (holding: boolean) => (holding ? onSteppingStart : onSteppingComplete)?.(current.current);

  const name = label ?? accessibilityLabel;
  const shown = custom ? '' : `${value}`;
  const control = (
    <View style={styles.capsule}>
      <Side
        plus={false}
        enabled={custom ? onDecrement !== undefined : value > min}
        disabled={disabled}
        color={color}
        blend={blend}
        pressedBlend={pressedBlend}
        name={name}
        value={shown}
        onStep={() => (custom ? onDecrement?.() : stepBy(-step))}
        onHold={hold}
      />
      <Side
        plus
        enabled={custom ? onIncrement !== undefined : value < max}
        disabled={disabled}
        color={color}
        blend={blend}
        pressedBlend={pressedBlend}
        name={name}
        value={shown}
        onStep={() => (custom ? onIncrement?.() : stepBy(step))}
        onHold={hold}
      />
      <View pointerEvents="none" style={[styles.divider, { backgroundColor: color.stepperDivider }]} />
    </View>
  );

  const content =
    label != null ? (
      <View style={styles.row}>
        <Text numberOfLines={1} style={[styles.label, labelFont, { color: color.text }]}>
          {label}
        </Text>
        {control}
      </View>
    ) : (
      control
    );

  const shell = [label == null && !row ? styles.bare : styles.stretch, hidden && styles.hidden, style];
  if (!row) {
    return (
      <View testID={testID} pointerEvents={hidden ? 'none' : 'auto'} style={shell}>
        {content}
      </View>
    );
  }
  // In a list, a row of iOS's height, with the separator inset at both ends, as iOS 27.2's form draws it.
  return (
    <View
      testID={testID}
      pointerEvents={hidden ? 'none' : 'auto'}
      style={[shell, { paddingHorizontal: row.margin, paddingVertical: stepperMetrics.rowPadding }]}>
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
  );
};

const styles = StyleSheet.create({
  bare: { flexDirection: 'row' },
  stretch: { alignSelf: 'stretch' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
  hidden: { opacity: 0 },
  label: {
    flexShrink: 1,
    fontSize: stepperMetrics.label.fontSize,
    lineHeight: stepperMetrics.label.lineHeight,
    includeFontPadding: false,
  },
  // Two halves with their own round ends, not one clipped capsule: a clipping layer would blend them with nothing.
  capsule: { width, height, flexDirection: 'row' },
  side: { height, alignItems: 'center', justifyContent: 'center' },
  start: { width: half, borderTopStartRadius: height / 2, borderBottomStartRadius: height / 2 },
  end: { width: width - half, borderTopEndRadius: height / 2, borderBottomEndRadius: height / 2 },
  divider: {
    position: 'absolute',
    start: half - dividerWidth / 2,
    top: dividerInset,
    width: dividerWidth,
    height: height - dividerInset * 2,
  },
  glyph: { width: glyph, height: glyph, alignItems: 'center', justifyContent: 'center' },
  bar: { position: 'absolute', width: glyph, height: stroke, borderRadius: stroke / 2 },
  upright: { transform: [{ rotate: '90deg' }] },
  separator: { position: 'absolute', bottom: 0 },
});
