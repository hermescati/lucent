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
  // Whether a finger is on the sheet: a scroll without one is a mouse wheel's.
  touched: SharedValue<boolean>;
  // A wheel turned on the held content: the sheet expands, as iOS's does.
  wheel: () => void;
  // The scroll view's share of a drag it has with the sheet (ScrollPhysicsView's `onSheetDrag`, a Reanimated event
  // handler), and how far (dp) the sheet can rise from its detent before the content takes the drag.
  drag: unknown;
  room: number;
  // A sheet that fits its content takes the content's height from it.
  reportHeight?: (height: number) => void;
}

export const SheetScrollContext = createLucentContext<SheetScroll | null>('SheetScroll', null);

/** Set by a scroll view's owner that already wraps it in a native gesture running alongside the sheet's (a `List`). */
export const ScrollGestureOwnedContext = createLucentContext<boolean>('ScrollGestureOwned', false);
