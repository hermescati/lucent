import type { GlassMaterial, GlassScheme } from '../../core/glass/presets';

/**
 * Measured on iOS 27.2 (iPhone 18 Pro Max simulator, 3x screenshots). The track is 63x28 and the thumb 37x24, 2pt in
 * from the track's ends; both are plain capsules, their ends semicircles within 0.04pt (not Apple's continuous curve).
 * The held lens is 59.3x39.7, centred on the thumb. The switch keeps its size at every text size; its label grows.
 * With a label the switch is a row: the label leading (Body, 17/22), wrapping onto more lines when long, the switch
 * trailing and centred on it; a symbol before the label puts the label 29pt in. Disabled is the switch at half
 * opacity, in both schemes; its label and symbol keep their colour.
 */
export const switchMetrics = {
  track: { width: 63, height: 28 },
  thumb: { width: 37, height: 24 },
  glass: { width: 59.3, height: 39.7 },
  inset: 2,
  // Moved further than this sideways, a press is a drag.
  dragFrom: 3,
  // Dragged, the track turns on only once the lens reaches the on end (along = 1) and off at the off end, as iOS 27.2's
  // does (it changed about 1pt past the end).
  toneAt: 1,
  hitSlop: 12,
  disabledOpacity: 0.5,
  labelGap: 8,
  labelSize: 17,
  labelLine: 22,
  // A symbol before the label: the label starts this far in, and the symbol is drawn about this size.
  iconSlot: 29,
  iconWidth: 22.7,
  iconSize: 22,
} as const;

// Apple's spring ({ duration: 2π/ω, dampingRatio }), as the recordings give them.
type AppleSpring = { duration: number; dampingRatio: number };

/**
 * Fitted frame by frame to iOS 27.2 recordings (60fps, the simulator, light mode over black and over the page).
 *
 * - Press: the thumb lifts into the lens in place, on ω 35.5, ζ 0.54 (it overshoots to 62x41.7 and settles at
 *   59.3x39.7 by 300ms). Reanimated's `{ duration: 423, dampingRatio: 0.54 }` is that spring (its duration is a
 *   perceptual one: anything under 160 is its stiffest, ω 89).
 * - Tap: the lens finishes its lift (about 150ms after a quick tap's lift), then slides across at full size on a
 *   critically damped ω 20 (both edges), as glass in light mode and frosting grey in dark, and turns into the white
 *   thumb, dipping about 5% under its size and easing back (`tapRelease`, `tapReleaseDark`).
 * - Hold, then let go: frosted at once, it slides on ω 30 and shrinks from halfway, white about 130ms after the lift
 *   (`holdRelease`).
 * - Drag: the lens trails the finger (an overdamped ω 18, ζ 1.2), gives past the ends on UIScrollView's rubber band,
 *   and its shape follows its speed and acceleration. Let go, it lands on the last end it reached, or flips as a tap
 *   does if it never reached the other end (a short drag, or a press dragged off the switch, 164pt below it included).
 * - The track's tone: on ω 10, ζ 0.8 while dragging (`toneOnDrag`), a little slower after a tap or a hold
 *   (`toneOn`), starting 100ms after a tap's lift and at a hold's; off ω 16, ζ 0.85 (393ms).
 * - Set from outside, and with Reduce Motion on for a tap: no lens; the white thumb slides on the same ω 20.5,
 *   critically damped, from the change (Reduce Motion: from the lift).
 */
