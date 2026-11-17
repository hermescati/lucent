import type { Href } from 'expo-router';

const pink = '#FF375F';

/**
 * The fields story's options: every prop the fields take, each as a few values to cycle through. Each field's page shows
 * only the ones it takes (`fieldKinds`).
 */
export const fieldSettings = {
  value: {
    label: 'Text',
    values: [
      { key: 'empty', label: 'Empty' },
      { key: 'short', label: 'Short' },
      { key: 'long', label: 'Long' },
    ],
  },
  placeholder: {
    label: 'placeholder',
    values: [
      { key: 'on', label: 'Campaign name' },
      { key: 'off', label: 'None' },
    ],
  },
  keyboardType: {
    label: 'keyboardType',
    values: [
      { key: 'default', label: 'default' },
      { key: 'email-address', label: 'email-address' },
      { key: 'number-pad', label: 'number-pad' },
      { key: 'decimal-pad', label: 'decimal-pad' },
      { key: 'phone-pad', label: 'phone-pad' },
      { key: 'url', label: 'url' },
    ],
  },
  returnKeyType: {
    label: 'returnKeyType',
    values: [
      { key: 'default', label: 'default' },
      { key: 'done', label: 'done' },
      { key: 'next', label: 'next' },
      { key: 'search', label: 'search' },
      { key: 'send', label: 'send' },
      { key: 'go', label: 'go' },
    ],
  },
  autoCapitalize: {
    label: 'autoCapitalize',
    values: [
      { key: 'sentences', label: 'sentences' },
      { key: 'none', label: 'none' },
      { key: 'words', label: 'words' },
      { key: 'characters', label: 'characters' },
    ],
  },
  autoCorrect: {
    label: 'autoCorrect',
    values: [
      { key: 'on', label: 'On' },
      { key: 'off', label: 'Off' },
    ],
  },
  autoComplete: {
    label: 'autoComplete',
    values: [
      { key: 'none', label: 'None' },
      { key: 'email', label: 'email' },
      { key: 'username', label: 'username' },
      { key: 'password', label: 'password' },
      { key: 'one-time-code', label: 'one-time-code' },
    ],
  },
  editable: {
    label: 'editable',
    values: [
      { key: 'on', label: 'On' },
      { key: 'readOnly', label: 'readOnly' },
      { key: 'off', label: 'Off' },
    ],
  },
  textAlign: {
    label: 'textAlign',
    values: [
      { key: 'auto', label: 'auto' },
      { key: 'left', label: 'left' },
      { key: 'center', label: 'center' },
      { key: 'right', label: 'right' },
    ],
  },
  height: {
    label: 'style.height',
    values: [
      { key: '120', label: '120' },
      { key: '200', label: '200' },
    ],
  },
  numberOfLines: {
    label: 'numberOfLines',
    values: [
      { key: 'none', label: 'None' },
      { key: '3', label: '3' },
      { key: '5', label: '5' },
    ],
  },
  maxLength: {
    label: 'maxLength',
    values: [
      { key: 'none', label: 'None' },
      { key: '20', label: '20' },
    ],
  },
  autoFocus: {
    label: 'autoFocus',
    values: [
      { key: 'off', label: 'Off' },
      { key: 'on', label: 'On' },
    ],
  },
  selectTextOnFocus: {
    label: 'selectTextOnFocus',
    values: [
      { key: 'off', label: 'Off' },
      { key: 'on', label: 'On' },
    ],
  },
  caretHidden: {
    label: 'caretHidden',
    values: [
      { key: 'off', label: 'Off' },
      { key: 'on', label: 'On' },
    ],
  },
  colors: {
    label: 'cursorColor, selectionColor',
    values: [
      { key: 'default', label: 'The accent' },
      { key: 'pink', label: 'Pink' },
    ],
  },
  placeholderTextColor: {
    label: 'placeholderTextColor',
    values: [
      { key: 'default', label: 'System' },
      { key: 'pink', label: 'Pink' },
    ],
  },
  textStyle: {
    label: 'textStyle',
    values: [
      { key: 'default', label: 'Body' },
      { key: 'large', label: '22 semibold' },
    ],
  },
} as const;

export type FieldSettingKey = keyof typeof fieldSettings;
export type FieldParams = { [K in FieldSettingKey]: string };
export type FieldKind = 'text' | 'secure' | 'multiline' | 'editor';

export const defaultFieldParams = Object.fromEntries(
  Object.entries(fieldSettings).map(([key, setting]) => [key, setting.values[0].key]),
) as FieldParams;

const typing: FieldSettingKey[] = ['keyboardType', 'autoCapitalize', 'autoCorrect'];
const look: FieldSettingKey[] = ['textAlign', 'colors', 'textStyle'];

