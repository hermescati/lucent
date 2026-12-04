import { setToolsButtonVisible } from 'expo-dev-client';
import { Stack } from 'expo-lucent/navigation';

import { useCompareDriver } from '@/compare/useCompareDriver';
import { PlaygroundProvider } from '@/components/settings';

// The dev client's floating Tools button sits over the app wherever it was last dropped, over bars and titles and in the
// screenshots measured against iOS. The dev menu still opens with a shake, or `adb shell input keyevent 82`.
if (__DEV__) setToolsButtonVisible(false);

export default function RootLayout() {
  useCompareDriver();
  // Lucent's stack, so a story outside the tabs slides in and swipes back as on iOS, as every other screen does.
  return (
    <PlaygroundProvider>
      <Stack screenOptions={{ headerShown: false }} />
    </PlaygroundProvider>
  );
}
