import { Alert, type AlertButton, type AlertOptions, type AlertType } from 'expo-lucent';

/**
 * The alert story's settings: every argument `Alert.alert` and `Alert.prompt` take, each as a few values to cycle
 * through. The page shows the alert they make and the call an app would write.
 */
export const alertSettings = {
  kind: {
    label: 'Call',
    values: [
      { key: 'alert', label: 'Alert.alert' },
      { key: 'prompt', label: 'Alert.prompt' },
    ],
  },
  title: {
    label: 'Title',
    values: [
      { key: 'short', label: 'Short' },
      { key: 'long', label: 'Long' },
      { key: 'none', label: 'None' },
    ],
  },
  message: {
    label: 'Message',
    values: [
      { key: 'short', label: 'Short' },
      { key: 'long', label: 'Long' },
      { key: 'none', label: 'None' },
    ],
  },
  buttons: {
    label: 'Buttons',
    values: [
      { key: 'cancel-ok', label: 'Cancel, OK' },
      { key: 'default', label: 'None (OK)' },
      { key: 'ok', label: 'OK' },
      { key: 'cancel-delete', label: 'Cancel, Delete' },
      { key: 'three', label: 'Three' },
      { key: 'four', label: 'Four, Delete' },
      { key: 'long', label: 'Two, long labels' },
      { key: 'many', label: 'Ten' },
    ],
  },
  preferred: {
    label: 'isPreferred',
    values: [
      { key: 'none', label: 'None' },
      { key: 'first', label: 'First button' },
      { key: 'last', label: 'Last button' },
    ],
  },
  promptType: {
    label: 'Prompt type',
    values: [
      { key: 'plain-text', label: 'plain-text' },
      { key: 'secure-text', label: 'secure-text' },
      { key: 'login-password', label: 'login-password' },
    ],
  },
  defaultValue: {
    label: 'Default value',
    values: [
      { key: 'none', label: 'None' },
      { key: 'some', label: 'Spring sale' },
    ],
  },
  keyboardType: {
    label: 'Keyboard',
    values: [
      { key: 'default', label: 'default' },
      { key: 'email-address', label: 'email-address' },
      { key: 'number-pad', label: 'number-pad' },
    ],
  },
  style: {
    label: 'userInterfaceStyle',
    values: [
      { key: 'unspecified', label: 'unspecified' },
      { key: 'light', label: 'light' },
      { key: 'dark', label: 'dark' },
    ],
  },
  cancelable: {
    label: 'cancelable',
    values: [
      { key: 'off', label: 'Off' },
      { key: 'on', label: 'On' },
    ],
  },
} as const;

export type AlertSettingKey = keyof typeof alertSettings;
export type AlertParams = { [K in AlertSettingKey]: string };

export const defaultAlertParams = Object.fromEntries(
  Object.entries(alertSettings).map(([key, setting]) => [key, setting.values[0].key]),
) as AlertParams;

/** The options each call uses; the rest don't apply to it. */
export const alertOptionsFor = (kind: string): AlertSettingKey[] =>
  kind === 'prompt'
    ? ['kind', 'title', 'message', 'buttons', 'preferred', 'promptType', 'defaultValue', 'keyboardType', 'style']
    : ['kind', 'title', 'message', 'buttons', 'preferred', 'style', 'cancelable'];

const titles: Record<string, string | undefined> = {
  short: 'Delete Campaign?',
  long: 'Delete the Spring Sale campaign and every one of its landing pages and offers?',
  none: undefined,
};
const messages: Record<string, string | undefined> = {
  short: 'This can’t be undone.',
  long: 'The campaign, its 12 landing pages, its offers and its tracking links will be removed for everyone in your workspace. Reports keep the traffic it already had, under “Deleted campaigns”. This can’t be undone.',
  none: undefined,
};

