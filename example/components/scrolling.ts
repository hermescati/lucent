import type { ScrollViewProps } from 'react-native';

/**
 * The scrolling story's settings: every physics prop `ScrollView` takes on iOS, and the content it scrolls, each as a few
 * values to cycle through. The settings page opens the scroll view they make, as a link with them as its params.
 */
export const scrollSettings = {
  component: {
    label: 'Component',
    values: [
      { key: 'scroll', label: 'ScrollView' },
      { key: 'flat', label: 'FlatList' },
      { key: 'section', label: 'SectionList' },
    ],
  },
  content: {
    label: 'Content',
    values: [
      { key: 'long', label: '100 rows' },
      { key: 'huge', label: '1,000 rows' },
      { key: 'short', label: '5 rows (fits)' },
      { key: 'pages', label: '10 pages' },
    ],
  },
  horizontal: {
    label: 'horizontal',
    values: [
      { key: 'off', label: 'false' },
      { key: 'on', label: 'true' },
    ],
  },
  bounces: {
    label: 'bounces',
    values: [
      { key: 'on', label: 'true' },
      { key: 'off', label: 'false' },
    ],
  },
  alwaysBounce: {
    label: 'alwaysBounceVertical',
    values: [
      { key: 'default', label: 'Default' },
      { key: 'on', label: 'true' },
      { key: 'off', label: 'false' },
    ],
  },
  decelerationRate: {
    label: 'decelerationRate',
    values: [
      { key: 'normal', label: 'normal' },
      { key: 'fast', label: 'fast' },
    ],
  },
  pagingEnabled: {
    label: 'pagingEnabled',
    values: [
      { key: 'off', label: 'false' },
      { key: 'on', label: 'true' },
    ],
  },
  snapToInterval: {
    label: 'snapToInterval',
    values: [
      { key: 'off', label: 'None' },
      { key: 'row', label: 'One row (60)' },
      { key: 'rows', label: 'Three rows (180)' },
    ],
  },
  snapToOffsets: {
    label: 'snapToOffsets',
    values: [
      { key: 'off', label: 'None' },
      { key: 'some', label: '0, 600, 1500, 3000' },
    ],
  },
  snapToAlignment: {
    label: 'snapToAlignment',
    values: [
      { key: 'start', label: 'start' },
      { key: 'center', label: 'center' },
      { key: 'end', label: 'end' },
    ],
  },
  snapToStart: {
    label: 'snapToStart',
    values: [
      { key: 'on', label: 'true' },
      { key: 'off', label: 'false' },
    ],
  },
  snapToEnd: {
    label: 'snapToEnd',
    values: [
      { key: 'on', label: 'true' },
      { key: 'off', label: 'false' },
    ],
  },
  disableIntervalMomentum: {
    label: 'disableIntervalMomentum',
    values: [
      { key: 'off', label: 'false' },
      { key: 'on', label: 'true' },
    ],
  },
  indicator: {
    label: 'indicatorStyle',
    values: [
      { key: 'default', label: 'default' },
      { key: 'black', label: 'black' },
      { key: 'white', label: 'white' },
      { key: 'hidden', label: 'Hidden' },
    ],
  },
  contentInset: {
    label: 'contentInset',
    values: [
      { key: 'off', label: 'None' },
      { key: 'on', label: '40 top and bottom' },
    ],
  },
  directionalLock: {
    label: 'directionalLockEnabled',
    values: [
      { key: 'off', label: 'false' },
      { key: 'on', label: 'true' },
    ],
  },
  keyboardDismiss: {
    label: 'keyboardDismissMode',
    values: [
      { key: 'none', label: 'none' },
      { key: 'on-drag', label: 'on-drag' },
      { key: 'interactive', label: 'interactive' },
    ],
  },
  scrollsToTop: {
    label: 'scrollsToTop',
    values: [
      { key: 'on', label: 'true' },
      { key: 'off', label: 'false' },
    ],
  },
} as const;

export type ScrollSettingKey = keyof typeof scrollSettings;
export type ScrollParams = { [K in ScrollSettingKey]: string };

export const defaultScrollParams = Object.fromEntries(
  Object.entries(scrollSettings).map(([key, setting]) => [key, setting.values[0].key]),
) as ScrollParams;

/** The params a link carries, with anything it leaves out at its default. */
export const scrollParamsOf = (link: Partial<Record<string, string>>): ScrollParams => ({
  ...defaultScrollParams,
  ...(Object.fromEntries(Object.entries(link).filter(([key]) => key in scrollSettings)) as Partial<ScrollParams>),
});

/** The physics props the settings describe. */
export const scrollPropsOf = (params: ScrollParams): ScrollViewProps => {
  const props: { -readonly [K in keyof ScrollViewProps]: ScrollViewProps[K] } = {};
  const horizontal = params.horizontal === 'on';
  if (horizontal) props.horizontal = true;
  if (params.bounces === 'off') props.bounces = false;
  if (params.alwaysBounce !== 'default') {
    props[horizontal ? 'alwaysBounceHorizontal' : 'alwaysBounceVertical'] = params.alwaysBounce === 'on';
  }
  if (params.decelerationRate === 'fast') props.decelerationRate = 'fast';
  if (params.pagingEnabled === 'on') props.pagingEnabled = true;
  if (params.snapToInterval !== 'off') props.snapToInterval = params.snapToInterval === 'rows' ? rowSize * 3 : rowSize;
  if (params.snapToOffsets === 'some') props.snapToOffsets = [0, 600, 1500, 3000];
  if (params.snapToAlignment !== 'start') {
    props.snapToAlignment = params.snapToAlignment as ScrollViewProps['snapToAlignment'];
  }
  if (params.snapToStart === 'off') props.snapToStart = false;
  if (params.snapToEnd === 'off') props.snapToEnd = false;
  if (params.disableIntervalMomentum === 'on') props.disableIntervalMomentum = true;
  if (params.indicator === 'hidden') {
    props[horizontal ? 'showsHorizontalScrollIndicator' : 'showsVerticalScrollIndicator'] = false;
  } else if (params.indicator !== 'default') {
    props.indicatorStyle = params.indicator as ScrollViewProps['indicatorStyle'];
  }
  if (params.contentInset === 'on') {
    props.contentInset = horizontal ? { left: 40, right: 40 } : { top: 40, bottom: 40 };
  }
  if (params.directionalLock === 'on') props.directionalLockEnabled = true;
  if (params.keyboardDismiss !== 'none') {
    props.keyboardDismissMode = params.keyboardDismiss as ScrollViewProps['keyboardDismissMode'];
  }
  if (params.scrollsToTop === 'off') props.scrollsToTop = false;
  return props;
};

/** The JSX an app would write for these settings. */
export const scrollCode = (params: ScrollParams) => {
  const props = scrollPropsOf(params);
  const lines = Object.entries(props).map(([key, value]) =>
    typeof value === 'string'
      ? `  ${key}="${value}"`
      : value === true
        ? `  ${key}`
        : `  ${key}={${JSON.stringify(value)}}`,
  );
  return lines.length === 0 ? '<ScrollView>…</ScrollView>' : `<ScrollView\n${lines.join('\n')}>\n  …\n</ScrollView>`;
};

/** Each row's height (or width, sideways), in points: offsets read off a recording as rows. */
export const rowSize = 60;

export const rowCount = (content: string) =>
  content === 'short' ? 5 : content === 'pages' ? 10 : content === 'huge' ? 1000 : 100;
