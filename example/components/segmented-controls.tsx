import type { SegmentedControlIcon, SegmentedControlProps } from 'expo-lucent';

/**
 * The segmented control story's settings: every prop `SegmentedControl` takes, each as a few values to cycle through.
 * The page shows the control they make, over what's chosen behind it, and the JSX an app would write.
 */
export const segmentedSettings = {
  values: {
    label: 'values',
    values: [
      { key: 'three', label: 'Day, Week, Month' },
      { key: 'two', label: 'List, Grid' },
      { key: 'four', label: 'Day, Week, Month, Year' },
      { key: 'five', label: 'S, M, L, XL, XXL' },
      { key: 'uneven', label: 'A, Week, September' },
      { key: 'long', label: 'Long labels' },
    ],
  },
  content: {
    label: 'icons',
    values: [
      { key: 'labels', label: 'None (labels)' },
      { key: 'icons', label: 'A symbol per segment' },
    ],
  },
  size: {
    label: 'size',
    values: [
      { key: 'regular', label: 'regular' },
      { key: 'mini', label: 'mini' },
      { key: 'small', label: 'small' },
      { key: 'large', label: 'large' },
      { key: 'extraLarge', label: 'extraLarge' },
    ],
  },
  selected: {
    label: 'selectedIndex',
    values: [
      { key: '0', label: '0' },
      { key: '1', label: '1' },
      { key: '-1', label: '-1 (none)' },
    ],
  },
  enabled: {
    label: 'enabled',
    values: [
      { key: 'on', label: 'true' },
      { key: 'off', label: 'false' },
    ],
  },
  tint: {
    label: 'tintColor',
    values: [
      { key: 'system', label: 'The system’s' },
      { key: 'green', label: '#34C759' },
    ],
  },
  appearance: {
    label: 'appearance',
    values: [
      { key: 'system', label: 'The app’s' },
      { key: 'light', label: 'light' },
      { key: 'dark', label: 'dark' },
    ],
  },
  width: {
    label: 'Width',
    values: [
      { key: 'full', label: 'Fills the row' },
      { key: 'fixed', label: 'width: 240' },
    ],
  },
} as const;

export type SegmentedSettingKey = keyof typeof segmentedSettings;
export type SegmentedParams = { [K in SegmentedSettingKey]: string };

export const defaultSegmentedParams = Object.fromEntries(
  Object.entries(segmentedSettings).map(([key, setting]) => [key, setting.values[0].key]),
) as SegmentedParams;

const valueSets: Record<string, string[]> = {
  three: ['Day', 'Week', 'Month'],
  two: ['List', 'Grid'],
  four: ['Day', 'Week', 'Month', 'Year'],
  five: ['S', 'M', 'L', 'XL', 'XXL'],
  uneven: ['A', 'Week', 'September'],
  long: ['Everything', 'Favourites', 'Recently Added'],
};

// One symbol per segment, in order, whatever the labels.
const symbols: SegmentedControlIcon[] = [
  { sf: 'list.bullet', md: 'format_list_bulleted' },
  { sf: 'square.grid.2x2', md: 'grid_view' },
  { sf: 'photo', md: 'image' },
  { sf: 'map', md: 'map' },
  { sf: 'star', md: 'star' },
  { sf: 'heart', md: 'favorite' },
];

/** The props the settings describe; `selectedIndex` and the handlers are left to the page. */
export const segmentedPropsOf = (
  params: SegmentedParams,
): Omit<SegmentedControlProps, 'selectedIndex' | 'onChange'> => {
  const values = valueSets[params.values];
  const props: Omit<SegmentedControlProps, 'selectedIndex' | 'onChange'> = { values };
  if (params.content === 'icons') props.icons = values.map((_, index) => symbols[index]);
  if (params.size !== 'regular') props.size = params.size as SegmentedControlProps['size'];
  if (params.enabled === 'off') props.enabled = false;
  if (params.tint === 'green') props.tintColor = '#34C759';
  if (params.appearance !== 'system') props.appearance = params.appearance as SegmentedControlProps['appearance'];
  if (params.width === 'fixed') props.style = { width: 240 };
  return props;
};

// A value as an app writes it: `['Day', 'Week']`, `{ sf: 'map', md: 'map' }`.
const literal = (value: unknown): string =>
  Array.isArray(value)
    ? `[${value.map(literal).join(', ')}]`
    : value !== null && typeof value === 'object'
      ? `{ ${Object.entries(value)
          .map(([key, inner]) => `${key}: ${literal(inner)}`)
          .join(', ')} }`
      : typeof value === 'string'
        ? `'${value}'`
        : String(value);

/** The settings as the JSX an app writes. */
export const segmentedCode = (params: SegmentedParams) => {
  const props = segmentedPropsOf(params);
  const lines = Object.entries(props).map(([name, value]) =>
    typeof value === 'string' ? `  ${name}="${value}"` : `  ${name}={${literal(value)}}`,
  );
  return [
    '<SegmentedControl',
    ...lines,
    '  selectedIndex={index}',
    '  onChange={(event) => setIndex(event.nativeEvent.selectedSegmentIndex)}',
    '/>',
  ].join('\n');
};
