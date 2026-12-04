import { ScrollView } from 'expo-lucent';
import { Stack } from 'expo-lucent/navigation';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { rowCount, rowSize, scrollParamsOf, scrollPropsOf } from '@/components/scrolling';
import { usePalette } from '@/components/ui';

/**
 * The scroll view the settings make, over rows of a fixed size, each numbered and ruled every 10 points, so a recording
 * reads as offsets. Pages are a screen each. No large title: the bar stays still while the content is measured.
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
  return (
    <>
      <Stack.Screen options={{ title: 'Scroll View', headerLargeTitle: false }} />
      <ScrollView
        key={JSON.stringify(link)}
        {...scrollPropsOf(params)}
        contentInsetAdjustmentBehavior="automatic"
        onLayout={(event) => setSize(event.nativeEvent.layout)}
        style={{ backgroundColor: palette.background }}>
        {params.keyboardDismiss !== 'none' ? (
          <TextInput
            placeholder="Focus to bring up the keyboard"
            placeholderTextColor={palette.secondary}
            style={[styles.input, { color: palette.text, backgroundColor: palette.surface }]}
          />
        ) : null}
        {Array.from({ length: count }, (_, index) => (
          <View
            key={index}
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
          </View>
        ))}
      </ScrollView>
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
});
