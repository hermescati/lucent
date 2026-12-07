export type LucentScheme = 'light' | 'dark';

export const space = {
  4: 4,
  6: 6,
  8: 8,
  16: 16,
} as const;

export const typography = {
  body: { fontSize: 17, lineHeight: 22, fontWeight: '400' },
  badge: { fontSize: 13, lineHeight: 19, fontWeight: '400' },
} as const;

// iOS 27's Liquid Glass setting (Settings → Appearance), Clear to Tinted, which `glassOpacity` stands in for: 0.5 is
// iOS's default. Measured over a grey ramp at both ends of iOS's slider:
// - Clear lets this much of the backdrop back through the default glass, on the bar and under the selected pill (light
//   Clear is the default mixed 22% toward the backdrop, its pill 38%; dark Clear is the default).
// - Tinted leans the default glass toward what it makes of white (+) or black (−): light Tinted is 37% of the way to
//   its result over white, dark Tinted halfway to its result over black, on the bar and pill alike.
export const glassOpacity = {
  default: 0.5,
  clear: { light: [0.225, 0.38], dark: [0, 0] },
  tinted: { light: 0.374, dark: -0.5 },
} as const;

// iOS 27's GlassView changes with its shape's shorter side (iPhone 18 Pro Max simulator, 2026-12-07): up to about 64pt it
// keeps the bars' and buttons' look; from there to 200pt it frosts fully, casts a deeper shadow (always 8pt down) and,
// in dark mode, darkens. Each entry is [shorter side in points, value], read in between in a straight line.
export const glassSize = {
  shadowOffset: 8,
  // The Liquid Glass setting (`glassOpacity`) sharpens or frosts it too: at Clear the near-sharp share is this many
  // times the default's (16pt stripes 155–253 light, 32–156 dark at 48pt, where Default keeps 191–225 / 89–138); at
  // Tinted there's none (fully frosted at every size).
  clearSharp: { light: 2.8, dark: 3.2 },
  // Toward Tinted the frost averages plainly, as large glass does (stripes read as grey: 217 light, 83 dark at 48pt).
  tintedLift: 8,
  // At Clear, the wide blur's radius by shorter side: 16pt stripes keep 15 levels light and 11 dark under a 320 x 200
  // panel on iOS 27.2 (this gives 12 and 9); small glass keeps the bars' wide blur.
  clearHazeRadius: [
    [64, 40],
    [200, 22],
  ],
  light: {
    // The shadow's strength (0–1) and its blur's σ in points, fitted as a Gaussian of the shape.
    shadow: [
      [48, 0.012],
      [80, 0.029],
      [100, 0.052],
      [140, 0.097],
      [200, 0.12],
    ],
    sigma: [
      [48, 2.6],
      [80, 4.8],
      [100, 7.9],
      [140, 13.9],
      [200, 16.9],
    ],
    // How much of the material is the wide blur rather than the near-sharp image: 16pt stripes keep 33 levels up to
    // 80pt, 25 at 100, 5 at 140 and 2 at 200.
    haze: [
      [64, 0.78],
      [80, 0.78],
      [100, 0.833],
      [140, 0.972],
      [200, 0.993],
    ],
    // A lift on the light tone (see `glass.tone.light`, untoned at button size): grey behind reads 195 at 64pt, 198 at
    // 100, 202 at 140 and 203 at 200, black 136 and white still 251–253.
    // The haze's averaging (HAZE_IN_SHADER's lift): near linear light at button size, plain averaging from 140pt, where
    // 16pt black and white stripes read as plain grey does (203–205 against 203).
    hazeLift: [
      [64, 0.2],
      [100, 0.6],
      [140, 8],
      [200, 8],
    ],
    toneBase: [
      [64, 0],
      [100, -0.0245],
      [140, -0.044],
      [200, -0.049],
    ],
    toneGain: [
      [64, 1],
      [100, 1.0585],
      [140, 1.105],
      [200, 1.117],
    ],
  },
  dark: {
    shadow: [
      [48, 0.012],
      [100, 0.074],
      [200, 0.18],
    ],
    sigma: [
      [48, 2.6],
      [80, 4.8],
      [100, 7.9],
      [140, 13.9],
      [200, 16.9],
    ],
    // Stripes keep 49 levels at 48pt, 24 at 100 and none at 200 (from 90pt the near-sharp part is untoned, so less haze).
    haze: [
      [48, 0.76],
      [89, 0.82],
      [90, 0.74],
      [100, 0.74],
      [140, 0.97],
      [200, 0.995],
    ],
    // The dark tone (see `glass.tone.dark`), white behind reading 185 at 48pt, 128 at 100 and 121 at 200.
    toneGain: [
      [48, 0.6],
      [100, 0.377],
      [200, 0.35],
    ],
    toneBow: [
      [48, 0.38],
      [100, 0.614],
      [200, 0.6],
    ],
    // Large, dark glass averages the backdrop before its tone, as light's does (stripes read 115, as plain grey does),
    // where the bars tone first (tonePre): from this shorter side, with this averaging.
    toneAfterFrom: 90,
    // At Clear, large dark glass is lighter (white behind 146 and grey 122 at 200pt, against 121 / 115 at the default
    // level; at 48pt the level leaves it as it is): the dark tone at Clear.
    clearToneGain: [
      [48, 0.6],
      [100, 0.45],
      [200, 0.448],
    ],
    clearToneBow: [
      [48, 0.38],
      [100, 0.55],
      [200, 0.516],
    ],
    hazeLift: [
      [89, 0.2],
      [90, 0.6],
      [140, 8],
      [200, 8],
    ],
    // At Tinted, its tone (in place of the bars' lean toward black, which matches it at 48pt but not at 200, where iOS
    // reads 85 over white and 75 over grey against the lean's 77 and 73).
    tintedToneGain: [
      [48, 0.3],
      [200, 0.208],
    ],
    tintedToneBow: [
      [48, 0.19],
      [200, 0.26],
    ],
    tintedChroma: 0.5,
  },
} as const;

