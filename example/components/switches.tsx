import type { SwitchProps } from 'expo-lucent';

/**
 * The switch story's settings: every prop `Switch` takes, each as a few values to cycle through. The page shows the
 * switch they make, over what's chosen behind it, and the JSX an app would write.
 */
export const switchSettings = {
  variant: {
    label: 'variant',
    values: [
      { key: 'switch', label: 'switch' },
      { key: 'button', label: 'button' },
    ],
  },
  content: {
    label: 'Content',
    values: [
      { key: 'none', label: 'Nothing' },
      { key: 'text', label: 'Label' },
      { key: 'icon-text', label: 'Icon and label' },
      { key: 'long', label: 'Long label' },
    ],
  },
  tint: {
    label: 'tintColor',
    values: [
      { key: 'system', label: 'System' },
      { key: 'blue', label: '#007AFF' },
      { key: 'orange', label: '#FF9500' },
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

export type SwitchSettingKey = keyof typeof switchSettings;
export type SwitchParams = { [K in SwitchSettingKey]: string };

/**
 * The values a setting offers with the others as they are: a button-style toggle always has something in it, as a
 * button does.
 */
export const switchValuesFor = (key: SwitchSettingKey, params: SwitchParams) =>
  (switchSettings[key].values as readonly { key: string; label: string }[]).filter(
    (value) => key !== 'content' || value.key !== 'none' || params.variant === 'switch',
  );

/** The settings with a value the others no longer allow moved on to the next. */
export const settleSwitchParams = (params: SwitchParams): SwitchParams =>
  switchValuesFor('content', params).some((value) => value.key === params.content)
    ? params
    : { ...params, content: 'text' };

export const defaultSwitchParams = Object.fromEntries(
  Object.entries(switchSettings).map(([key, setting]) => [key, setting.values[0].key]),
) as SwitchParams;

const labels: Record<string, string | undefined> = {
  none: undefined,
  text: 'Airplane Mode',
  'icon-text': 'Airplane Mode',
  long: 'Allow Notifications While the Phone Is Locked and Charging',
};
const tints: Record<string, string | undefined> = { system: undefined, blue: '#007AFF', orange: '#FF9500' };

/** The props the settings describe, `value` and `onValueChange` left to the page. */
export const switchPropsOf = (params: SwitchParams): Omit<SwitchProps, 'value' | 'onValueChange'> => {
  const props: Omit<SwitchProps, 'value' | 'onValueChange'> = {};
  const label = labels[params.content];
  if (label) props.label = label;
  if (params.content === 'icon-text') props.icon = { sf: 'airplane', md: 'flight' };
  if (params.content === 'none') props.accessibilityLabel = 'Airplane Mode';
  if (params.variant !== 'switch') props.variant = params.variant as SwitchProps['variant'];
  const tint = tints[params.tint];
  if (tint) props.tintColor = tint;
  if (params.disabled === 'on') props.disabled = true;
  return props;
};

// A value as an app writes it: `{ sf: 'airplane', md: 'flight' }`.
const literal = (value: unknown): string =>
  value !== null && typeof value === 'object'
    ? `{ ${Object.entries(value)
        .map(([key, inner]) => `${key}: ${literal(inner)}`)
        .join(', ')} }`
    : typeof value === 'string'
      ? `'${value}'`
      : String(value);

/** The settings as the JSX an app writes. */
export const switchCode = (params: SwitchParams) => {
  const props = switchPropsOf(params);
  const lines = Object.entries(props).map(([name, value]) =>
    typeof value === 'string' ? `  ${name}="${value}"` : value === true ? `  ${name}` : `  ${name}={${literal(value)}}`,
  );
  return ['<Switch', '  value={on}', '  onValueChange={setOn}', ...lines, '/>'].join('\n');
};
