import { useContext, useEffect, useState, useSyncExternalStore } from 'react';
import type { SharedValue } from 'react-native-reanimated';

import { createLucentContext } from '../theme/context';

/** A sheet up over the app: how far it floats, 0 flush at its large detent to 1 at the next one down, and its material. */
export interface SheetEntry {
  float: SharedValue<number>;
  // 0 while the sheet is glass, 1 once it's opaque (past the middle toward its large detent), on the material's clock.
  opaque: SharedValue<number>;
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

// The sheets up that dim what's under them, at the detent each rests at.
const dimming = new Set<SheetEntry>();

/** Counts a sheet as up while mounted; where it is among the sheets up, and the one over it, if any. */
export const useSheetStack = (float: SharedValue<number>, opaque: SharedValue<number>) => {
  const [entry] = useState<SheetEntry>(() => ({ float, opaque }));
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
  return { entry, depth, above: all[depth + 1] as SheetEntry | undefined };
};

/** Says whether the sheet dims what's under it, at the detent it rests at. */
export const useSheetDims = (entry: SheetEntry, dims: boolean) => {
  useEffect(() => {
    if (!dims) return;
    dimming.add(entry);
    changed();
    return () => {
      dimming.delete(entry);
      changed();
    };
  }, [entry, dims]);
};

/** The sheet the content around here is in, if any. */
export const SheetEntryContext = createLucentContext<SheetEntry | null>('SheetEntry', null);

/**
 * Whether a dimming sheet is up over the content around here, as UIKit then draws the tinted controls under it grey
 * (`tintAdjustmentMode` dimmed): over a page, any; over a sheet, one presented above it.
 */
export const useUnderSheet = () => {
  const own = useContext(SheetEntryContext);
  return useSyncExternalStore(subscribe, () => {
    const from = own ? stack.indexOf(own) + 1 : 0;
    return stack.slice(from).some((entry) => dimming.has(entry));
  });
};

/** Whether a sheet is up. */
export const useSheetUp = () => useSyncExternalStore(subscribe, () => stack.length > 0);

// Sheets still on screen, by route: the stack's router holds back an action that would remove one until it has slid
// away, as UIKit keeps a sheet until its dismissal ends. The sheet repeats the action once it's gone.
const closers = new Map<string, (action: unknown) => void>();
const released = new Set<string>();

/** Registers the sheet on `routeKey`: `close` slides it away, releases it and dispatches the action it was given. */
export const holdSheetRoute = (routeKey: string, close: (action: unknown) => void) => {
  closers.set(routeKey, close);
  released.delete(routeKey);
  return () => {
    if (closers.get(routeKey) === close) closers.delete(routeKey);
    released.delete(routeKey);
  };
};

/** Lets the sheet on `routeKey` go with the next action that removes it. */
export const releaseSheetRoute = (routeKey: string) => released.add(routeKey);

interface RouteState {
  routes: readonly { key: string }[];
}

type GetStateForAction = (state: never, action: never, options: never) => unknown;

/**
 * The stack's router with its sheets held: an action that removes the one sheet on top of it (Back, `router.back()`,
 * Done) leaves the state as it is and has the sheet slide away first, which then repeats the action.
 */
export const holdSheets = <R extends { getStateForAction: GetStateForAction }>(original: R) => ({
  getStateForAction: ((state: RouteState, action: unknown, options: unknown) => {
    const next = (original.getStateForAction as (s: unknown, a: unknown, o: unknown) => unknown)(
      state,
      action,
      options,
    );
    // expo-router's routers hand back `{ state, … }`; a plain router, the state itself.
    const wrapped = Boolean(next) && typeof next === 'object' && 'state' in (next as object);
    const nextState = (wrapped ? (next as { state: unknown }).state : next) as RouteState | undefined;
    if (!nextState || nextState === state || typeof nextState !== 'object' || !('routes' in nextState)) return next;
    const kept = new Set(nextState.routes.map((route) => route.key));
    const removed = state.routes.filter((route) => !kept.has(route.key) && closers.has(route.key));
    // Several at once (back to the first screen) go without their slides.
    if (removed.length !== 1 || released.has(removed[0].key)) return next;
    closers.get(removed[0].key)?.(action);
    // Handled here, unchanged, so it goes no further up.
    return wrapped ? { state } : state;
  }) as unknown as R['getStateForAction'],
});
