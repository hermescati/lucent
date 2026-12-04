// iOS 27.2's alert (UIAlertController) on the iPhone 18 Pro Max simulator, light and dark, over black and white pages.

export const alert = {
  // The card: 320 wide on a 440 screen (the kit draws 300), centred in the safe area, 34 corners.
  width: 320,
  // Kept this far from the screen's sides on a narrower one.
  sideMargin: 20,
  radius: 34,
  // Under the card, fitted to iOS 27.2 over white within 3 levels: 15 darker under its edge, gone ≈40 below (the kit's
  // 0, 8, 48 at 25% draws twice as dark).
  shadow: '0px 6px 32px rgba(0, 0, 0, 0.14)',
  padding: 16,
  // The title and message sit further in than the buttons: 30 from the card's sides, a 260 box on the 320 card (its
  // VoiceOver frame), at every text size.
  textInset: 30,
  // Weights; sizes and spacing come from `sizes` below. A title or a message on its own is the title's size, Regular,
  // centred.
  title: { weight: '600' as const },
  message: { weight: '400' as const },
  single: { weight: '400' as const },
  // The preferred button's accent on the card, as iOS 27.2 draws it (system blue, over white and over black): light, it
  // darkens as the card does (0,131,248 over a 236 card, 0,103,212 over 136: 0.3 a level under 236); dark, it's lifted
  // as the card lightens (19,164,255 over a 32 card, 70,215,255 over 118: 28, then 0.59 a level over 32). Before the
  // card's colour is known, dark lifts it 28. Held, the accent fades toward the card: to 36% of itself light (150,199,244
  // over 236), 50% dark.
  preferred: {
    light: { at: 236, per: 0.3, lift: 0, press: 0.36 },
    dark: { at: 32, per: 0.59, lift: 28, press: 0.5 },
  },
  button: { gap: 8, labelWeight: '600' as const, paddingX: 16 },
  // A prompt's fields sit where the buttons would, 20 above them; each row is a 48 capsule, two share a rounded group
  // (24, round as the capsules' ends). Only the card has Apple's continuous corner; these trace as circles on iOS 27.2.
  field: { height: 48, groupRadius: 24, toButtons: 20, paddingX: 16, size: 17 },
  // Larger text (iOS 27.2, Large through the third accessibility size; smaller sizes draw as Large, larger as the
  // third). Measured from the card's top: the title's baseline, its baseline to the message's, the message's (or a
  // lone title's) to the buttons, and the buttons' height. The spacing grows faster than the text. At the accessibility
  // sizes the card widens to 19 from the screen's sides (402 on a 440 screen).
  sizes: {
    titleBaseline: [37.3, 43.4, 50.1, 59.5, 79, 104, 142.5],
    titleToMessage: [26.7, 31.9, 37.6, 43.5, 59.3, 79.7, 110.8],
    toButtons: [24, 24.7, 25.6, 26.3, 28, 30, 32.7],
    buttonHeight: [48, 48, 48, 48, 67.7, 79.7, 96],
    // The message's size (UIKit's subheadline) at each.
    message: [15, 17, 19, 21, 25, 30, 36],
    accessibleWidth: 402,
    accessibleMargin: 19,
  },
  // Material: the regular glass, frosted, its tint fitted to the card iOS draws over black and over white.
  blurRadius: 20,
  // The dimming's opacity under the card (as alertColors' dim).
  dim: { light: 0.2, dark: 0.48 },
  // While a button is held the card lightens, as if 3.5% white were over it (+5 over black light, +7 dark, +5 dark
  // over white), with Reduce Motion too.
  cardLift: 0.035,
  // And brightest where the finger went down: a glow ≈+8 levels at its centre over the lift (+10–11 under the finger,
  // +4–5 at the card's far edges, iOS 27.2).
  glow: 0.065,
  saturation: { light: 1, dark: 1.3 },
  // Motion, fitted to iOS 27.2 recordings at 60fps: one critically damped spring, ω 23 (the sheet's is 21), its first
  // frame already a frame in. Appearing, the card from 1.19 times and opacity 0 (0.045, 0.17, 0.31, 0.45… a frame) and
  // the dimming in; dismissed, the card fading out and the dimming with it, no scale; settled ≈300ms. Reduce Motion:
  // the same without the scale. Pressed, a button's fill fades toward the card within ≈70ms and the whole card
  // grows 1.7% while the finger is down (the button no more than the card).
  motion: {
    fromScale: 1.19,
    rate: 23,
    lead: 0.0167,
    // How long each way runs: 99.7% there, the card within 0.2pt of its size.
    duration: 330,
    pressTime: 130,
    // The pressed fill's share of the press reached: full at ≈0.77 of it (≈70ms).
    pressLift: 1.3,
    // The whole card while a finger is down on it: 320 → 324.7 wide (peaking at 325.2 on the way), and back through 319.4
    // when it lifts, on a spring of damping 0.6 at ω 19 each way, in both schemes; dragged off a button it stays grown
    // till the finger lifts.
    cardGrow: 0.0147,
    holdRate: 19,
    holdDamping: 0.6,
    // Dragged, from where the finger went down, the card stretches along the drag and narrows across it as much, by
    // this much a length of itself dragged, and moves after it this far a point, without letting up (iOS 27.2: 430
    // down, 152 → 156 tall and back to 320 wide, 2.3 lower; 318 across, 325 → 326.6 wide, 1.6 over). No lean: pressed
    // off its centre, it grows evenly.
    pull: { stretch: 0.005, shift: 0.005 },
    // The touch's glow: how far it reaches, and how far the finger travels before it's gone (iOS's fades as a drag
    // goes, the card staying lightened).
    glowRadius: 160,
    glowTravel: 120,
    // With a prompt, the card moves above the keyboard with it: the system's keyboard slide, 285ms (InsetsController's
    // ANIMATION_DURATION_SYNC_IME_MS; the emulator's keyboard edge follows it), when the window isn't told.
    keyboard: 285,
  },
};

