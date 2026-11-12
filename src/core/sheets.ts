import { useEffect, useState, useSyncExternalStore } from 'react';
import type { SharedValue } from 'react-native-reanimated';

/** A sheet up over the app: how far it floats, 0 flush at its large detent to 1 at the next one down. */
export interface SheetEntry {
  float: SharedValue<number>;
}

// Lucent's sheets up over the app, the first presented first. iOS presents a sheet over the tab bar, so while one is up
// the tab bar, drawn after the screens, leaves its touches to the sheet; a sheet over another sets the one below back.
let stack: SheetEntry[] = [];
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const changed = () => listeners.forEach((listener) => listener());

/** Counts a sheet as up while mounted; where it is among the sheets up, and the one over it, if any. */
export const useSheetStack = (float: SharedValue<number>) => {
  const [entry] = useState<SheetEntry>(() => ({ float }));
  useEffect(() => {
    stack = [...stack, entry];
    changed();
    return () => {
      stack = stack.filter((other) => other !== entry);
      changed();
    };
  }, [entry]);
  const all = useSyncExternalStore(subscribe, () => stack);
  const depth = Math.max(0, all.indexOf(entry));
  return { depth, above: all[depth + 1] as SheetEntry | undefined };
};

/** Whether a sheet is up. */
export const useSheetUp = () => useSyncExternalStore(subscribe, () => stack.length > 0);
