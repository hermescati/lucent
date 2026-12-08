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
  // Android's 48dp touch target: the 31pt slider reaches 8.5 above and below (the thumb still grabs only near it).
  hitSlop: { top: 8.5, bottom: 8.5 },
  // Ticks: dots this wide, centred this far below the track's centre, over the thumb's travel.
  tick: { size: 3, below: 8.5 },
  // The value icons: SF Symbols at the body text style, `inset` in from the ends and `gap` from the track (their ink).
  icon: { inset: 2, gap: 10, scale: 1.15 },
  // In a list, the row around it: a slider with plain icons sits in a 45.3pt row.
  rowPadding: 7.2,
  disabledOpacity: 0.5,
  accessibilitySteps: 10,
} as const;

// iOS 27.2's slider motion, fitted to simulator recordings: springs as ω (rad/s) and ζ, written as stiffness ω² and
// damping 2ζω; the lens's edge springs take ω directly.
export const sliderMotion = {
  lens: {
    // Pressed, the thumb lifts into the lens at once (ω 38, ζ 0.62), its white fading a little ahead of it.
    pressDelay: 0,
    pressSpring: { stiffness: 38 ** 2, damping: 2 * 0.62 * 38, mass: 1 },
    // Let go, it shrinks back where it is (ω 11.5, ζ 0.72: a 3% dip), whitening just behind the shrink.
    slideAt: 0,
    holdAfterRelease: 0,
    arriveWithin: 30,
    releaseShrink: { stiffness: 11.5 ** 2, damping: 2 * 0.72 * 11.5, mass: 1 },
    solidAt: 0.5,
    solidSpring: { duration: 120, dampingRatio: 1 },
    // It frosts as it shrinks: the fill under it blurs within about 70ms and it's milky white by 100–150ms, solid by
    // 200ms (iOS 27.2, frame by frame). Reanimated's spring durations are in ms.
    haze: { duration: 150, dampingRatio: 1 },
    hazeDelay: 35,
    // Frosted as it starts shrinking and kept frosted as it lands (no clear frame between the glass and the solid thumb).
    frostOnArrive: true,
    whiten: { duration: 160, dampingRatio: 1 },
    glide: true,
    // Back to a step it was pulled off: ω 47, ζ 0.72 (about 70ms).
    edges: { lead: 47, trail: 47 },
    landBump: 0,
    // Moving, it widens and flattens with its speed: +2.4% wide, −3.6% tall at about 150pt/s, nothing at 32pt/s.
    stretchMax: 0.024,
    stretchFrom: 35,
    stretchSpan: 115,
    squash: 1.5,
  },
  // Let go past an end, it springs back to it: iOS fits ω 10, ζ 0.84; the lens's critically damped edges match its
  // timing (half in about 120ms, 90% in 300) at ω 14.
  backFromEnd: { lead: 14, trail: 14 },
  // Past an end it follows UIScrollView's rubber band: (1 − 1 / (past · 0.55 / 19.5 + 1)) · 19.5.
  band: { constant: 0.55, dimension: 19.5 },
  // Between steps (or ticks without a step) the thumb sits at A + step · q⁴ / (q⁴ + (1 − q)⁴), q the finger's way
  // from one to the next: it resists near a step and flows through the middle (no spring; within 1pt of iOS).
  magnet: 4,
} as const;

export const lensSlider: GlassMaterial = { rimPull: 9, rimPullBand: 5.8 };
