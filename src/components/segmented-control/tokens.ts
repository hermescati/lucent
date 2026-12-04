import type { SegmentedControlSize } from './types';

/**
 * iOS 27.2's segmented control (SwiftUI's segmented Picker, iPhone 18 Pro Max simulator, measured at 3x):
 * - Two heights: 32pt for mini, small and regular, 49pt for large and extra large. The track is a plain capsule (its
 *   ends trace a semicircle within 0.05pt), the segments split it evenly.
 * - The thumb sits 2pt inside its segment on every side (28pt or 45pt tall), a plain capsule too (semicircle ends within
 *   0.03pt at both heights; Apple's continuous capsule misses by 0.2–0.3pt).
 * - Labels: 13pt at both heights, regular when unselected and medium when selected (ink widths with SF's -0.08 tracking:
 *   Month 36.7 → 37.7, Day 21.7 → 22.3), capitals centred on the track, the text colour in both states.
 * - Symbols draw at the same size at both heights (iOS: square.grid.2x2 15.3pt square, photo 19.7 x 15.3).
 * - No shadow under the thumb; disabled is the whole control at half opacity (light and dark).
 */
export const segmentedMetrics: Record<
  Exclude<SegmentedControlSize, 'mini' | 'small' | 'extraLarge'>,
  { height: number }
> = {
  regular: { height: 32 },
  large: { height: 49 },
};

export const segmentedLayout = {
  inset: 2,
  // The lens the held thumb lifts into, past the thumb's size: iOS 27.2's held lens is about 157 x 45 over a 133pt
  // segment, rising 6.7pt above the 32pt track.
  grow: { x: 23, y: 16 },
  // Text, through the theme's typography: 13pt (SwiftUI's footnote), regular and medium.
  label: { fontSize: 13, lineHeight: 18 },
  weight: { normal: '400', selected: '500' },
  // A Material Symbol box whose drawing matches the SF Symbols' (grid_view draws 3/4 of its box).
  icon: 20,
  // The lifted lens's rim: iOS 27.2's is as dark as Lucent's thumb glass at the lens's ends (166 vs 167 over the 242
  // page) but lighter along its top and bottom (195 and 192, where the shared thumb glass drew 179 and 177).
  // In dark, its top and bottom catch more light than the shared thumb glass's (iOS 27.2: 60 over the black page,
  // where it drew 25).
  lensTune: { light: { rimFloor: 0.45 }, dark: { rimFloor: 0.45, edgeSharp: 0.35 } },
  dragFrom: 3,
  hitSlop: 8,
  // How far above or below the control a press of another segment holds: its label stays dimmed, and lifting there
  // chooses it. iOS 27.2 keeps both to 65-70pt either side (UIKit's touch-up-inside reach); sideways there's no limit,
  // past an end the end segment is the one under the finger.
  pressReach: 70,
  disabledOpacity: 0.5,
} as const;

export const segmentedMotion = {
  // A selection changed from outside (a new `selectedIndex`): iOS 27.2 slides the thumb as it is, no glass, on one
  // spring whatever the distance (fitted to 1- and 2-segment slides within 0.7%: 395–415ms, damping 0.84–0.86).
  programmatic: { duration: 400, dampingRatio: 0.85 },
  // Reduce Motion, as iOS 27.2 draws it: no glide and no glass. A new selection's thumb appears where it lands (the
  // old one gone in a frame) and fades in, 0.68 of the way by ~43ms and whole by ~150ms; pressing the thumb does
  // nothing, and dragging from it dims the labels under the finger as a press of another segment does.
  reducedFadeIn: 150,
  // A tap, a press and a drag, fitted frame by frame to iOS 27.2 (the simulator, light, Day/Week/Month):
  // - Tap: chosen as the finger lifts (onChange ~120–140ms into the glide); the thumb lifts to 0.65 of the held lens (4pt above the track), glides there with its leading edge on a
  //   spring and its trailing edge behind it, so it widens (to about 1.25x) as it goes; it stays lifted until the leading
  //   edge has all but arrived (10pt), drops back in about 80ms, whitens, and its trailing edge swings about 10pt past
  //   before settling (peak at ~450ms, still by ~700ms). The medium weight moves to the new label as the glide starts.
  // - Hold: lifts over about 200ms with no bounce and stays lifted while the finger is down, wherever it is.
  // - Drag: follows the finger, and past an end eases up to 9.5pt beyond it (iOS: 8–10pt). A fast flick (~3000pt/s)
  //   stretches the lens to ~1.14x wide (3pt above the track) and, ~230ms after it arrives, squashes it against the end
  //   to ~0.83x wide (10.7pt above), its outer edge held, before it settles ~500ms after arriving.
  // - The lens's rim: lighter along its top and bottom than the shared thumb glass, as iOS's (lensTune).
  tapForm: 0.65,
  // Pressed, another segment's label dims (to `opacity` below, measured the same way on both platforms) and the thumb
  // stays; the dim follows the finger over the other segments, coming and going on one critically damped spring (half in ~110ms, all
  // in ~400ms), and leaves in ~120ms once the finger lifts, as the thumb sets off for it.
  pressedLabel: {
    // The pressed label's ink, as a fraction of the way from the track to its full colour: iOS 27.2 measures 0.20 in
    // light and 0.40 in dark (the white label over the dark track keeps more of itself).
    opacity: { light: 0.2, dark: 0.4 },
    spring: { duration: 410, dampingRatio: 1 },
    release: { duration: 120, dampingRatio: 1 },
  },
  // The selected label's dip as the lens lands, fitted to iOS 27.2 tapping Day to Month: from ~50ms after the glass
  // lands, down to ~0.83 of its ink by ~100ms and back by ~217ms.
  dim: { landedBelow: 0.05, depth: 0.17, delay: 40, spring: { duration: 265, dampingRatio: 1 } },
  lens: {
    glide: true,
    holdAfterRelease: 0,
    settleWithin: 60,
    solidAt: 0.3,
    solidSpring: { duration: 420, dampingRatio: 1 },
    edges: { lead: 22, trail: 15 },
    slideFrom: 0,
    liftSpring: { duration: 100, dampingRatio: 1 },
    arriveWithin: 10,
    spreadScale: 0.9,
    landTrail: { omega: 10, damping: 0.3 },
    brake: 0.021,
    squash: 1.1,
    stretchMax: 0.2,
    wobble: { period: 0.46, damping: 0.6 },
    // Held, the lens keeps close behind the finger (iOS 27.2: a ~3000pt/s flick crosses in ~200ms), as Apple's
    // { duration: 0.18, dampingRatio: 0.9 }.
    follow: { mass: 1, stiffness: 1218, damping: 62.8 },
    pull: 9.5,
    pressSpring: { duration: 450, dampingRatio: 1 },
    // A press on the selected thumb, however brief, lifts it all the way before it drops (iOS 27.2: full at ~180ms,
    // dropping ~205–220ms after the press, back in the track ~120ms later). A landed lens turns a frosted pill at once
    // (fill 245 of the white's 253) and stays so ~150ms before it whitens, so quick taps stay glass between them.
    slideAt: 0.93,
    // Fitted to iOS 27.2 tapping Day to Month, from the moment the glass lands: frosted to ~140ms, 250 at ~217ms,
    // white (253) at ~367ms. 115 gives ~183, ~233 and ~350.
    solidDelay: 115,
    solidHold: 0.8,
    releaseShrink: { duration: 320, dampingRatio: 1 },
  },
} as const;
