import type { SliderProps } from 'expo-lucent';

/**
 * The slider story's settings: every prop `Slider` takes, each as a few values to cycle through. The page shows the
 * slider they make, over what's chosen behind it, and the JSX an app would write.
 */
export const sliderSettings = {
  range: {
    label: 'min / max',
    values: [
      { key: '0-1', label: '0 to 1' },
      { key: '0-100', label: '0 to 100' },
      { key: '-1-1', label: '−1 to 1' },
    ],
  },
  step: {
    label: 'step',
    values: [
      { key: 'none', label: 'None' },
      { key: 'tenth', label: 'A tenth' },
      { key: 'quarter', label: 'A quarter' },
    ],
  },
  icons: {
    label: 'Value icons',
    values: [
      { key: 'none', label: 'None' },
      { key: 'speed', label: 'Tortoise and hare' },
      { key: 'brightness', label: 'Sun' },
      { key: 'text', label: 'Text size' },
    ],
  },
  ticks: {
    label: 'ticks',
    values: [
      { key: 'none', label: 'None' },
      { key: 'five', label: '5' },
      { key: 'list', label: 'Labelled' },
    ],
  },
  neutral: {
    label: 'neutralValue',
    values: [
      { key: 'none', label: 'None' },
      { key: 'middle', label: 'Middle' },
    ],
  },
  limits: {
    label: 'lowerLimit / upperLimit',
    values: [
      { key: 'none', label: 'None' },
      { key: 'middle', label: 'A quarter in' },
    ],
  },
  thumb: {
    label: 'thumb',
    values: [
      { key: 'automatic', label: 'automatic' },
      { key: 'hidden', label: 'hidden' },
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
  disabled: {
    label: 'disabled',
    values: [
      { key: 'off', label: 'Off' },
      { key: 'on', label: 'On' },
    ],
  },
} as const;

export type SliderSettingKey = keyof typeof sliderSettings;
export type SliderParams = { [K in SliderSettingKey]: string };

export const defaultSliderParams = Object.fromEntries(
  Object.entries(sliderSettings).map(([key, setting]) => [key, setting.values[0].key]),
) as SliderParams;

/** The range a setting picks, as `min` and `max`. */
export const rangeOf = (params: SliderParams) => {
  const [min, max] = params.range === '0-100' ? [0, 100] : params.range === '-1-1' ? [-1, 1] : [0, 1];
  return { min, max };
};

const icons: Record<string, Pick<SliderProps, 'minimumValueIcon' | 'maximumValueIcon'>> = {
  none: {},
  speed: {
    minimumValueIcon: { sf: 'tortoise.fill', md: 'directions_walk' },
    maximumValueIcon: { sf: 'hare.fill', md: 'directions_run' },
  },
  brightness: {
    minimumValueIcon: { sf: 'sun.min', md: 'brightness_low' },
    maximumValueIcon: { sf: 'sun.max', md: 'brightness_high' },
  },
  text: {
    minimumValueIcon: { sf: 'textformat.size.smaller', md: 'text_decrease' },
    maximumValueIcon: { sf: 'textformat.size.larger', md: 'text_increase' },
  },
};
const tints: Record<string, string | undefined> = { system: undefined, orange: '#FF9500', green: '#34C759' };

/** The props the settings describe, `value`, `onValueChange` and the drag callbacks left to the page. */
export const sliderPropsOf = (
  params: SliderParams,
): Omit<SliderProps, 'value' | 'onValueChange' | 'onSlidingStart' | 'onSlidingComplete'> => {
  const { min, max } = rangeOf(params);
  const span = max - min;
  const props: Omit<SliderProps, 'value' | 'onValueChange' | 'onSlidingStart' | 'onSlidingComplete'> = {};
  if (min !== 0) props.min = min;
  if (max !== 1) props.max = max;
  if (params.step === 'tenth') props.step = span / 10;
  if (params.step === 'quarter') props.step = span / 4;
  Object.assign(props, icons[params.icons]);
  if (params.ticks === 'five') props.ticks = 5;
  if (params.ticks === 'list')
    props.ticks = [
      { value: min, label: 'Lowest' },
      { value: min + span / 2, label: 'Middle' },
      { value: max, label: 'Highest' },
    ];
  if (params.neutral === 'middle') props.neutralValue = min + span / 2;
  if (params.limits === 'middle') {
    props.lowerLimit = min + span / 4;
    props.upperLimit = max - span / 4;
  }
  if (params.thumb !== 'automatic') props.thumb = params.thumb as SliderProps['thumb'];
  const tint = tints[params.tint];
  if (tint) props.tintColor = tint;
  if (params.disabled === 'on') props.disabled = true;
  props.accessibilityLabel = 'Speed';
  return props;
};

// A value as an app writes it: `{ sf: 'hare.fill', md: 'directions_run' }`, `[{ value: 0, label: 'Lowest' }]`.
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
export const sliderCode = (params: SliderParams) => {
  const props = sliderPropsOf(params);
  const lines = Object.entries(props).map(([name, value]) =>
    typeof value === 'string' ? `  ${name}="${value}"` : value === true ? `  ${name}` : `  ${name}={${literal(value)}}`,
  );
  return ['<Slider', '  value={value}', '  onValueChange={setValue}', ...lines, '/>'].join('\n');
};
