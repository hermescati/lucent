import { Host, RNHostView } from '@expo/ui/swift-ui';
import { requireNativeView } from 'expo';
import type { ComponentType, ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { content } from './tokens';
import type { ContentUnavailableViewProps } from './types';
import { ControlSizeContext } from '../../core/controlSize';

interface NativeProps {
  title: string;
  systemImage: string;
  details: string;
  search: boolean;
  searchText?: string;
  children?: ReactNode;
}

// Lucent's SwiftUI view: `@expo/ui`'s with the search variant (ios/LucentContentUnavailableView.swift).
const NativeContentUnavailableView = requireNativeView(
  'Lucent',
  'LucentContentUnavailableView',
) as ComponentType<NativeProps>;

export const ContentUnavailableView = ({
  title,
  sf,
  description,
  actions,
  search,
  testID,
  style,
}: ContentUnavailableViewProps) => (
  <Host style={[styles.fill, style]} testID={testID}>
    <NativeContentUnavailableView
      title={title ?? ''}
      systemImage={sf ?? ''}
      details={description ?? ''}
      search={search !== undefined && search !== false}
      searchText={typeof search === 'string' ? search : undefined}>
      {/* The actions, its only children: React Native views, such as Lucent's `Button`, hosted in SwiftUI's layout. */}
      {actions && !search ? (
        <RNHostView matchContents>
          {/* Small and stacked, as SwiftUI's own buttons are there. */}
          <ControlSizeContext.Provider value="small">
            <View style={styles.actions}>{actions}</View>
          </ControlSizeContext.Provider>
        </RNHostView>
      ) : null}
    </NativeContentUnavailableView>
  </Host>
);

const styles = StyleSheet.create({
  fill: { flex: 1, alignSelf: 'stretch' },
  actions: { alignItems: 'center', gap: content.actionGap },
});
