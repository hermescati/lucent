import type { Href } from 'expo-router';

import type { Group, Story } from './types';

/** Every story, in catalogue order. To add a component, write its story file and list it here. */
export const stories: Story[] = [];

export const findStory = (slug: string) => stories.find((story) => story.slug === slug);

/**
 * The stories listed in the catalogue and search. The rest are left out until their components are redone, each story
 * rewritten with its component and listed here again; their links still open them.
 */
const listed: Story[] = [];

export interface Entry {
  name: string;
  summary: string;
  href: Href;
  group: Group;
}

/** Components whose demo is a whole screen rather than a story. */
const screens: Entry[] = [
  {
    name: 'Navigation Bar',
    summary: 'Stack: every look of the iOS 26 bar, and how to get it',
    href: '/components/navigation-bar',
    group: 'navigation',
  },
  {
    name: 'Toolbar',
    summary: 'Stack.Toolbar: glass buttons floating at the bottom',
    href: '/components/toolbar',
    group: 'navigation',
  },
  {
    name: 'Lists',
    summary: 'List, ListItem and FieldGroup: settings, pickers, swipe actions and pull to refresh',
    href: '/components/lists',
    group: 'views',
  },
  {
    name: 'Text Fields',
    summary: 'TextInput and TextEditor: text, secure and multiline fields, in a form or on their own',
    href: '/components/fields',
    group: 'controls',
  },
  {
    name: 'Buttons',
    summary: 'Button: filled, outlined, text, borderless and glass, with roles, sizes, shapes and loading',
    href: '/components/buttons',
    group: 'controls',
  },
  {
    name: 'Segmented Controls',
    summary: 'SegmentedControl: tap or drag the thumb, with sizes, symbols, tint and appearance',
    href: '/components/segmented-controls',
    group: 'controls',
  },
  {
    name: 'Sliders',
    summary: 'Slider: drag the thumb, with value icons, ticks, a neutral value, limits and a thumbless style',
    href: '/components/sliders',
    group: 'controls',
  },
  {
    name: 'Steppers',
    summary: 'Stepper: minus and plus, with a label, decimals and steps of your own',
    href: '/components/steppers',
    group: 'controls',
  },
  {
    name: 'Switches',
    summary: 'Switch: SwiftUI’s toggle, as a switch with a glass thumb or a button that stays on',
    href: '/components/switches',
    group: 'controls',
  },
  {
    name: 'Alerts',
    summary: "React Native's Alert.alert and Alert.prompt: title, message, buttons and a text field",
    href: '/components/alerts',
    group: 'controls',
  },
  {
    name: 'Sheets',
    summary: 'Stack screens presented as sheets: detents, grabber, dimming and swipe to dismiss',
    href: '/components/sheets',
    group: 'navigation',
  },
  {
    name: 'Scrolling',
    summary: 'ScrollView: iOS’s fling, rubber band, paging and scroll indicator, on Android too',
    href: '/components/scrolling',
    group: 'views',
  },
  {
    name: 'Progress Views',
    summary: 'ProgressView: a bar, a ring or a spinner, with labels, a total and progress that runs on a timer',
    href: '/components/progress-views',
    group: 'views',
  },
  {
    name: 'Content Unavailable',
    summary: 'ContentUnavailableView: an empty state with a symbol, a title, what to do and search’s “No Results”',
    href: '/components/content-unavailable',
    group: 'views',
  },
  {
    name: 'Glass',
    summary: 'GlassView and GlassContainer: the Liquid Glass material, at every size and over any backdrop',
    href: '/components/glass',
    group: 'materials',
  },
  {
    name: 'Tab Bar',
    summary: 'NativeTabs: the floating glass bar this app runs in',
    href: '/components/tab-bar',
    group: 'navigation',
  },
];

/** Every entry, in no particular order: what search looks through. */
export const entries: Entry[] = [
  ...listed.map((story) => ({
    name: story.name,
    summary: story.summary,
    href: `/components/${story.slug}` as Href,
    group: story.group,
  })),
  ...screens,
];

const groups: { group: Group; title: string }[] = [
  { group: 'navigation', title: 'Navigation' },
  { group: 'controls', title: 'Controls' },
  { group: 'views', title: 'Views' },
  { group: 'materials', title: 'Materials' },
];

/** The catalogue's sections, in order, each with its entries; a section with none isn't shown. */
export const catalogue = groups
  .map(({ group, title }) => ({ title, entries: entries.filter((entry) => entry.group === group) }))
  .filter(({ entries }) => entries.length > 0);
