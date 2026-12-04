import type { Ref } from 'react';
import {
  FlatList as NativeFlatList,
  SectionList as NativeSectionList,
  type FlatListProps,
  type ScrollViewProps,
  type SectionListProps,
} from 'react-native';

import { ScrollView } from './ScrollView';

// The lists' scroll view: Lucent's, with iOS's physics, and in a Stack or NativeTabs the screen's own. The list hands it
// its ref and every scroll prop.
const renderScroll = (props: ScrollViewProps) => <ScrollView {...props} />;

/**
 * React Native's FlatList with iOS's scroll physics on Android: its rows still virtualized by React Native, its scroll
 * view Lucent's `ScrollView`. A `renderScrollComponent` of the app's own takes its place.
 */
export const FlatList = <ItemT,>({
  ref,
  renderScrollComponent,
  ...props
}: FlatListProps<ItemT> & { ref?: Ref<NativeFlatList<ItemT>> }) => (
  <NativeFlatList ref={ref} {...props} renderScrollComponent={renderScrollComponent ?? renderScroll} />
);

/**
 * React Native's SectionList with iOS's scroll physics on Android, its section headers sticking to the top as they do on
 * iOS (React Native sticks them on iOS only, unless `stickySectionHeadersEnabled` says otherwise).
 */
// React Native's default section type, which it doesn't export.
export const SectionList = <ItemT, SectionT = Record<string, unknown>>({
  ref,
  renderScrollComponent,
  stickySectionHeadersEnabled,
  ...props
}: SectionListProps<ItemT, SectionT> & { ref?: Ref<NativeSectionList<ItemT, SectionT>> }) => (
  <NativeSectionList
    ref={ref}
    {...props}
    stickySectionHeadersEnabled={stickySectionHeadersEnabled ?? true}
    renderScrollComponent={renderScrollComponent ?? renderScroll}
  />
);
