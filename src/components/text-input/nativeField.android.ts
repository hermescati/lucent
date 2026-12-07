import { requireNativeModule } from 'expo';
import { useEffect, type RefObject } from 'react';
import { findNodeHandle, processColor, type ColorValue, type TextInputInstance } from 'react-native';

const native = requireNativeModule<{
  setTextCaret(
    tag: number,
    color: number,
    handleColor: number,
    enabled: boolean,
    shiftY: number,
    lineHeight: number,
    grows: boolean,
    scrollInset: number,
  ): void;
}>('Lucent');

/**
 * iOS's cursor and a selection's handles, drawn in the field natively from its own layout so they keep up with fast
 * typing, the handles dragged natively too. `shiftY` is how far the field's text is drawn off its line, which they don't
 * follow. `enabled` is the cursor's; a selection always has its handles. `grows` is a multiline field that grows with its
 * text: it never scrolls, so the line it wraps onto doesn't jump the text before the field's new height arrives.
 * `scrollInset` is room above and below the text that it scrolls through (a text view's inset, in place of padding).
 */
export const useTextCaret = (
  input: RefObject<TextInputInstance | null>,
  {
    color,
    handleColor,
    enabled,
    lineHeight,
    shiftY = 0,
    grows = false,
    scrollInset = 0,
  }: {
    color: ColorValue;
    handleColor: ColorValue;
    enabled: boolean;
    lineHeight: number;
    shiftY?: number;
    grows?: boolean;
    scrollInset?: number;
  },
) => {
  const argb = processColor(color);
  const handles = processColor(handleColor);
  useEffect(
    () => setCaret(input.current, argb, handles, enabled, shiftY, lineHeight, grows, scrollInset),
    [input, argb, handles, enabled, shiftY, lineHeight, grows, scrollInset],
  );
  // Again on focus: the field's native view may not have been mounted yet when the effect ran.
  return () => setCaret(input.current, argb, handles, enabled, shiftY, lineHeight, grows, scrollInset);
};

const setCaret = (
  input: TextInputInstance | null,
  argb: ReturnType<typeof processColor>,
  handles: ReturnType<typeof processColor>,
  enabled: boolean,
  shiftY: number,
  lineHeight: number,
  grows: boolean,
  scrollInset: number,
) => {
  const tag = findNodeHandle(input);
  if (tag != null && typeof argb === 'number' && typeof handles === 'number') {
    native.setTextCaret(tag, argb, handles, enabled, shiftY, lineHeight, grows, scrollInset);
  }
};

/** A selection's highlight as iOS's: the accent at about a fifth over the text (iOS 27.2: 200,231,255 for 10,132,255). */
export const selectionTint = (color: ColorValue): ColorValue => {
  const argb = processColor(color);
  if (typeof argb !== 'number') return color;
  const rgb = argb & 0xffffff;
  const alpha = Math.round(((argb >>> 24) / 255) * 0.21 * 255);
  return `#${rgb.toString(16).padStart(6, '0')}${alpha.toString(16).padStart(2, '0')}`;
};