export const alertColors = {
  light: {
    dim: 'rgba(0, 0, 0, 0.2)',
    // Over the blurred, dimmed page, at Clear, Default and Tinted (the glass level 0, 0.5, 1): 103 / 136 / 184 over
    // black, 231 / 236 / 243 over white.
    tint: [
      [255, 255, 255, 0.4],
      [255, 255, 255, 0.53],
      [255, 255, 255, 0.72],
    ],
    title: '#000000',
    // iOS draws these plus-darker (a fixed amount off the card): fitted to the card over a light page.
    message: 'rgba(0, 0, 0, 0.43)',
    fill: 'rgba(0, 0, 0, 0.13)',
    label: '#000000',
    destructive: 'rgb(234, 41, 45)',
    placeholder: 'rgba(0, 0, 0, 0.3)',
    // A pressed button's fill fades toward the card: 31 below it → ≈8 (203 → 225 over white, 105 → 132 over black).
    pressedFill: 0.3,
    // The preferred button pressed (not measured): lightened.
    pressed: 'rgba(255, 255, 255, 0.42)',
    // A pixel between a prompt's two fields: 206 → 142 on the field.
    separator: 'rgba(0, 0, 0, 0.31)',
  },
  dark: {
    dim: 'rgba(0, 0, 0, 0.48)',
    // At Clear, Default and Tinted: 32 over black at each, 125 / 118 / 77 over white.
    tint: [
      [107, 107, 107, 0.3],
      [91, 91, 91, 0.35],
      [41, 41, 41, 0.78],
    ],
    title: '#FFFFFF',
    // Plus-lighter: a fixed amount over the card.
    message: 'rgba(255, 255, 255, 0.4)',
    fill: 'rgba(255, 255, 255, 0.14)',
    label: '#FFFFFF',
    destructive: 'rgb(254, 96, 99)',
    placeholder: 'rgba(255, 255, 255, 0.3)',
    // Pressed: +28 over the card → ≈+20 (60 → 58 over black as the card lightens 30 → 37).
    pressedFill: 0.7,
    // The preferred button pressed (not measured): lightened.
    pressed: 'rgba(255, 255, 255, 0.11)',
    // 60 → 98 on the field.
    separator: 'rgba(255, 255, 255, 0.2)',
  },
};

// Drawn solid, after One UI 9 (the card is the solid glass, #FAFAFA / #17171A): the raised fill the tab bar's pill and
// a sheet's bar buttons take, the solid ink for the message (iOS darkens it under Increase Contrast too, which Android's
// high-contrast text draws as this), and the press shade solid glass uses (GlassPlain's PRESS_SHADE_*).
export const alertSolidColors = {
  light: { fill: '#E8E8EC', message: '#505055', pressed: 'rgba(0, 0, 0, 0.06)' },
  dark: { fill: '#2A2A2E', message: '#8A8A8A', pressed: 'rgba(255, 255, 255, 0.08)' },
};

// iOS draws the message, the button and field fills, and a pressed fill plus-darker (light) or plus-lighter (dark): a
// fixed amount off the card's own colour, whatever's behind it (over black and over white alike, iOS 27.2). The
// separator between a prompt's two fields is this far off their fill.
export const alertVibrancy = {
  light: { message: -102, fill: -31, pressed: -8, separator: -64 },
  dark: { message: 77, fill: 28, pressed: 20, separator: 38 },
};
