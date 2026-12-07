import type { ViewProps } from 'react-native';

import type { NativeGlassViewProps } from './NativeGlass';
import { colorTint } from '../../theme/tokens';

export type GlassScheme = 'light' | 'dark';

export type GlassMaterial = Omit<NativeGlassViewProps, keyof ViewProps>;

const clearBase = {
  blurRadius: 0,
  bezel: 10,
  refraction: 7,
  falloff: 0,
  dispersion: 0.95,
  lightAngle: 30,
  specular: 0.22,
  sharpWidth: 1,
  shadowRadius: 8,
  shadowOffset: 4,
  outset: 16,
} satisfies GlassMaterial;

export const clearPresets: Record<GlassScheme, GlassMaterial> = {
  dark: {
    ...clearBase,
    edgeSharp: -0.45,
    rimWidth: 2,
    rimSide: 1,
    tint: 'rgba(0, 0, 0, 0.2)',
    fallback: '#2F2F32',
    shadow: 'rgba(0, 0, 0, 0.12)',
    rim: 'rgba(255, 255, 255, 0.16)',
    tintDarken: colorTint.dark.darken,
    tintMix: colorTint.dark.mix,
  },
  light: {
    ...clearBase,
    edgeSharp: -0.04,
    rimWidth: 1.25,
    rimSide: 3,
    tint: 'rgba(0, 0, 0, 0.025)',
    fallback: '#F4F5F9',
    shadow: 'rgba(0, 0, 0, 0.012)',
    rim: 'rgba(0, 0, 0, 0.16)',
    tintDarken: colorTint.light.darken,
    tintMix: colorTint.light.mix,
  },
};

// TODO: iOS 26's glass buttons stretch toward a finger that drags while pressing, and squish across it, then spring
// back. It belongs here with the press's grow and glow, for every glass button at once (bar, tab bar, toolbar, Button),
// not in one component. Measure it on iOS with real idb drags first.
export const glassPress = {
  grow: 16,
  glow: 0.29,
  wideGlow: 0.11,
  wideFrom: 118,
  glowSpread: 68,
  // On a bar capsule holding several buttons, the light keeps to the one pressed: iOS 27's is down to about a third 73pt
  // from it (simulator, dark mode), where a 68pt spread left half and lit the whole capsule.
  groupGlowSpread: 51,
  blend: 0.88,
  // Tinted glass glows less than clear glass under the finger, as on iOS.
  tintedGlow: 0.7,
};

// A GlassView's press (isInteractive), iOS 27.2 (simulator, 2026-12-07), its glass uniformly scaled:
// - Under 120pt along its longer side it grows 16pt along that side and brightens about +31 over grey; from 120pt it
//   grows 20 − shorter/10 points (not under 4: 15.3 at 48pt tall, 6 at 140, 4 at 160 and up) and brightens about 1.1
//   levels a point of it (+17 for 120 × 48, +6 for 200 × 140).
// - Its spring: in ω 32, damping 0.6 (×1.139, settling ×1.128 on 120 × 48); out ω 16.5, damping 0.5 (dips to 0.978
//   about 200ms after the finger lifts, rests by 350ms).
// The glow's strength brightens Android's glass about 255 levels per unit, a little more for small glass.
export const glassViewPress = {
  spring: [32, 0.6, 16.5, 0.5],
  // Dragged while held, it moves 2.15pt toward a finger 160pt off (1pt for 106 up) and stretches 1.2% along the drag,
  // narrowing 1.3% across it (120 × 48): [stretch per its own length dragged, move per point dragged], no lean.
  pull: [0.009, 0.0134],
  lean: 0,
  wideFrom: 120,
  grow: 16,
  wideGrow: { base: 20, perShorter: 0.1, least: 4 },
  glow: 0.125,
  wideGlowPerLevel: 1 / 254,
  // Dark glass brightens more: +55 under 120pt, 1.15 levels a point grown + 7 from 120 (+25 for 120 × 48, +13 for
  // 200 × 140, +11 for 320 × 200; iOS 27.2 over grey).
  dark: { glow: 0.215, perGrow: 1.15, base: 7 },
  glowSpread: 68,
};

/** How many points a pressed GlassView grows along its longer side, and how strongly it lights. */
export const glassViewPressOf = (width: number, height: number, scheme: GlassScheme = 'light') => {
  const longer = Math.max(width, height);
  const shorter = Math.min(width, height);
  const dark = glassViewPress.dark;
  if (longer < glassViewPress.wideFrom) {
    return { grow: glassViewPress.grow, glow: scheme === 'dark' ? dark.glow : glassViewPress.glow };
  }
  const { base, perShorter, least } = glassViewPress.wideGrow;
  const grow = Math.min(glassViewPress.grow, Math.max(least, base - perShorter * shorter));
  const levels = scheme === 'dark' ? dark.perGrow * grow + dark.base : 1.1 * grow;
  return { grow, glow: levels * glassViewPress.wideGlowPerLevel };
};

