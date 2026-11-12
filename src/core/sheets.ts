import { useEffect, useSyncExternalStore } from 'react';

// Lucent's sheets up over the app. iOS presents a sheet over the tab bar, so while one is up the tab bar, drawn after
// the screens, leaves its touches to the sheet.
let shown = 0;
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const change = (by: number) => {
  shown += by;
  listeners.forEach((listener) => listener());
};

/** Counts a sheet as up while `active`. */
export const useSheetShown = (active: boolean) => {
  useEffect(() => {
    if (!active) return;
    change(1);
    return () => change(-1);
  }, [active]);
};

/** Whether a sheet is up. */
export const useSheetUp = () => useSyncExternalStore(subscribe, () => shown > 0);
