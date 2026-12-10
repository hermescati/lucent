import type { Href } from 'expo-router';

/**
 * The sheet story's settings: every option a `formSheet` route takes, each as a few values to cycle through. They go to
 * the sheet route as its params, and the components stack sets the route's options from them.
 */
export const sheetSettings = {
  detents: {
    label: 'Detents',
    values: [
      { key: 'medium-large', label: 'Medium, large', detents: [0.5, 1] },
      { key: 'large', label: 'Large', detents: [1] },
      { key: 'medium', label: 'Medium', detents: [0.5] },
      { key: 'clickflare', label: '0.65, large', detents: [0.65, 1] },
      { key: 'low', label: '0.3, large', detents: [0.3, 1] },
      { key: 'high', label: '0.8, large', detents: [0.8, 1] },
      { key: 'fit', label: 'Fit to contents', detents: 'fitToContents' as const },
    ],
  },
  initial: {
    label: 'Opens at',
    values: [
      { key: 'first', label: 'First detent' },
      { key: 'last', label: 'Last detent' },
    ],
  },
  grabber: {
    label: 'Grabber',
    values: [
      { key: 'on', label: 'Shown' },
      { key: 'off', label: 'Hidden' },
    ],
  },
  radius: {
    label: 'Corner radius',
    values: [
      { key: 'system', label: 'System' },
      { key: '16', label: '16' },
      { key: '32', label: '32' },
    ],
  },
  undimmed: {
    label: 'Undimmed up to',
    values: [
      { key: 'none', label: 'None' },
      { key: '0', label: 'First detent' },
      { key: 'last', label: 'Every detent' },
    ],
  },
  expands: {
    label: 'Expands on scroll',
    values: [
      { key: 'on', label: 'On' },
      { key: 'off', label: 'Off' },
    ],
  },
  gesture: {
    label: 'Swipe to dismiss',
    values: [
      { key: 'on', label: 'On' },
      { key: 'off', label: 'Off' },
    ],
  },
  header: {
    label: 'Navigation bar',
    values: [
      { key: 'on', label: 'Title and Done' },
      { key: 'off', label: 'None' },
    ],
  },
  footer: {
    label: 'Footer',
    values: [
      { key: 'off', label: 'None' },
      { key: 'on', label: 'Button' },
    ],
  },
  content: {
    label: 'Content',
    values: [
      { key: 'form', label: 'Form' },
      { key: 'long', label: 'Long list' },
      { key: 'refresh', label: 'Long list, pull to refresh' },
      { key: 'short', label: 'One line' },
      { key: 'field', label: 'Text field' },
    ],
  },
  background: {
    label: 'Background',
    values: [
      { key: 'app', label: "The app's" },
      { key: 'none', label: 'None' },
    ],
  },
} as const;

export type SheetSettingKey = keyof typeof sheetSettings;
export type SheetParams = { [K in SheetSettingKey]: string };

export const defaultSheetParams = Object.fromEntries(
  Object.entries(sheetSettings).map(([key, setting]) => [key, setting.values[0].key]),
) as SheetParams;

const valueOf = <K extends SheetSettingKey>(key: K, params: Partial<SheetParams>) =>
  (sheetSettings[key].values as readonly { key: string }[]).find((value) => value.key === params[key]) ??
  sheetSettings[key].values[0];

export const sheetHref = (params: SheetParams) => ({ pathname: '/components/sheets/sheet', params }) as unknown as Href;

/** The route's options from its params: what an app would write in its layout. */
export const sheetOptions = (params: Partial<SheetParams>) => {
  const chosen = (valueOf('detents', params) as unknown as { detents: readonly number[] | 'fitToContents' }).detents;
  const detents = chosen === 'fitToContents' ? chosen : [...chosen];
  const radius = valueOf('radius', params).key;
  const undimmed = valueOf('undimmed', params).key;
  return {
    presentation: 'formSheet' as const,
    sheetAllowedDetents: detents,
    sheetInitialDetentIndex: valueOf('initial', params).key === 'last' ? ('last' as const) : 0,
    sheetGrabberVisible: valueOf('grabber', params).key === 'on',
    ...(radius === 'system' ? {} : { sheetCornerRadius: Number(radius) }),
    sheetLargestUndimmedDetentIndex:
      undimmed === 'none' ? ('none' as const) : undimmed === 'last' ? ('last' as const) : 0,
    sheetExpandsWhenScrolledToEdge: valueOf('expands', params).key === 'on',
    gestureEnabled: valueOf('gesture', params).key === 'on',
    headerShown: valueOf('header', params).key === 'on',
    headerLargeTitle: false,
    // Without a background of its own, the sheet shows its material.
    ...(valueOf('background', params).key === 'none' ? { contentStyle: { backgroundColor: 'transparent' } } : {}),
  };
};

/** The settings as the code an app writes. */
export const sheetCode = (params: SheetParams) => {
  const options = sheetOptions(params);
  const lines = Object.entries(options)
    .filter(([key]) => key !== 'headerLargeTitle')
    .map(([key, value]) => `    ${key}: ${JSON.stringify(value).replace(/"/g, "'")},`);
  return `<Stack.Screen\n  name="sheet"\n  options={{\n${lines.join('\n')}\n  }}\n/>`;
};
