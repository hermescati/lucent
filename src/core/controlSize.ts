import { createLucentContext } from '../theme/context';

/** SwiftUI's control sizes. */
export type ControlSize = 'mini' | 'small' | 'regular' | 'large' | 'extraLarge';

/**
 * The size a control takes when it's given none, as SwiftUI's `controlSize` environment: `regular`, or what a container
 * sets for the controls in it (a `ContentUnavailableView`'s actions are small).
 */
export const ControlSizeContext = createLucentContext<ControlSize>('ControlSize', 'regular');
