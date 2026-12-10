import type { GlassMaterial } from '../../core/glass/presets';

// iOS 27.2's slider (iPhone 18 Pro Max simulator), in points.
export const sliderMetrics = {
  // The slider's own height, at every text size; the track is centred in it.
  height: 31,
  track: 6,
  // `thumb: 'hidden'` (iOS 26's thumbless style, a media scrubber) draws a thicker track.
  thumblessTrack: 7,
  // Held, the thumbless track thickens to this (iOS 27.2: 7 → 16.7pt), still centred.
  thumblessHeld: 16.7,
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
  // iOS 27.2's ink sits 1.8pt in and 9.9pt from the track on average over three pairs (each glyph ±0.5pt, by SF's own
  // spacing); a trimmed Material glyph's drawn ink lands about 0.4pt outside its font bounds, so these are that less.
  icon: { inset: 1.4, gap: 9.5, scale: 1.15 },
  // In a list, the row around it: a slider with plain icons sits in a 45.3pt row.
  rowPadding: 7.2,
  disabledOpacity: 0.5,
  accessibilitySteps: 10,
} as const;

// iOS 27.2's slider motion, fitted to simulator recordings: springs as ω (rad/s) and ζ, written as stiffness ω² and
// damping 2ζω; the lens's edge springs take ω directly.
export const sliderMotion = {
  lens: {
    // Pressed, the thumb lifts into the lens at once (ω 30, ζ 0.62: about 10% over, peaking near 95ms and settled by
    // about 200ms), its white fading a little ahead of it.
    pressDelay: 0,
    pressSpring: { stiffness: 30 ** 2, damping: 2 * 0.62 * 30, mass: 1 },
    // Let go, it shrinks back where it is (ω 11.5, ζ 0.72: a 3% dip), whitening just behind the shrink.
    slideAt: 0,
    holdAfterRelease: 0,
    // Let go, it shrinks at once, wherever it's headed (the switch's lens waits until it's nearly there).
    arriveWithin: Number.MAX_VALUE,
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
    // Moving, it widens and flattens as much with its speed (from 300pt/s, up to 14% each way by 700pt/s) and bulges
    // taller as it brakes, on a springy follow that overshoots when it stops: pulled through a step and stopping on it,
    // iOS 27.2's lens goes from 10% wide to 9% tall and back (drags at 360 to 1800pt/s and across quarter steps).
    stretchMax: 0.14,
    stretchFrom: 300,
    stretchSpan: 400,
    stretchAccel: 1e-5,
    squash: 1,
    wobble: { period: 0.45, damping: 0.2 },
  },
  // Let go past an end, it springs back to it: iOS fits ω 10, ζ 0.84; the lens's critically damped edges match its
  // timing (half in about 120ms, 90% in 300) at ω 14.
  backFromEnd: { lead: 14, trail: 14 },
  // A held thumb moves only once the finger has gone this far (SwiftUI's drag minimum distance; iOS 27.2 holds it for
  // the first 10pt, then follows 10pt behind).
  dragSlop: 10,
  // Past an end the track stretches after the thumb: its near end goes with it, its far end `follow` as far, and it
  // thins by `thin` a point (iOS 27.2 pulled 8pt past the minimum: 29% thinner, the far end 2.7pt in).
  // Thumbless, held 16.7pt thick, it thins by `thinThumbless` (9.3pt past the minimum: 16.6 → 13.9pt).
  trackPull: { follow: 0.35, thin: 0.036, thinThumbless: 0.0175 },
  // Near an end, the fill's edge at the thumb moves this many times faster than the thumb, so it meets the track's end
  // with it: from a dot off the minimum (iOS 27.2 held at 0.002, 0.005, 0.01: 2, 6 and 13pt long; at the thumb's centre
  // from 0.02), and to the track's end at the maximum.
  fillLead: 3.5,
  // Let go off a step, the lens starts shrinking a beat before the thumb springs to the step (iOS 27.2: about 25ms).
  snapWait: 25,
  // Thumbless, the track thickens as it's touched anywhere (ω 18.5, ζ 0.83: about 180ms) and thins back as it's let go
  // (ω 15, ζ 0.74: about 220ms, a 4% dip); in between it drags as the thumb does.
  thumbless: {
    press: { stiffness: 18.5 ** 2, damping: 2 * 0.83 * 18.5, mass: 1 },
    release: { stiffness: 15 ** 2, damping: 2 * 0.74 * 15, mass: 1 },
  },
  // Dragged onto the minimum or the maximum (not a limit), that end's value icon bounces: ×1.26 over 165ms, then back
  // on ω 15, ζ 0.36 (a 7% dip), starting about 80ms after the value gets there (iOS 27.2, two recordings within 1.3%).
  iconBounce: {
    delay: 80,
    peak: 1.26,
    rise: 165,
    settle: { stiffness: 15 ** 2, damping: 2 * 0.36 * 15, mass: 1 },
  },
  // Past an end it follows a rubber band, (1 − 1 / (past · 0.82 / 12.5 + 1)) · 12.5, `past` counted from where the
  // thumb would be (10pt behind the finger): iOS 27.2 pulled to the screen's edge with and without value icons, within
  // 0.3pt, about 10pt out at most.
  band: { constant: 0.82, dimension: 12.5 },
  // Between steps (or ticks without a step) the thumb sits at A + step · q⁴ / (q⁴ + (1 − q)⁴), q the finger's way
  // from one to the next: it resists near a step and flows through the middle (no spring; within 1pt of iOS).
  magnet: 4,
} as const;

export const lensSlider: GlassMaterial = { rimPull: 9, rimPullBand: 5.8 };
