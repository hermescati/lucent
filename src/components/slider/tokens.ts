import type { GlassMaterial } from '../../core/glass/presets';

// iOS 27.2's slider (iPhone 18 Pro Max simulator), in points.
export const sliderMetrics = {
  // The slider's own height, at every text size; the track is centred in it.
  height: 31,
  track: 6,
  // `thumb: 'hidden'` (iOS 26's thumbless style, a media scrubber) draws a thicker track.
  thumblessTrack: 7,
  // The resting thumb: a white capsule that stays within the track's ends.
  thumb: { width: 37, height: 24 },
  thumbDrop: 0.5,
  // Held, it turns into a clear glass lens ×1.57 its size, centred on it.
  glass: { width: 58, height: 38 },
  // A drag grabs the thumb only when it starts this close to its sides (and anywhere in the slider's height).
  grabSlop: 4,
  // Ticks: dots this wide, centred this far below the track's centre, over the thumb's travel.
  tick: { size: 3, below: 8.5 },
  // The value icons: SF Symbols at the body text style, `inset` in from the ends and `gap` from the track (their ink).
  icon: { inset: 2, gap: 10, scale: 1.15 },
  // In a list, the row around it: a slider with plain icons sits in a 45.3pt row.
  rowPadding: 7.2,
  disabledOpacity: 0.5,
  accessibilitySteps: 10,
} as const;

export const sliderMotion = {
  lens: {
    glide: true,
    holdAfterRelease: 0,
    settleWithin: 60,
    solidAt: 0.45,
    shrink: { duration: 950, dampingRatio: 0.65 },
    whiten: { duration: 300, dampingRatio: 1 },
    stretchMax: 0.19,
    carry: 0.3,
    squash: 1.7,
    wobble: { period: 0.85, damping: 0.75 },
    landKick: 0.0032,
    landSpring: { period: 0.7, damping: 0.9 },
  },
} as const;

export const lensSlider: GlassMaterial = { rimPull: 9, rimPullBand: 5.8 };
