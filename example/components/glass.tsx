import type { GlassViewProps } from 'expo-lucent';
import type { ViewStyle } from 'react-native';

/**
 * The glass story's settings: every prop `GlassView` and `GlassContainer` take, the shapes and sizes iOS draws its
 * glass at (a 48pt button capsule, a card, a panel), what sits on the glass and what's behind it. The page shows the
 * glass they make and the JSX an app would write.
 */
export const glassSettings = {
  component: {
    label: 'Component',
    values: [
      { key: 'view', label: 'GlassView' },
      { key: 'container', label: 'GlassContainer' },
    ],
  },
  glassEffectStyle: {
    label: 'glassEffectStyle',
    values: [
      { key: 'regular', label: 'regular' },
      { key: 'clear', label: 'clear' },
      { key: 'none', label: 'none' },
    ],
  },
  // Which way tapping glassEffectStyle steps, so every change between two styles can be animated and recorded.
  styleStep: {
    label: 'glassEffectStyle steps',
    values: [
      { key: 'forward', label: 'regular → clear → none' },
      { key: 'back', label: 'none → clear → regular' },
    ],
  },
  animate: {
    label: 'animate (style change)',
    values: [
      { key: 'off', label: 'false' },
      { key: 'on', label: 'true' },
      { key: 'slow', label: 'true, 1s' },
    ],
  },
  tintColor: {
    label: 'tintColor',
    values: [
      { key: 'none', label: 'None' },
      { key: 'blue', label: '#007AFF' },
      { key: 'orange', label: '#FF9500' },
      { key: 'half', label: 'rgba(255, 59, 48, 0.5)' },
    ],
  },
  isInteractive: {
    label: 'isInteractive',
    values: [
      { key: 'off', label: 'false' },
      { key: 'on', label: 'true' },
    ],
  },
  colorScheme: {
    label: 'colorScheme',
    values: [
      { key: 'auto', label: 'auto' },
      { key: 'light', label: 'light' },
      { key: 'dark', label: 'dark' },
    ],
  },
  shape: {
    label: 'Shape',
    values: [
      { key: 'capsule', label: 'Capsule, 48 tall' },
      { key: 'circle', label: 'Circle, 48' },
      { key: 'card', label: 'Card, 200 × 140, 34' },
      { key: 'panel', label: 'Panel, 320 × 200, 34' },
      { key: 'corners', label: 'Top corners 34, bottom 8' },
      { key: 'start', label: 'Start corners 34, end 8' },
    ],
  },
  borderCurve: {
    label: 'borderCurve',
    values: [
      { key: 'circular', label: 'circular' },
      { key: 'continuous', label: 'continuous' },
    ],
  },
  content: {
    label: 'Content',
    values: [
      { key: 'none', label: 'Nothing' },
      { key: 'label', label: 'Label' },
    ],
  },
  spacing: {
    label: 'spacing (container)',
    values: [
      { key: '0', label: '0' },
      { key: '20', label: '20' },
      { key: '40', label: '40' },
    ],
  },
  gap: {
    label: 'Gap between shapes (container)',
    values: [
      { key: '8', label: '8' },
      { key: '24', label: '24' },
      { key: '60', label: '60' },
    ],
  },
  backdrop: {
    label: 'GlassBackdrop',
    values: [
      { key: 'wrapped', label: 'Around the stage' },
      { key: 'none', label: 'None (the root backdrop)' },
    ],
  },
} as const;

export type GlassSettingKey = keyof typeof glassSettings;
export type GlassParams = { [K in GlassSettingKey]: string };

const containerOnly: GlassSettingKey[] = ['spacing', 'gap'];

/** The settings that apply with the others as they are: spacing and gap only for a container. */
export const glassKeysFor = (params: GlassParams) =>
  (Object.keys(glassSettings) as GlassSettingKey[]).filter(
    (key) => params.component === 'container' || !containerOnly.includes(key),
  );

export const defaultGlassParams = Object.fromEntries(
  Object.entries(glassSettings).map(([key, setting]) => [key, setting.values[0].key]),
) as GlassParams;

const tints: Record<string, string | undefined> = {
  none: undefined,
  blue: '#007AFF',
  orange: '#FF9500',
  half: 'rgba(255, 59, 48, 0.5)',
};

/** The shape's size and corners, as an app styles a GlassView. */
export const glassShapeOf = (params: GlassParams): ViewStyle => {
  const curve = params.borderCurve === 'continuous' ? { borderCurve: 'continuous' as const } : null;
  switch (params.shape) {
    case 'circle':
      return { width: 48, height: 48, borderRadius: 24, ...curve };
    case 'card':
      return { width: 200, height: 140, borderRadius: 34, ...curve };
    case 'panel':
      return { width: 320, height: 200, borderRadius: 34, ...curve };
    case 'corners':
      return {
        width: 200,
        height: 140,
        borderTopLeftRadius: 34,
        borderTopRightRadius: 34,
        borderBottomLeftRadius: 8,
        borderBottomRightRadius: 8,
        ...curve,
      };
    case 'start':
      // Start and end swap sides right to left.
      return {
        width: 200,
        height: 140,
        borderTopStartRadius: 34,
        borderBottomStartRadius: 34,
        borderTopEndRadius: 8,
        borderBottomEndRadius: 8,
        ...curve,
      };
    default:
      return { width: 120, height: 48, borderRadius: 24, ...curve };
  }
};

/** The GlassView props the settings describe, its style left to the page. */
export const glassPropsOf = (params: GlassParams): Omit<GlassViewProps, 'style' | 'children'> => {
  const props: Omit<GlassViewProps, 'style' | 'children'> = {};
  const style = params.glassEffectStyle as 'regular' | 'clear' | 'none';
  if (params.animate === 'off') {
    if (style !== 'regular') props.glassEffectStyle = style;
  } else {
    props.glassEffectStyle = { style, animate: true, ...(params.animate === 'slow' ? { animationDuration: 1 } : null) };
  }
  const tint = tints[params.tintColor];
  if (tint) props.tintColor = tint;
  if (params.isInteractive === 'on') props.isInteractive = true;
  if (params.colorScheme !== 'auto') props.colorScheme = params.colorScheme as GlassViewProps['colorScheme'];
  return props;
};

// A value as an app writes it.
const literal = (value: unknown): string =>
  value !== null && typeof value === 'object'
    ? `{ ${Object.entries(value)
        .map(([key, inner]) => `${key}: ${literal(inner)}`)
        .join(', ')} }`
    : typeof value === 'string'
      ? `'${value}'`
      : String(value);

const propLines = (props: object, indent: string) =>
  Object.entries(props).map(([name, value]) =>
    typeof value === 'string'
      ? `${indent}${name}="${value}"`
      : value === true
        ? `${indent}${name}`
        : `${indent}${name}={${literal(value)}}`,
  );

/** The settings as the JSX an app writes. */
export const glassCode = (params: GlassParams) => {
  const props = { ...glassPropsOf(params), style: glassShapeOf(params) };
  const inner = params.content === 'label' ? 'Liquid Glass' : null;
  const view = (indent: string) =>
    [
      `${indent}<GlassView`,
      ...propLines(props, `${indent}  `),
      inner ? `${indent}>` : `${indent}/>`,
      ...(inner ? [`${indent}  <Text>${inner}</Text>`, `${indent}</GlassView>`] : []),
    ].join('\n');
  if (params.component !== 'container') return view('');
  return [
    `<GlassContainer spacing={${params.spacing}} style={{ flexDirection: 'row', gap: ${params.gap} }}>`,
    view('  '),
    view('  '),
    '</GlassContainer>',
  ].join('\n');
};
