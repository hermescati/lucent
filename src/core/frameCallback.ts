import { useState } from 'react';
import { useFrameCallback, type FrameCallback, type FrameInfo } from 'react-native-reanimated';

type Worklet = ((frame: FrameInfo) => void) & { __closure?: unknown; __workletHash?: number };

// The same value, or a worklet with the same code capturing the same values: a helper worklet defined in a component is
// new every render too.
const sameValue = (a: unknown, b: unknown, depth: number): boolean => {
  if (a === b) return true;
  if (typeof a !== 'function' || typeof b !== 'function' || depth > 3) return false;
  const was = a as Worklet;
  const now = b as Worklet;
  return (
    was.__workletHash !== undefined &&
    was.__workletHash === now.__workletHash &&
    sameValues(was.__closure, now.__closure, depth + 1)
  );
};

const sameValues = (a: unknown, b: unknown, depth = 0): boolean => {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  const was = a as Record<string, unknown>;
  const now = b as Record<string, unknown>;
  const keys = Object.keys(was);
  return keys.length === Object.keys(now).length && keys.every((key) => sameValue(was[key], now[key], depth));
};

/**
 * Reanimated's `useFrameCallback`, registered once for as long as what the callback reads stays the same. An inline
 * worklet is a new function every render, and Reanimated drops the callback and registers it again under a new id
 * whenever it's handed a new one, writing the id into the handle it returned. A handle a worklet has captured is frozen
 * (Worklets: "Tried to modify key `callbackId`"), so it keeps the old id, and turning it on or off then reaches a
 * callback Reanimated has dropped: "Cannot set property 'startTime' of undefined" (4.7.1). The worklet from an earlier
 * render is kept while every value it captured is the same one, so the callback is registered when it mounts and again
 * only when it reads something new. Don't hand the returned handle to a worklet either.
 *
 * The callback must be a worklet (`'worklet'` as its first line): Reanimated's plugin only makes one of a function
 * handed straight to its own hooks.
 */
export const useSteadyFrameCallback = (callback: (frame: FrameInfo) => void, autostart = true): FrameCallback => {
  const [kept, keep] = useState(() => callback);
  const was = kept as Worklet;
  const now = callback as Worklet;
  const changed = was.__workletHash !== now.__workletHash || !sameValues(was.__closure, now.__closure);
  if (changed) keep(() => callback);
  return useFrameCallback(changed ? callback : kept, autostart);
};
