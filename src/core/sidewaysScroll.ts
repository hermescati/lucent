import type { AnimatedRef } from 'react-native-reanimated';

import { createLucentContext } from '../theme/context';

/**
 * Horizontal scroll views on a stack's screens, which the swipe back stays out of: a sideways drag that starts on one
 * is the scroll view's, as on iOS, even at its start (where it rubber-bands). Registering returns its removal.
 */
export type SidewaysScrollRegister = (ref: AnimatedRef<never>) => () => void;

export const SidewaysScrollContext = createLucentContext<SidewaysScrollRegister | null>('SidewaysScroll', null);
