import type { ButtonProps } from 'expo-lucent';

/**
 * The button story's settings: every prop `Button` takes, each as a few values to cycle through. The page shows the
 * button they make, over what's chosen behind it, and the JSX an app would write.
 */
export const buttonSettings = {
  variant: {
    label: 'variant',
    values: [
      { key: 'filled', label: 'filled' },
      { key: 'outlined', label: 'outlined' },
      { key: 'text', label: 'text' },
      { key: 'borderless', label: 'borderless' },
      { key: 'glass', label: 'glass' },
      { key: 'glassProminent', label: 'glassProminent' },
    ],
  },
  role: {
    label: 'role',
    values: [
      { key: 'default', label: 'default' },
      { key: 'cancel', label: 'cancel' },
      { key: 'destructive', label: 'destructive' },
      { key: 'close', label: 'close' },
      { key: 'confirm', label: 'confirm' },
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
  content: {
    label: 'Content',
    values: [
      { key: 'text', label: 'Label' },
      { key: 'icon-text', label: 'Icon and label' },
      { key: 'icon', label: 'Icon only' },
      { key: 'long', label: 'Long label' },
      { key: 'none', label: 'Nothing' },
    ],
  },
  shape: {
    label: 'shape',
    values: [
      { key: 'automatic', label: 'automatic' },
      { key: 'capsule', label: 'capsule' },
      { key: 'roundedRectangle', label: 'roundedRectangle' },
      { key: 'rounded8', label: 'roundedRectangle, 8' },
      { key: 'circle', label: 'circle' },
    ],
  },
  width: {
    label: 'Width',
    values: [
      { key: 'fit', label: 'Fits its content' },
      { key: 'full', label: "Full (width: '100%')" },
    ],
  },
  loading: {
    label: 'loading',
    values: [
      { key: 'off', label: 'Off' },
      { key: 'on', label: 'On' },
    ],
  },
  disabled: {
    label: 'disabled',
    values: [
      { key: 'off', label: 'Off' },
      { key: 'on', label: 'On' },
    ],
  },
  tint: {
    label: 'tintColor',
    values: [
      { key: 'app', label: 'The app’s accent' },
      { key: 'green', label: '#34C759' },
    ],
  },
} as const;

export type ButtonSettingKey = keyof typeof buttonSettings;
export type ButtonParams = { [K in ButtonSettingKey]: string };

/**
 * The values a setting offers with the others as they are: a button with nothing in it only for the close and confirm
 * roles, which SwiftUI fills with its own words ("Close", "Done"); with any other role it's an empty capsule.
 */
export const buttonValuesFor = (key: ButtonSettingKey, params: ButtonParams) =>
  (buttonSettings[key].values as readonly { key: string; label: string }[]).filter(
    (value) => key !== 'content' || value.key !== 'none' || params.role === 'close' || params.role === 'confirm',
  );

/** The settings with a value the others no longer allow set back to the first. */
export const settleButtonParams = (params: ButtonParams): ButtonParams =>
  buttonValuesFor('content', params).some((value) => value.key === params.content)
    ? params
    : { ...params, content: buttonSettings.content.values[0].key };

export const defaultButtonParams = Object.fromEntries(
  Object.entries(buttonSettings).map(([key, setting]) => [key, setting.values[0].key]),
) as ButtonParams;

const labels: Record<string, string | undefined> = {
  text: 'Continue',
  'icon-text': 'Add',
  icon: undefined,
  long: 'Continue to Checkout and Payment',
  none: undefined,
};

/** The props the settings describe, `onPress` left to the page. */
export const buttonPropsOf = (params: ButtonParams): Omit<ButtonProps, 'onPress'> => {
  const props: Omit<ButtonProps, 'onPress'> = {};
  const label = labels[params.content];
  if (label) props.label = label;
  if (params.content === 'icon' || params.content === 'icon-text') {
    props.icon = { sf: 'plus', md: 'add' };
  }
  if (params.content === 'icon') props.accessibilityLabel = 'Add';
  if (params.variant !== 'filled') props.variant = params.variant as ButtonProps['variant'];
  if (params.role !== 'default') props.role = params.role as ButtonProps['role'];
  if (params.size !== 'regular') props.size = params.size as ButtonProps['size'];
  if (params.shape === 'rounded8') {
    props.shape = 'roundedRectangle';
    props.cornerRadius = 8;
  } else if (params.shape !== 'automatic') {
    props.shape = params.shape as ButtonProps['shape'];
  }
  if (params.loading === 'on') props.loading = true;
  if (params.disabled === 'on') props.disabled = true;
  if (params.tint === 'green') props.tintColor = '#34C759';
  if (params.width === 'full') props.style = { width: '100%' };
  return props;
};

// A value as an app writes it: `{ sf: 'plus', md: 'add' }`.
const literal = (value: unknown): string =>
  value !== null && typeof value === 'object'
    ? `{ ${Object.entries(value)
        .map(([key, inner]) => `${key}: ${literal(inner)}`)
        .join(', ')} }`
    : typeof value === 'string'
      ? `'${value}'`
      : String(value);

/** The settings as the JSX an app writes. */
export const buttonCode = (params: ButtonParams) => {
  const props = buttonPropsOf(params);
  const lines = Object.entries(props).map(([name, value]) =>
    typeof value === 'string' ? `  ${name}="${value}"` : value === true ? `  ${name}` : `  ${name}={${literal(value)}}`,
  );
  return ['<Button', ...lines, '  onPress={() => {}}', '/>'].join('\n');
};
