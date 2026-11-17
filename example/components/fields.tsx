import type { Href } from 'expo-router';

const pink = '#FF375F';

/**
 * The fields story's settings: the four kinds of field, where they sit, and every prop they take, each as a few values
 * to cycle through. They go to the field page as its params.
 */
export const fieldSettings = {
  kind: {
    label: 'Field',
    values: [
      { key: 'text', label: 'TextField' },
      { key: 'secure', label: 'SecureField' },
      { key: 'multiline', label: 'Multiline' },
      { key: 'editor', label: 'TextEditor' },
    ],
  },
  placement: {
    label: 'Placement',
    values: [
      { key: 'form', label: 'Form row' },
      { key: 'standalone', label: 'On its own' },
    ],
  },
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

export const defaultFieldParams = Object.fromEntries(
  Object.entries(fieldSettings).map(([key, setting]) => [key, setting.values[0].key]),
) as FieldParams;

export const fieldHref = (params: FieldParams) => ({ pathname: '/components/fields/field', params }) as unknown as Href;

export const fieldTexts = {
  empty: '',
  short: 'Summer sale',
  long: 'Summer sale for returning customers in Europe, with the new landing page and a daily budget cap',
} as const;

/** The props a field takes from the params: what an app would write. `value` and the handlers are the page's. */
export const fieldProps = (params: FieldParams) => {
  const kind = params.kind;
  const lines = params.numberOfLines === 'none' ? undefined : Number(params.numberOfLines);
  return {
    ...(kind !== 'editor' && params.placeholder === 'on' ? { placeholder: 'Campaign name' } : {}),
    ...(kind === 'secure' ? { secureTextEntry: true } : {}),
    ...(kind === 'multiline' ? { multiline: true } : {}),
    ...(kind === 'multiline' && lines ? { numberOfLines: lines } : {}),
    ...(params.keyboardType !== 'default' ? { keyboardType: params.keyboardType } : {}),
    ...(kind !== 'editor' && params.returnKeyType !== 'default' ? { returnKeyType: params.returnKeyType } : {}),
    ...(params.autoCapitalize !== 'sentences' ? { autoCapitalize: params.autoCapitalize } : {}),
    ...(params.autoCorrect === 'off' ? { autoCorrect: false } : {}),
    ...(kind !== 'editor' && params.autoComplete !== 'none' ? { autoComplete: params.autoComplete } : {}),
    ...(params.editable === 'off' ? { editable: false } : {}),
    ...(params.editable === 'readOnly' ? { readOnly: true } : {}),
    ...(params.textAlign !== 'auto' ? { textAlign: params.textAlign } : {}),
    ...(params.maxLength !== 'none' ? { maxLength: Number(params.maxLength) } : {}),
    ...(params.autoFocus === 'on' ? { autoFocus: true } : {}),
    ...(kind !== 'editor' && params.selectTextOnFocus === 'on' ? { selectTextOnFocus: true } : {}),
    ...(kind !== 'editor' && params.caretHidden === 'on' ? { caretHidden: true } : {}),
    ...(params.colors === 'pink' ? { cursorColor: pink, selectionColor: pink } : {}),
    ...(kind !== 'editor' && params.placeholderTextColor === 'pink' ? { placeholderTextColor: pink } : {}),
    ...(params.textStyle === 'large' ? { textStyle: { fontSize: 22, fontWeight: '600' as const } } : {}),
  };
};

/** The field as the code an app writes. */
export const fieldCode = (params: FieldParams) => {
  const name = params.kind === 'editor' ? 'TextEditor' : 'TextInput';
  const props = Object.entries(fieldProps(params)).map(([key, value]) =>
    typeof value === 'string'
      ? `  ${key}="${value}"`
      : value === true
        ? `  ${key}`
        : `  ${key}={${JSON.stringify(value)}}`,
  );
  return `const text = useNativeState('');\n\n<${name}\n  value={text}\n${props.join('\n')}${props.length ? '\n' : ''}/>`;
};