// The buttons as an app writes them; `onPress` is added when the alert's made.
const buttonSets: Record<string, Omit<AlertButton, 'onPress'>[] | undefined> = {
  'cancel-ok': [{ text: 'Cancel', style: 'cancel' }, { text: 'OK' }],
  default: undefined,
  ok: [{ text: 'OK' }],
  'cancel-delete': [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive' },
  ],
  three: [{ text: 'Ask Me Later' }, { text: 'Cancel', style: 'cancel' }, { text: 'OK' }],
  four: [
    { text: 'Duplicate' },
    { text: 'Archive' },
    { text: 'Delete', style: 'destructive' },
    { text: 'Cancel', style: 'cancel' },
  ],
  long: [{ text: 'Keep Editing the Campaign' }, { text: 'Discard All Changes', style: 'destructive' }],
  many: [
    ...[
      'Today',
      'Yesterday',
      'Last 7 Days',
      'Last 14 Days',
      'Last 30 Days',
      'This Month',
      'Last Month',
      'This Year',
      'All Time',
    ].map((text) => ({ text })),
    { text: 'Cancel', style: 'cancel' as const },
  ],
};

const buttonsOf = (params: AlertParams) => {
  const set = buttonSets[params.buttons];
  if (!set) return undefined;
  const preferredAt = params.preferred === 'first' ? 0 : params.preferred === 'last' ? set.length - 1 : -1;
  return set.map((button, at) => (at === preferredAt ? { ...button, isPreferred: true } : button));
};

const optionsOf = (params: AlertParams): AlertOptions | undefined => {
  const options: AlertOptions = {};
  if (params.style !== 'unspecified') options.userInterfaceStyle = params.style as AlertOptions['userInterfaceStyle'];
  if (params.kind === 'alert' && params.cancelable === 'on') options.cancelable = true;
  return Object.keys(options).length ? options : undefined;
};

/** Shows the alert the settings describe; `report` hears which button was pressed, and the text typed. */
export const showAlert = (params: AlertParams, report: (result: string) => void) => {
  const title = titles[params.title];
  const message = messages[params.message];
  const buttons = buttonsOf(params)?.map((button) => ({
    ...button,
    onPress: (text?: string) => report(text === undefined ? `${button.text}` : `${button.text}: “${String(text)}”`),
  }));
  const options = {
    ...optionsOf(params),
    onDismiss: () => report('Dismissed'),
  };
  if (params.kind === 'prompt') {
    Alert.prompt(
      title,
      message,
      buttons ?? ((text: string) => report(`OK: “${text}”`)),
      params.promptType as AlertType,
      params.defaultValue === 'some' ? 'Spring sale' : undefined,
      params.keyboardType,
      options,
    );
  } else {
    Alert.alert(title, message, buttons, options);
  }
};

const literal = (value: unknown) => JSON.stringify(value)?.replace(/"/g, "'");

/** The settings as the call an app writes. */
export const alertCode = (params: AlertParams) => {
  const args: string[] = [literal(titles[params.title] ?? null), literal(messages[params.message] ?? null)];
  const buttons = buttonsOf(params);
  const options = optionsOf(params);
  const buttonsCode = buttons
    ? `[\n${buttons.map((button) => `    ${literal(button)?.replace(/'(\w+)':/g, '$1: ')},`).join('\n')}\n  ]`
    : 'undefined';
  if (params.kind === 'prompt') {
    args.push(
      buttons ? buttonsCode : '(text) => {}',
      literal(params.promptType)!,
      literal(params.defaultValue === 'some' ? 'Spring sale' : undefined) ?? 'undefined',
      literal(params.keyboardType)!,
    );
    if (options) args.push(literal(options)!);
    return `Alert.prompt(\n  ${args.join(',\n  ')},\n);`;
  }
  if (buttons || options) args.push(buttonsCode);
  if (options) args.push(literal(options)!);
  return `Alert.alert(\n  ${args.join(',\n  ')},\n);`;
};
