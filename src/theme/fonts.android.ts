import { isLoaded, loadAsync } from 'expo-font';
import { useSyncExternalStore } from 'react';

// Inter (SIL Open Font License, LICENSE.txt beside the files), Lucent's typeface on Android, where Apple's SF can't be
// shipped: the text cut for body sizes and Inter Display, drawn for large type as SF Pro Display is, for titles. Each cut
// is its own family, so a weight is the family's name and works on every Android version (one family with several faces
// needs Android 10). The files stay in src/, which the package ships: the path resolves from src/theme and from the
// compiled build/theme alike, where tsc copies no fonts.
export const interFonts = {
  'Lucent-Inter-400': require('../../src/theme/fonts/Inter-Regular.ttf'),
  'Lucent-Inter-500': require('../../src/theme/fonts/Inter-Medium.ttf'),
  'Lucent-Inter-600': require('../../src/theme/fonts/Inter-SemiBold.ttf'),
  'Lucent-Inter-700': require('../../src/theme/fonts/Inter-Bold.ttf'),
  'Lucent-InterDisplay-400': require('../../src/theme/fonts/InterDisplay-Regular.ttf'),
  'Lucent-InterDisplay-500': require('../../src/theme/fonts/InterDisplay-Medium.ttf'),
  'Lucent-InterDisplay-600': require('../../src/theme/fonts/InterDisplay-SemiBold.ttf'),
  'Lucent-InterDisplay-700': require('../../src/theme/fonts/InterDisplay-Bold.ttf'),
};

const listeners = new Set<() => void>();
let ready = Object.keys(interFonts).every((name) => isLoaded(name));

// Loaded once, as the theme loads, so text has its typeface by the time most screens draw.
loadAsync(interFonts)
  .then(() => {
    ready = true;
    listeners.forEach((listener) => listener());
  })
  .catch(() => {});

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Whether Inter has loaded: text draws in the system font until it has, then in Inter. */
export const useInterLoaded = () => useSyncExternalStore(subscribe, () => ready);