export const switchMotion = {
  slide: { duration: 307, dampingRatio: 1 } satisfies AppleSpring,
  toneOn: { duration: 700, dampingRatio: 0.8 } satisfies AppleSpring,
  // Dragged to the on end (and dropped after a drag), the track turns on ω 10, ζ 0.8 (iOS 27.2).
  toneOnDrag: { duration: 628, dampingRatio: 0.8 } satisfies AppleSpring,
  // After a lift the track's colour starts this long after the lens sets off (iOS 27.2: about 100ms later than the lens
  // on a tap; with the lens on a deflating press), and turns over about 250–270ms (10% to 90%).
  toneDelay: { tap: 100, hold: 0, drop: 0 },
  // Let go after a tap or a hold without moving (iOS 27.2, 60fps): the lens sets off within a frame or two of the lift
  // (`wait`, ms), the track turning under it, and slides at full size. A tap's crosses as glass (iOS's is glass with only a soft milky
  // band, which Android's frost layer can't draw without blurring the whole lens) and frosts as it lands; a hold's
  // turns milky white at once (`frost.amount` of the frost layer over the glass).
  // A tap's lens crosses and lands as glass, turning straight into the white thumb (iOS 27.2 keeps its rim and a soft
  // milky band; Android's frost layer would blur the whole lens into a blob).
  tapRelease: {
    wait: 0,
    frost: {
      amount: 0,
      delay: 0,
      spring: { duration: 1, dampingRatio: 1 },
      landFrost: false,
      arriveWithin: 4,
      shrink: { duration: 440, dampingRatio: 0.6 },
    },
  },
  // In dark mode iOS 27.2's tapped lens frosts grey over the second half of its slide, its green glowing through, and
  // lands into the white thumb from there.
  tapReleaseDark: {
    wait: 0,
    frost: {
      amount: 0.5,
      delay: 50,
      spring: { duration: 150, dampingRatio: 1 },
      arriveWithin: 4,
      shrink: { duration: 440, dampingRatio: 0.6 },
    },
  },
  holdRelease: {
    wait: 0,
    // Frosted at once; shrinks to the thumb from about halfway across and is white about 130ms after the lift.
    // Tap or hold, the shrink dips the white thumb about 5% under its size (iOS 27.2: 34.7x23 against 36.7x24, about
    // 200ms after it starts) and it eases back out over the next 200ms.
    frost: {
      amount: 1,
      delay: 0,
      spring: { duration: 120, dampingRatio: 1 },
      arriveWithin: 12,
      shrink: { duration: 440, dampingRatio: 0.6 },
    },
  },
  toneOff: { duration: 393, dampingRatio: 0.85 } satisfies AppleSpring,
  // Set from outside, the track turns on ω 17 in both directions (iOS 27.2), with the white thumb's slide.
  toneSet: { duration: 370, dampingRatio: 1 } satisfies AppleSpring,
  // With Reduce Motion on, iOS 27.2's track turns on ω 9.5 in both directions.
  toneReduced: { duration: 661, dampingRatio: 1 } satisfies AppleSpring,
  // Let go (iOS 27.2, 60fps): after a tap or a hold without moving, the lens slides across at full size in one
  // movement and shrinks to the thumb as it arrives; a hold's frosts on the way in both schemes, a tap's in light mode.
  // After a drag it deflates where it is (frosting) almost to the thumb, then the small thumb slides and the track
  // turns. `tapUnder` (seconds) separates a tap from a hold; `dropAt` is the lift a drag's lens sets off at.
  drop: { tapUnder: 0.24, dropAt: 0.12 },
  // After a tap's lift, the lens waits this long before it slides (iOS 27.2: 60–90ms to visible movement).
  tapSlideDelay: 0,
  hazeRadius: 0,
  hazeInset: 1,
  frostAlpha: { light: 0.5, dark: 0.55 },
  solidLead: 1.15,
  solidSpring: { light: { duration: 200, dampingRatio: 1 }, dark: { duration: 200, dampingRatio: 1 } },
  hazeMagnify: -0.25,
  hazeMagnifyY: -0.65,
  hazeBlurLead: 2,
  lens: {
    pressDelay: 0,
    melt: { duration: 30, dampingRatio: 1 },
    pressSpring: { duration: 423, dampingRatio: 0.54 },
    // Held, the lens trails the finger on an overdamped ω 18, ζ 1.2 (about 0.13s behind at a steady pace), fitted to
    // iOS 27.2 drags at 28 and 118pt/s (within 0.6pt), so a quick drag leaves it behind and it catches up late and fast.
    follow: { mass: 1, stiffness: 324, damping: 43.2 },
    // Its shape follows its motion continuously, with no threshold: it flattens with its speed (height -4% at 190pt/s)
    // and with its acceleration, stretching more as it speeds up and bulging taller as it slows (+3% as it stops), then
    // easing back without a wobble (iOS 27.2).
    stretchMax: 0.04,
    squash: 1.3,
    stretchFrom: 0,
    stretchSpan: 380,
    stretchAccel: 0.00006,
    brake: 0,
    wobble: { period: 0.25, damping: 0.85 },
    // drop(): it deflates where it is in about 50–80ms, then the small thumb crosses in about 80ms (iOS 27.2, 60fps).
    dropShrink: { duration: 110, dampingRatio: 1 },
    dropEdges: { lead: 60, trail: 60 },
    // ...and it's nearly white by the time it sets off.
    dropSolid: 0.45,
    slideAt: 0.95,
    holdAfterRelease: 0,
    arriveWithin: 1.5,
    solidAt: 0.75,
    spreadScale: 0.2,
    // Both edges on ω 20, critically damped: the lens's middle slid on that, keeping its width (iOS 27.2).
    edges: { lead: 20, trail: 20 },
    // Let go after a hold, iOS 27.2's full-size lens crosses faster than a tap's: about 7–8 frames at 60fps.
    holdEdges: { lead: 30, trail: 30 },
    // Past an end a held lens follows the finger on UIScrollView's rubber band, 12pt span (iOS 27.2: 8.5pt past with the
    // finger 49pt past, 11pt with it near the screen's edge).
    pull: 12,
    pullCurve: 'band',
    solidSpring: { duration: 450, dampingRatio: 1 },
    whiten: { duration: 1, dampingRatio: 1 },
    whitenDelay: 14,
    hazeDelay: 14,
    frostOnArrive: true,
    // A tap's lens frosts gradually as it crosses, over about 6 frames, staying see-through (iOS 27.2), not only as it
    // lands.
    slideFrostDelay: 60,
    slideFrostSpring: { duration: 380, dampingRatio: 1 },
    haze: { duration: 150, dampingRatio: 1 },
    landBump: 1.8,
    landBumpAt: 0.08,
    landSpring: { period: 0.6, damping: 0.75 },
    landSquash: 0,
    liftFrostUntil: 0.25,
    liftHaze: { duration: 60, dampingRatio: 1 },
    shrink: { duration: 450, dampingRatio: 1 },
  },
} as const;

