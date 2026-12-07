import { interpolateColor } from 'react-native-reanimated';

import { glassDefaults } from './defaults';

type Material = Record<string, unknown>;

/**
 * How two glass materials morph into each other: the props they share as they are, and the ones that differ split by
 * how they move: numbers mixed, colours interpolated, everything else (switches) taken from the nearer end.
 */
export interface GlassMorph {
  same: Material;
  numbers: [string, number, number][];
  colours: [string, string, string][];
  switches: [string, unknown, unknown][];
}

const defaultOf = (key: string) => (glassDefaults as Record<string, unknown>)[key];

// rgba(r, g, b, a), #rrggbb(aa) or 'transparent', as its channels; null for anything else.
const channels = (colour: string): [number, number, number, number] | null => {
  if (colour === 'transparent') return [0, 0, 0, 0];
  const rgba = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(colour);
  if (rgba) return [Number(rgba[1]), Number(rgba[2]), Number(rgba[3]), rgba[4] === undefined ? 1 : Number(rgba[4])];
  const hex = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(colour);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, hex[2] ? parseInt(hex[2], 16) / 255 : 1];
  }
  return null;
};

// A colour fading to or from nothing keeps its own hue: mixed toward transparent black, it would darken on the way.
const fadeable = (from: string, to: string): [string, string] => {
  const a = channels(from);
  const b = channels(to);
  if (!a || !b) return [from, to];
  const rgba = ([r, g, bl]: number[], alpha: number) => `rgba(${r}, ${g}, ${bl}, ${alpha})`;
  if (a[3] === 0) return [rgba(b, 0), to];
  if (b[3] === 0) return [from, rgba(a, 0)];
  return [from, to];
};

export const glassMorph = (from: Material, to: Material): GlassMorph => {
  const morph: GlassMorph = { same: {}, numbers: [], colours: [], switches: [] };
  for (const key of new Set([...Object.keys(from), ...Object.keys(to)])) {
    // A prop only one side sets is the native default on the other, as React leaves it when the prop goes.
    const a = key in from ? from[key] : defaultOf(key);
    const b = key in to ? to[key] : defaultOf(key);
    if (a === b) {
      if (a !== undefined) morph.same[key] = a;
    } else if (typeof a === 'number' && typeof b === 'number') {
      morph.numbers.push([key, a, b]);
    } else if (typeof a === 'string' && typeof b === 'string') {
      morph.colours.push([key, ...fadeable(a, b)]);
    } else {
      morph.switches.push([key, a, b]);
    }
  }
  return morph;
};

/** The props that differ, `amount` of the way from `from` (0) to `to` (1). On the UI thread, once a frame. */
export const glassMorphAt = (morph: GlassMorph, amount: number) => {
  'worklet';
  const props: Record<string, unknown> = {};
  for (const [key, a, b] of morph.numbers) props[key] = a + (b - a) * amount;
  for (const [key, a, b] of morph.colours) props[key] = interpolateColor(amount, [0, 1], [a, b]);
  for (const [key, a, b] of morph.switches) props[key] = amount < 0.5 ? a : b;
  return props;
};
