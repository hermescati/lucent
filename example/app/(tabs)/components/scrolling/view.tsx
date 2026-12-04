import { FlatList, ScrollView, SectionList } from 'expo-lucent';
import { Stack } from 'expo-lucent/navigation';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import { rowCount, rowSize, scrollParamsOf, scrollPropsOf } from '@/components/scrolling';
import { usePalette } from '@/components/ui';

/**
 * The scroll view the settings make, over rows of a fixed size, each numbered and ruled every 10 points, so a recording
 * reads as offsets. Pages are a screen each. No large title: the bar stays still while the content is measured.
 *
 * A readout near the leading edge shows the offset `onScroll` reports, the last drag or momentum event and the last row
 * tapped, to check the events arrive and that a drag or a touch stopping a fling doesn't tap. It sits clear of the middle
 * and of the trailing edge, where recordings track the content and the scroll indicator.
 */
export default function ScrollViewScreen() {
  const link = useLocalSearchParams<Record<string, string>>();
  const params = scrollParamsOf(link);
  const palette = usePalette();
  const horizontal = params.horizontal === 'on';
  const pages = params.content === 'pages';
  const count = rowCount(params.content);
  // A page is the scroll view's own size, as paging needs.
  const [size, setSize] = useState({ width: 0, height: 0 });
  const page = horizontal ? size.width : size.height;
  const extent = pages ? page : rowSize;
  const [offset, setOffset] = useState(0);
  const [event, setEvent] = useState('—');
  const [tapped, setTapped] = useState('—');
  const axis = horizontal ? 'x' : 'y';
  const row = (index: number) => (
    <Pressable
      key={index}
      onPress={() => setTapped(`row ${index}`)}
      style={[
        horizontal ? styles.column : styles.row,
        pages && (horizontal ? { width: page } : { height: page }),
        { backgroundColor: index % 2 === 0 ? palette.surface : palette.background },
      ]}>
      {/* A tick every 10 points along the leading edge. */}
      {Array.from({ length: Math.floor(extent / 10) }, (_, tick) => (
        <View
          key={tick}
          style={[
            horizontal ? styles.tickX : styles.tickY,
            horizontal ? { left: tick * 10 } : { top: tick * 10 },
            { backgroundColor: palette.secondary },
          ]}
        />
      ))}
      <Text style={[styles.label, { color: palette.text }]}>{index}</Text>
    </Pressable>
  );
  const field =
    params.keyboardDismiss !== 'none' ? (
      <TextInput
        placeholder="Focus to bring up the keyboard"
        placeholderTextColor={palette.secondary}
        style={[styles.input, { color: palette.text, backgroundColor: palette.surface }]}
      />
    ) : null;
  // Every component takes the same props and events.
  const shared = {
    ...scrollPropsOf(params),
    contentInsetAdjustmentBehavior: 'automatic' as const,
    onLayout: (event: LayoutChangeEvent) => setSize(event.nativeEvent.layout),
    scrollEventThrottle: 16,
    onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => setOffset(event.nativeEvent.contentOffset[axis]),
    onScrollBeginDrag: () => setEvent('drag began'),
    onScrollEndDrag: () => setEvent('drag ended'),
    onMomentumScrollBegin: () => setEvent('momentum began'),
    onMomentumScrollEnd: () => setEvent('momentum ended'),
    style: { backgroundColor: palette.background },
  };
  const indices = Array.from({ length: count }, (_, index) => index);
  // A section every 10 rows, its header sticking to the top.
  const sections = Array.from({ length: Math.ceil(count / 10) }, (_, at) => ({
    title: `Section ${at + 1}`,
    data: indices.slice(at * 10, at * 10 + 10),
  }));
  const list =
    params.component === 'flat' ? (
      <FlatList
        key={JSON.stringify(link)}
        {...shared}
        data={indices}
        keyExtractor={String}
        ListHeaderComponent={field ?? undefined}
        renderItem={({ item }) => row(item)}
      />
    ) : params.component === 'section' ? (
      <SectionList
        key={JSON.stringify(link)}
        {...shared}
        sections={sections}
        keyExtractor={String}
        ListHeaderComponent={field ?? undefined}
        renderItem={({ item }) => row(item)}
        renderSectionHeader={({ section }) => (
          <Text style={[styles.header, { color: palette.secondary, backgroundColor: palette.background }]}>
            {section.title}
          </Text>
        )}
      />
    ) : (
      <ScrollView key={JSON.stringify(link)} {...shared}>
        {field}
        {indices.map(row)}
      </ScrollView>
    );
  return (
    <>
      <Stack.Screen options={{ title: 'Scroll View', headerLargeTitle: false }} />
      {list}
      <View pointerEvents="none" style={[styles.readout, { backgroundColor: palette.surface }]}>
        <Text style={[styles.readoutText, { color: palette.text }]}>
          {`${axis} ${offset.toFixed(1)}\n${event}\ntapped ${tapped}`}
        </Text>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  input: { height: 44, margin: 16, paddingHorizontal: 12, borderRadius: 10, fontSize: 17 },
  row: { height: rowSize, justifyContent: 'center', alignItems: 'center' },
  column: { width: rowSize, justifyContent: 'center', alignItems: 'center' },
  tickY: { position: 'absolute', left: 0, width: 12, height: 1 },
  tickX: { position: 'absolute', top: 0, width: 1, height: 12 },
  label: { fontSize: 22, fontWeight: '600', fontVariant: ['tabular-nums'] },
  header: { height: 28, paddingHorizontal: 20, paddingTop: 6, fontSize: 13, fontWeight: '600' },
  readout: { position: 'absolute', top: 124, left: 20, padding: 6, borderRadius: 8, opacity: 0.9 },
  readoutText: { fontSize: 11, lineHeight: 14, fontVariant: ['tabular-nums'] },
});
