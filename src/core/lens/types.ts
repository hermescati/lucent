import type { ReactNode } from 'react';
import type { SharedValue } from 'react-native-reanimated';

import type { LensState } from './useLens';
import type { GlassMaterial } from '../glass/presets';

interface Size {
  width: number;
  height: number;
}

export type LensBend = 'pull' | 'bulge' | 'both';

export interface LensProps {
  lens: LensState;
  /** Multiplies the resting thumb's opacity (a fade the owner drives, e.g. under Reduce Motion). */
  thumbOpacity?: SharedValue<number>;
  continuous?: boolean;
  thumb: Size;
  glass: Size;
  centerY: number;
  color: string;
  variant?: 'knob' | 'thumb';
  bend?: LensBend;
  tune?: Partial<GlassMaterial>;
  frostTune?: Partial<GlassMaterial>;
  hazeRadius?: number;
  hazeInset?: number;
  hazeFlatten?: number;
  frostAlpha?: number;
  solidLead?: number;
  hazeMagnify?: number;
  hazeMagnifyY?: number;
  hazeBlurLead?: number;
  landGlass?: boolean;
  /**
   * No lens: the thumb keeps its resting shape and follows `lens.x` as it is, past the ends too (iOS 27.2's slider
   * under Reduce Motion, and drawn solid).
   */
  plain?: boolean;
  /** `lens.x` is measured from the leading edge (the right in right-to-left), not from the left. */
  fromStart?: boolean;
  children?: ReactNode;
}