export const lensPresets: Record<GlassScheme, GlassMaterial> = {
  dark: {
    blurRadius: 0,
    bezel: 20,
    refraction: 3.86,
    refractionYScale: 0.83,
    topBend: 1.09,
    rimPull: 6.53,
    rimPullBand: 5.45,
    refractOutward: true,
    magnify: 0,
    falloff: -0.59,
    dispersion: 0,
    lightAngle: 90,
    specular: 0.05,
    highlightWidth: 3,
    sharpWidth: 1.2,
    edgeSharp: 0.12,
    toneOn: 1,
    toneBase: 0.06,
    frostBase: 0.045,
    toneGain: 1,
    edgeSoft: 0.06,
    softWidth: 5,
    toneGamma: 1,
    tint: 'rgba(0, 0, 0, 0)',
    fallback: '#2F2F32',
    rim: 'rgba(0, 0, 0, 0.62)',
    rimWidth: 2.2,
    rimOutside: true,
    rimCrisp: true,
    rimSide: 3,
    rimFloor: 0.62,
    shadow: 'rgba(0, 0, 0, 0.3)',
    shadowRadius: 3.8,
    shadowOffset: 7.7,
    shadowGap: 7.3,
    shadowSoft: 1,
    insetSide: 0.14,
    insetSideWidth: 5,
    insetShade: 0.2,
    insetOffset: 10,
    insetBlur: 9,
    outset: 16,
  },
  light: {
    blurRadius: 0,
    bezel: 20,
    refraction: 3.86,
    refractionYScale: 0.83,
    topBend: 1.09,
    rimPull: 6.53,
    rimPullBand: 5.45,
    refractOutward: true,
    magnify: 0,
    falloff: -0.59,
    dispersion: 0,
    lightAngle: 90,
    specular: 0.02,
    highlightWidth: 3,
    sharpWidth: 1.2,
    edgeSharp: 0.06,
    toneOn: 1,
    toneBase: 0.012,
    frostBase: 0.045,
    toneGain: 1,
    edgeSoft: 0,
    softWidth: 5,
    toneGamma: 1,
    tint: 'rgba(0, 0, 0, 0)',
    fallback: '#F4F5F9',
    rim: 'rgba(0, 0, 0, 0.42)',
    rimWidth: 1.8,
    rimOutside: true,
    rimCrisp: true,
    rimSide: 3,
    rimFloor: 0.62,
    shadow: 'rgba(0, 0, 0, 0.11)',
    shadowRadius: 3.8,
    shadowOffset: 7.7,
    shadowGap: 7.3,
    shadowSoft: 1,
    insetSide: 0.06,
    insetSideWidth: 5,
    insetShade: 0.07,
    insetRamp: 3,
    insetOffset: 10,
    insetBlur: 9,
    outset: 16,
  },
};

const softFrost = {
  blurRadius: 8,
  edgeSoft: 0,
  edgeSharp: 0,
  toneOn: 0,
  rim: 'rgba(0, 0, 0, 0)',
  refraction: 0,
  rimPull: 0,
  insetShade: 0,
  insetSide: 0,
};

export const lensFrost: Record<GlassScheme, GlassMaterial> = {
  dark: { ...lensPresets.dark, ...softFrost, tint: 'rgba(232, 232, 235, 0.58)' },
  light: { ...lensPresets.light, ...softFrost, tint: 'rgba(250, 250, 252, 0.55)' },
};

export const lensThumb: Record<GlassScheme, GlassMaterial> = {
  dark: {
    ...lensPresets.dark,
    bumpPeak: 6.05,
    bumpShape: 8.6,
    bumpShapeY: 5,
    bumpCurve: 1,
    bumpInset: 1.04,
    bumpSplit: 0,
    rimPull: 0,
    refraction: 4.2,
    refractionYScale: 1.0,
    topBend: 1.0,
    magnify: 0,
    insetShade: 0.07,
    insetSide: 0,
    dispersion: 2,
    rimPrism: 0.2,
    prismAxis: 0.3,
    toneOn: 0,
    edgeSoft: 0.02,
    edgeSharp: 0.14,
    rim: 'rgba(0, 0, 0, 0.6)',
    shadow: 'rgba(0, 0, 0, 0)',
  },
  light: {
    ...lensPresets.light,
    bumpPeak: 6.05,
    bumpShape: 8.6,
    bumpShapeY: 5,
    bumpCurve: 1,
    bumpInset: 1.04,
    bumpSplit: 0,
    rimPull: 0,
    refraction: 4.2,
    refractionYScale: 1.0,
    topBend: 1.0,
    magnify: 0,
    insetShade: 0.07,
    insetSide: 0,
    dispersion: 2,
    rimPrism: 0.35,
    prismAxis: 0.3,
    toneOn: 0,
    edgeSoft: 0,
    edgeSharp: 0.06,
    shadow: 'rgba(0, 0, 0, 0.06)',
  },
};

export const lensFrostTint: Record<GlassScheme, [number, number, number, number]> = {
  dark: [232, 232, 235, 0.58],
  light: [250, 250, 252, 0.55],
};
