import type { StepperProps } from 'expo-lucent';

/**
 * The stepper story's settings: every prop `Stepper` takes, each as a few values to cycle through. The page shows the
 * stepper they make, over what's chosen behind it, and the JSX an app would write.
 */
export const stepperSettings = {
  range: {
    label: 'min / max / step',
    values: [
      { key: '0-10', label: '0 to 10' },
      { key: '0-100-5', label: '0 to 100 by 5' },
      { key: '0-1-0.1', label: '0 to 1 by 0.1' },
    ],
  },
  label: {
    label: 'label',
    values: [
      { key: 'none', label: 'None' },
      { key: 'quantity', label: 'Quantity' },
    ],
  },
  steps: {
    label: 'onIncrement / onDecrement',
    values: [
      { key: 'value', label: 'None (value)' },
      { key: 'both', label: 'Both' },
      { key: 'increment', label: 'onIncrement only' },
    ],
  },
  size: {
    label: 'size',
    values: [
      { key: 'regular', label: 'regular' },
      { key: 'small', label: 'small' },
      { key: 'mini', label: 'mini' },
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
  hidden: {
    label: 'hidden',
    values: [
      { key: 'off', label: 'Off' },
      { key: 'on', label: 'On' },
    ],
  },
} as const;

export type StepperSettingKey = keyof typeof stepperSettings;
export type StepperParams = { [K in StepperSettingKey]: string };

export const defaultStepperParams = Object.fromEntries(
  Object.entries(stepperSettings).map(([key, setting]) => [key, setting.values[0].key]),
) as StepperParams;

/** The range a setting picks. */
export const rangeOf = (params: StepperParams) =>
  params.range === '0-100-5'
    ? { min: 0, max: 100, step: 5 }
    : params.range === '0-1-0.1'
      ? { min: 0, max: 1, step: 0.1 }
      : { min: 0, max: 10, step: 1 };

const tints: Record<string, string | undefined> = { system: undefined, orange: '#FF9500', green: '#34C759' };

type Shown = Omit<
  StepperProps,
  'value' | 'onValueChange' | 'onSteppingStart' | 'onSteppingComplete' | 'onIncrement' | 'onDecrement'
>;

/** The props the settings describe; the value, the handlers and the callbacks are left to the page. */
export const stepperPropsOf = (params: StepperParams): Shown => {
  const { min, max, step } = rangeOf(params);
  const props: Shown = {};
  if (params.steps === 'value') {
    if (min !== 0) props.min = min;
    if (max !== 100) props.max = max;
    if (step !== 1) props.step = step;
  }
  if (params.size !== 'regular') props.size = params.size as StepperProps['size'];
  const tint = tints[params.tint];
  if (tint) props.tintColor = tint;
  if (params.disabled === 'on') props.disabled = true;
  if (params.hidden === 'on') props.hidden = true;
  if (params.label === 'none') props.accessibilityLabel = 'Quantity';
  return props;
};

/** The settings as the JSX an app writes. */
export const stepperCode = (params: StepperParams) => {
  const props = stepperPropsOf(params);
  const lines = Object.entries(props).map(([name, value]) =>
    typeof value === 'string' ? `  ${name}="${value}"` : value === true ? `  ${name}` : `  ${name}={${String(value)}}`,
  );
  const label = params.label === 'quantity' ? ['  label={`Quantity: ${value}`}'] : [];
  const handlers =
    params.steps === 'both'
      ? ['  onIncrement={() => setValue((v) => v + 1)}', '  onDecrement={() => setValue((v) => v - 1)}']
      : params.steps === 'increment'
        ? ['  onIncrement={() => setValue((v) => v + 1)}']
        : ['  value={value}', '  onValueChange={setValue}'];
  return ['<Stepper', ...handlers, ...label, ...lines, '/>'].join('\n');
};
