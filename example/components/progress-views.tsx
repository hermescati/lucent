import type { ProgressViewProps } from 'expo-lucent';

/**
 * The progress view story's settings: every prop `ProgressView` takes, each as a few values to cycle through. The page
 * shows the progress view they make, over what's chosen behind it, and the JSX an app would write.
 */
export const progressSettings = {
  kind: {
    label: 'value / timerInterval',
    values: [
      { key: 'value', label: 'value' },
      { key: 'spinner', label: 'None (spinner)' },
      { key: 'timer', label: 'timerInterval, 10s' },
    ],
  },
  live: {
    label: 'Live',
    values: [
      { key: 'off', label: 'Off' },
      { key: 'on', label: 'Filling' },
    ],
  },
  total: {
    label: 'total',
    values: [
      { key: '1', label: '1' },
      { key: '100', label: '100' },
    ],
  },
  label: {
    label: 'label',
    values: [
      { key: 'none', label: 'None' },
      { key: 'downloading', label: 'Downloading' },
    ],
  },
  current: {
    label: 'currentValueLabel',
    values: [
      { key: 'none', label: 'None' },
      { key: 'files', label: '3 of 10 files' },
    ],
  },
  progressStyle: {
    label: 'progressStyle',
    values: [
      { key: 'automatic', label: 'automatic' },
      { key: 'linear', label: 'linear' },
      { key: 'circular', label: 'circular' },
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
  countsDown: {
    label: 'countsDown',
    values: [
      { key: 'on', label: 'On' },
      { key: 'off', label: 'Off' },
    ],
  },
  tint: {
    label: 'tintColor',
    values: [
      { key: 'system', label: 'System' },
      { key: 'orange', label: '#FF9500' },
      { key: 'green', label: '#34C759' },
    ],
  },
  hidden: {
    label: 'hidden',
    values: [
      { key: 'off', label: 'Off' },
      { key: 'on', label: 'On' },
    ],
  },
} as const;

export type ProgressSettingKey = keyof typeof progressSettings;
export type ProgressParams = { [K in ProgressSettingKey]: string };

export const defaultProgressParams = Object.fromEntries(
  Object.entries(progressSettings).map(([key, setting]) => [key, setting.values[0].key]),
) as ProgressParams;

const tints: Record<string, string | undefined> = { system: undefined, orange: '#FF9500', green: '#34C759' };

type Shown = Omit<ProgressViewProps, 'value' | 'timerInterval'>;

/** The props the settings describe; the value and the timer's span are left to the page. */
export const progressPropsOf = (params: ProgressParams): Shown => {
  const props: Shown = {};
  if (params.kind === 'value' && params.total !== '1') props.total = Number(params.total);
  if (params.label !== 'none') props.label = 'Downloading';
  if (progressRowShown('current', params) && params.current !== 'none') props.currentValueLabel = '3 of 10 files';
  if (params.progressStyle !== 'automatic') props.progressStyle = params.progressStyle as Shown['progressStyle'];
  if (progressRowShown('size', params) && params.size !== 'regular') props.size = params.size as Shown['size'];
  if (params.kind === 'timer' && params.countsDown === 'off') props.countsDown = false;
  const tint = tints[params.tint];
  if (tint && progressRowShown('tint', params)) props.tintColor = tint;
  if (params.hidden === 'on') props.hidden = true;
  if (params.label === 'none') props.accessibilityLabel = 'Download';
  return props;
};

/** The settings as the JSX an app writes. */
export const progressCode = (params: ProgressParams) => {
  const props = progressPropsOf(params);
  const lines = Object.entries(props).map(([name, value]) =>
    typeof value === 'string' ? `  ${name}="${value}"` : value === true ? `  ${name}` : `  ${name}={${String(value)}}`,
  );
  const source =
    params.kind === 'value'
      ? ['  value={progress}']
      : params.kind === 'timer'
        ? ['  timerInterval={{ lower: start, upper: end }}']
        : [];
  return ['<ProgressView', ...source, ...lines, '/>'].join('\n');
};

/**
 * Whether a setting's row is shown: only when it can change what's drawn, so no row sits there doing nothing.
 * `total`, Live and `currentValueLabel` need a value; `countsDown` a timer; `size` a spinner; a tint, something to tint.
 */
export const progressRowShown = (key: ProgressSettingKey, params: ProgressParams) => {
  const spinner =
    (params.kind === 'spinner' && params.progressStyle !== 'linear') || params.progressStyle === 'circular';
  switch (key) {
    case 'live':
    case 'total':
    case 'current':
      return params.kind === 'value';
    case 'countsDown':
      return params.kind === 'timer';
    case 'size':
      return spinner;
    case 'tint':
      return !(params.kind === 'spinner' && params.progressStyle === 'linear');
    default:
      return true;
  }
};