/**
 * `variant="button"`, SwiftUI's `toggleStyle(.button)` (iOS 27.2): a regular bordered button's capsule, 34pt, 14pt to
 * a symbol and about 12.7pt to a label's ends; on, it's filled with the accent at 18% (both schemes, measured over
 * white, black and the page) under an accent label; off, the same label with no fill.
 */
export const switchButton = {
  fill: 0.18,
  // The regular bordered button's measures (the Button's, iOS 27.2): capsule height, padding to a symbol and to a
  // label's text, the label and the symbol, and the gap between them.
  height: 34,
  padding: 14,
  textPadding: 12,
  fontSize: 17,
  lineHeight: 22,
  icon: 21,
  iconGap: 10.7,
  // Held, it fades as a bordered button does (the fill and the label to 75% in light mode; dark mode keeps them), on
  // within a frame and back over 400ms easing out. Not measured on the toggle style itself.
  pressed: { light: { fill: 0.75, label: 0.75 }, dark: { fill: 1, label: 1 } },
  pressIn: 0,
  pressOut: 400,
} as const;

const switchFrost: GlassMaterial = {
  bumpPeak: 6,
  bumpShape: 7,
  bumpShapeY: 10,
  bumpCurve: 1,
  bumpInset: 1,
  bumpSplit: 0,
  refraction: 3.86,
  refractionYScale: 0.83,
  rimPull: 5.53,
  rimPullBand: 2.625,
  outset: 100,
  rim: 'rgba(0, 0, 0, 0.2)',
  shadow: 'rgba(0, 0, 0, 0)',
};

export const lensSwitchFrost: Record<GlassScheme, GlassMaterial> = {
  dark: { ...switchFrost, blurRadius: 10 },
  light: { ...switchFrost, blurRadius: 22 },
};

export const lensSwitch: GlassMaterial = {
  bumpPeak: 6,
  bumpShape: 7,
  bumpShapeY: 10,
  bumpCurve: 1,
  bumpInset: 1,
  bumpSplit: 0,
  refraction: 3.86,
  refractionYScale: 0.83,
  rimPull: 5.53,
  rimPullBand: 2.625,
  outset: 100,
};