/** The four fields: their names, what they are, and the options each takes, in the order their pages list them. */
export const fieldKinds: Record<FieldKind, { name: string; summary: string; options: FieldSettingKey[] }> = {
  text: {
    name: 'TextField',
    summary: 'One line of text',
    options: [
      'value',
      'placeholder',
      ...typing,
      'returnKeyType',
      'autoComplete',
      'editable',
      'maxLength',
      'autoFocus',
      'selectTextOnFocus',
      'caretHidden',
      ...look,
      'placeholderTextColor',
    ],
  },
  secure: {
    name: 'SecureField',
    summary: 'secureTextEntry: a password, drawn as dots',
    options: [
      'value',
      'placeholder',
      'returnKeyType',
      'autoComplete',
      'editable',
      'maxLength',
      'autoFocus',
      ...look,
      'placeholderTextColor',
    ],
  },
  multiline: {
    name: 'Multiline',
    summary: 'multiline: grows a line at a time as you type',
    options: [
      'value',
      'placeholder',
      'numberOfLines',
      ...typing,
      'returnKeyType',
      'editable',
      'maxLength',
      'autoFocus',
      'selectTextOnFocus',
      'caretHidden',
      ...look,
      'placeholderTextColor',
    ],
  },
  editor: {
    name: 'TextEditor',
    summary: 'A box of text that scrolls inside, for longer writing',
    options: ['value', 'height', ...typing, 'editable', 'maxLength', 'autoFocus', ...look],
  },
};

export const fieldTexts = {
  empty: '',
  short: 'Summer sale',
  long: 'Summer sale for returning customers in Europe, with the new landing page and a daily budget cap',
} as const;

export const fieldHref = (kind: FieldKind) => `/components/fields/${kind}` as Href;
export const aloneHref = (kind: FieldKind, params: FieldParams) =>
  ({ pathname: '/components/fields/alone', params: { kind, ...params } }) as unknown as Href;

/** The props a field takes from its options: what an app would write. `value` and the handlers are the page's. */
export const fieldProps = (kind: FieldKind, params: FieldParams) => {
  const lines = params.numberOfLines === 'none' ? undefined : Number(params.numberOfLines);
  const takes = new Set(fieldKinds[kind].options);
  const on = (key: FieldSettingKey) => takes.has(key);
  return {
    ...(on('placeholder') && params.placeholder === 'on' ? { placeholder: 'Campaign name' } : {}),
    ...(kind === 'secure' ? { secureTextEntry: true } : {}),
    ...(kind === 'multiline' ? { multiline: true } : {}),
    ...(on('numberOfLines') && lines ? { numberOfLines: lines } : {}),
    ...(on('height') ? { style: { height: Number(params.height) } } : {}),
    ...(on('keyboardType') && params.keyboardType !== 'default' ? { keyboardType: params.keyboardType } : {}),
    ...(on('returnKeyType') && params.returnKeyType !== 'default' ? { returnKeyType: params.returnKeyType } : {}),
    ...(on('autoCapitalize') && params.autoCapitalize !== 'sentences' ? { autoCapitalize: params.autoCapitalize } : {}),
    ...(on('autoCorrect') && params.autoCorrect === 'off' ? { autoCorrect: false } : {}),
    ...(on('autoComplete') && params.autoComplete !== 'none' ? { autoComplete: params.autoComplete } : {}),
    ...(params.editable === 'off' ? { editable: false } : {}),
    ...(params.editable === 'readOnly' ? { readOnly: true } : {}),
    ...(params.textAlign !== 'auto' ? { textAlign: params.textAlign } : {}),
    ...(params.maxLength !== 'none' ? { maxLength: Number(params.maxLength) } : {}),
    ...(params.autoFocus === 'on' ? { autoFocus: true } : {}),
    ...(on('selectTextOnFocus') && params.selectTextOnFocus === 'on' ? { selectTextOnFocus: true } : {}),
    ...(on('caretHidden') && params.caretHidden === 'on' ? { caretHidden: true } : {}),
    ...(params.colors === 'pink' ? { cursorColor: pink, selectionColor: pink } : {}),
    ...(on('placeholderTextColor') && params.placeholderTextColor === 'pink' ? { placeholderTextColor: pink } : {}),
    ...(params.textStyle === 'large' ? { textStyle: { fontSize: 22, fontWeight: '600' as const } } : {}),
  };
};

/** The field as the code an app writes. */
export const fieldCode = (kind: FieldKind, params: FieldParams) => {
  const name = kind === 'editor' ? 'TextEditor' : 'TextInput';
  const props = Object.entries(fieldProps(kind, params)).map(([key, value]) =>
    typeof value === 'string'
      ? `  ${key}="${value}"`
      : value === true
        ? `  ${key}`
        : `  ${key}={${JSON.stringify(value)}}`,
  );
  return `const text = useNativeState('');\n\n<${name}\n  value={text}\n${props.join('\n')}${props.length ? '\n' : ''}/>`;
};