// A GlassView's tintColor over its glass, by how dark the glass reads b (0–1): c·(1 − scale·(1 − b)) − darken·(1 − b).
// Light fitted on iOS 27.2 to blue and orange over black, grey and white at 48 and 200pt (within 2 levels); dark mode
// already matches with the bars' colorTint.
export const glassViewTint = { light: { darken: 0.071, scale: 0.33 } } as const;

export const colorTint = {
  dark: { darken: 0, mix: 0.2 },
  light: { darken: 0.25, mix: 0 },
} as const;

export const glass = {
  pad: 28,
  // Clear GlassView: its tone, and its edge's bend by the shorter side (iOS 27 bends a point 1pt in from 20.6pt further
  // in at 48pt to 40.6 from 100pt on, reaching 10pt in at 48 and 14 from 68).
  clear: {
    toneBase: 0.125,
    toneGain: 0.95,
    bezel: [
      [48, 14],
      [68, 19.6],
      [100, 19.6],
    ],
    refraction: [
      [48, 19],
      [68, 26.5],
      [100, 40],
    ],
  },
  // Drawn solid, glass casts One UI 9's soft drop shadow (a community One UI 9 kit: about 10pt), in barFallbackShadow.
  fallbackShadow: { radius: 10, offset: 2 },
  blend: 8,
  shadowRadius: { dark: 12, light: 8 },
  shadowOffset: { dark: 6, light: 11 },
  shadowSpread: { dark: 0, light: -6 },
  blurRadius: { dark: 1, light: 2 },
  bezel: { dark: 14, light: 14 },
  refraction: { dark: 22, light: 22 },
  falloff: { dark: 0, light: 0 },
  pullBottom: { dark: 0, light: 0 },
  pullBand: { dark: 8, light: 17 },
  pullTop: { dark: 0, light: 0 },
  pullTopBand: { dark: 20, light: 1 },
  refractionYScale: { dark: 0.96, light: 0.96 },
  wideRadius: { dark: 16, light: 9 },
  // The wide blur drawn under the glass, now only for a press: at rest the haze is the material's wide blur.
  wideMix: { dark: 0, light: 0 },
  pressWideMix: { dark: 0.8, light: 0.85 },
  // How far colour sits from grey, after the tone: dark fitted over red, green, blue, orange and browns (simulator).
  chroma: { dark: 1.2, light: 1.9 },
  // iOS 27's dark glass over a grey ramp (simulator), backdrop luma x 0–1: the bar is 0.125 + 0.6x + 0.38x(1−x), and the
  // tab bar's selected pill, under the frost, 0.039 + 0.52x + 0.33x(1−x), within 3 levels from black to white.
  tone: {
    dark: {
      on: 1,
      base: 0.125,
      gain: 0.6,
      gamma: 1,
      bow: 0.38,
      frostBase: 0.039,
      frostGain: 0.52,
      frostGamma: 1,
      frostBow: 0.33,
      frostChroma: 1.4,
    },
    // Light glass is untoned (iOS 27's bar matches within 2 levels as it is); the selected pill, over the same grey
    // ramp, darkens more over dark content than the frost alone does: this curve, on the frost's own result, puts it
    // within 4 levels of iOS's (97 over black to 233 over white). Colour keeps light's chroma.
    light: {
      on: 1,
      base: 0,
      gain: 1,
      gamma: 1,
      bow: 0,
      frostBase: -0.368,
      frostGain: 1.349,
      frostGamma: 1,
      frostBow: 0.305,
      frostChroma: 1.9,
    },
  },
  dispersion: 0,
  saturation: { dark: 1, light: 1 },
  adaptive: { dark: 0, light: 0 },
  lightAngle: 30,
  specular: 0,
  highlightWidth: 2,
  edgeSharp: 0.18,
  edgeSoft: { dark: 0.08, light: 0.02 },
  sharpWidth: 1.17,
  softWidth: 2.2,
  // iOS 27's outline (simulator, over greys and colours): a ring 0.5pt wide just outside the glass, the backdrop under
  // it darkened rather than a stroke. Full at the sides; a quarter where it faces up or down in light mode, and none in
  // dark, where it also eases off over light backdrops.
  edge: { width: 0.5, top: { light: 0.25, dark: 0 }, darken: { light: 0, dark: 0.88 } },
  // Its material over stripes: a near-sharp image at about a quarter over a blur far wider than 16pt, at every stripe
  // period; in dark the blur averages after the tone (tonePre). Fitted to the contrast 40pt stripes keep under the
  // tab bar's accessory on iOS 27 (44 levels light, 64 dark).
  haze: { weight: { light: 0.78, dark: 0.76 }, radius: 40, blur: 0.4 },
  outlineSide: 1.1,
  rimSide: 3,
  insetShade: { dark: 0, light: 0 },
  insetOffset: 10,
  insetBlur: 10,
  lensBlurRadius: 0,
  popBlend: 22,
  lensBezel: 10,
  lensRimOut: { amount: 14, band: 10, endReach: 0.5, endKeep: 0 },
  lensRefraction: 7,
  lensIconBend: 0.8,
  lensIconPrism: 1.2,
  lensRefractionYScale: 1,
  lensPinch: 18,
  lensPinchWidth: 11,
  lensPinchSpread: 0.26,
  lensRimPrism: { dark: 0.5, light: 0.2 },
  lensShadowRadius: 8,
  lensShadowOffset: 4,
  lensPinchSideReach: 0.25,
  lensPinchEndReach: 0.08,
  lensPad: 12,
  lensFrost: 1,
  // The selected ink follows how light what's under the bar reads (the window under the bar's glass, on the emulator):
  // in dark mode 0.04 over black, 0.18 over a dark list, 0.36 over a photo and 0.56 over white; in light mode 0.39 over
  // black, 0.86 over a light list and 0.9 over white. From a dark backdrop's ink at `from` to a light one's at `to`.
  inkLuma: { dark: { from: 0.26, to: 0.4, step: 0.1 }, light: { from: 0.39, to: 0.72, step: 0.1 } },
  lensFrostClear: { dark: 0.9, light: 0 },
  // iOS 27's dark pill over stripes (simulator): the bar's material blurred about 1.75pt more (39% of its 8pt stripes
  // left, 80% of its 16pt), at the bar's own scale. A disc 4.3pt wide is that blur, its taps too close to print copies.
  lensFrostRadius: { dark: 4.3, light: 10 },
  lensFrostMagnify: { dark: 0, light: 0.7 },
  lensFalloff: 0,
  lensDispersion: 0.95,
  // Held, iOS 27 magnifies the tab under its lens about 1.21x (iPhone 18 Pro Max, its icon and label alike).
  lensMagnify: 0.17,
  lensSpecular: 0.22,
  lensEdgeShade: { dark: -0.08, light: -0.04 },
  // Held or gliding in dark, iOS 27's lens has the bar's bright inner band (edgeSharp), not a shaded edge.
  lensHeldEdge: { dark: 0.18, light: -0.04 },
  lensHeldDispersion: { dark: 0.2, light: 1 },
  lensHeldPrismShift: { dark: 3, light: 0 },
  lensHeldPinchSpread: { dark: 0, light: 0.26 },
  lensGlidePinch: { dark: 0.3, light: 1 },
  lensRimSide: { dark: 1, light: 3 },
  lensRimWidth: { dark: 1, light: 1.25 },
  lensHeldRimWidth: { dark: 2, light: 1.25 },
  lensShadeWidth: 1,
  liftBlend: 12,
  meltBlend: 12,
  pressBlend: 6,
  pressGlow: 0.035,
  pressGlowSpread: 62,
  backGlow: { dark: 0.2, light: 0.1 },
  backGlowSpread: 0.75,
  backGlowFade: 2,
} as const;
