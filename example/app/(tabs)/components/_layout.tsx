import { Stack } from 'expo-lucent/navigation';
import { Pressable, StyleSheet, Text } from 'react-native';

import { useSettings } from '@/components/settings';
import { sheetOptions, type SheetParams } from '@/components/sheets';
import { useStackOptions } from '@/components/ui';

// The sheet story's footer: a button pinned to the sheet's bottom.
const SheetFooter = () => {
  const { tint } = useSettings();
  return (
    <Pressable accessibilityRole="button" style={[styles.footer, { backgroundColor: tint }]}>
      <Text style={styles.footerLabel}>Apply</Text>
    </Pressable>
  );
};

export default function TabStack() {
  return (
    <Stack screenOptions={useStackOptions()}>
      <Stack.Screen
        name="sheets/sheet"
        options={({ route }) => {
          const params = (route.params ?? {}) as Partial<SheetParams>;
          return {
            ...sheetOptions(params),
            ...(params.footer === 'on' ? { unstable_sheetFooter: () => <SheetFooter /> } : {}),
          };
        }}
      />
    </Stack>
  );
}

const styles = StyleSheet.create({
  footer: {
    margin: 16,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerLabel: { color: '#FFFFFF', fontSize: 17, fontWeight: '600' },
});
