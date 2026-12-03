import { Button, type ContentUnavailableViewProps } from 'expo-lucent';

/**
 * The content unavailable story's settings: every prop `ContentUnavailableView` takes, each as a few values to cycle
 * through, and where the view is shown. The page shows the JSX an app would write; its preview shows the view.
 */
export const unavailableSettings = {
  title: {
    label: 'title',
    values: [
      { key: 'short', label: 'No Campaigns' },
      { key: 'long', label: 'Long' },
      { key: 'none', label: 'None' },
    ],
  },
  symbol: {
    label: 'sf / md',
    values: [
      { key: 'tray', label: 'tray / inbox' },
      { key: 'chart', label: 'chart.bar / bar_chart' },
      { key: 'wifi', label: 'wifi.slash / wifi_off' },
      { key: 'none', label: 'None' },
    ],
  },
  description: {
    label: 'description',
    values: [
      { key: 'short', label: 'Short' },
      { key: 'long', label: 'Long' },
      { key: 'none', label: 'None' },
    ],
  },
  actions: {
    label: 'actions',
    values: [
      { key: 'none', label: 'None' },
      { key: 'text', label: 'Text button' },
      { key: 'filled', label: 'Filled button' },
      { key: 'two', label: 'Two buttons' },
    ],
  },
  search: {
    label: 'search',
    values: [
      { key: 'off', label: 'Off' },
      { key: 'on', label: 'true' },
      { key: 'text', label: '"Running shoes"' },
    ],
  },
  behind: {
    label: 'Behind it',
    values: [
      { key: 'page', label: 'The page' },
      { key: 'grouped', label: 'A grouped list' },
    ],
  },
} as const;

export type UnavailableSettingKey = keyof typeof unavailableSettings;
export type UnavailableParams = { [K in UnavailableSettingKey]: string };

export const defaultUnavailableParams = Object.fromEntries(
  Object.entries(unavailableSettings).map(([key, setting]) => [key, setting.values[0].key]),
) as UnavailableParams;

const titles: Record<string, string | undefined> = {
  short: 'No Campaigns',
  long: 'No Campaigns Match the Filters You’ve Chosen',
  none: undefined,
};
const symbols: Record<string, Pick<ContentUnavailableViewProps, 'sf' | 'md'> | undefined> = {
  tray: { sf: 'tray', md: 'inbox' },
  chart: { sf: 'chart.bar', md: 'bar_chart' },
  wifi: { sf: 'wifi.slash', md: 'wifi_off' },
  none: undefined,
};
const descriptions: Record<string, string | undefined> = {
  short: 'Campaigns you create appear here.',
  long: 'Campaigns you create, and the ones your team shares with you, appear here with their spend, clicks and conversions for the dates you pick.',
  none: undefined,
};

const none = () => {};

/** The props the settings describe. */
export const unavailablePropsOf = (params: UnavailableParams): ContentUnavailableViewProps => {
  const props: ContentUnavailableViewProps = {};
  const title = titles[params.title];
  if (title) props.title = title;
  Object.assign(props, symbols[params.symbol]);
  const description = descriptions[params.description];
  if (description) props.description = description;
  if (params.actions === 'text') props.actions = <Button variant="borderless" label="Create Campaign" onPress={none} />;
  if (params.actions === 'filled') props.actions = <Button label="Create Campaign" onPress={none} />;
  if (params.actions === 'two') {
    props.actions = (
      <>
        <Button label="Create Campaign" onPress={none} />
        <Button variant="borderless" label="Clear Filters" onPress={none} />
      </>
    );
  }
  if (params.search === 'on') props.search = true;
  if (params.search === 'text') props.search = 'Running shoes';
  return props;
};

/** The JSX an app would write for these settings. */
export const unavailableCode = (params: UnavailableParams) => {
  const lines = ['<ContentUnavailableView'];
  if (params.search === 'on') lines.push('  search');
  else if (params.search === 'text') lines.push('  search="Running shoes"');
  const title = titles[params.title];
  if (title) lines.push(`  title="${title}"`);
  const symbol = symbols[params.symbol];
  if (symbol) lines.push(`  sf="${symbol.sf}"`, `  md="${symbol.md}"`);
  const description = descriptions[params.description];
  if (description) lines.push(`  description="${description}"`);
  if (params.actions === 'text')
    lines.push('  actions={<Button variant="borderless" label="Create Campaign" onPress={create} />}');
  if (params.actions === 'filled') lines.push('  actions={<Button label="Create Campaign" onPress={create} />}');
  if (params.actions === 'two') {
    lines.push(
      '  actions={',
      '    <>',
      '      <Button label="Create Campaign" onPress={create} />',
      '      <Button variant="borderless" label="Clear Filters" onPress={clear} />',
      '    </>',
      '  }',
    );
  }
  lines.push('/>');
  return lines.join('\n');
};

/** The settings as a link's query, for the preview page and for opening a setup directly. */
export const unavailableQuery = (params: UnavailableParams) =>
  new URLSearchParams(
    Object.entries(params).filter(([key, value]) => value !== defaultUnavailableParams[key as UnavailableSettingKey]),
  ).toString();
