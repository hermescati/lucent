import type { usePanGesture } from 'react-native-gesture-handler';
import type { SharedValue } from 'react-native-reanimated';

import { createLucentContext } from '../theme/context';

/**
 * A sheet's hold on the scroll view inside it, as UIKit's sheet has on its content's: the sheet's drag runs alongside
 * the scroll view's, the scroll view says how far it has scrolled and whether it can, and while the sheet moves (or
 * waits below its largest detent to expand), the content holds still at its top.
 */
export interface SheetScroll {
  pan: ReturnType<typeof usePanGesture>;
  scrollY: SharedValue<number>;
  scrollable: SharedValue<boolean>;
  pinned: SharedValue<boolean>;
  // A sheet that fits its content takes the content's height from it.
  reportHeight?: (height: number) => void;
}

export const SheetScrollContext = createLucentContext<SheetScroll | null>('SheetScroll', null);
