import type { GlassColorScheme, GlassStyle } from 'expo-glass-effect';
import { PixelRatio, StyleSheet } from 'react-native';

import { clearPresets } from './presets';
import { useLucentTheme, type LucentTheme } from '../../theme/LucentProvider';
import { colorTint, glass, glassOpacity, glassSize, glassViewTint } from '../../theme/tokens';

// The level's way from the default glass: toward the backdrop below it (Clear), toward white or black above (Tinted).
const levelOf = (scheme: LucentTheme['scheme'], amount: number) => {
  const level = Math.min(1, Math.max(0, amount));
  const clear = Math.max(0, 1 - level / glassOpacity.default);
  const tinted = Math.max(0, (level - glassOpacity.default) / (1 - glassOpacity.default));
  return {
    levelClear: glassOpacity.clear[scheme][0] * clear,
    levelFrostClear: glassOpacity.clear[scheme][1] * clear,
    levelLean: glassOpacity.tinted[scheme] * tinted,
  };
};

// iOS 27's outline and haze (see `glass.edge`, `glass.haze`), which every regular glass shares.
export const glassEdge = (scheme: LucentTheme['scheme']) => ({
  rimOutside: true,
  rimOptic: true,
  rimWidth: glass.edge.width * PixelRatio.get(),
  rimOpticTop: glass.edge.top[scheme],
  rimOpticDarken: glass.edge.darken[scheme],
});

// Drawn solid (below Android 13, or with high-contrast text), every glass is One UI 9's surface: opaque, with a pill
// for its frost, a soft drop shadow and a hairline.
const solidPaint = (color: LucentTheme['color']) => ({
  fallback: color.barFallback,
  fallbackPill: color.barFallbackPill,
  fallbackShadow: color.barFallbackShadow,
  fallbackRim: color.barFallbackRim,
  fallbackRimWidth: StyleSheet.hairlineWidth,
  fallbackShadowRadius: glass.fallbackShadow.radius,
  fallbackShadowOffset: glass.fallbackShadow.offset,
});

export const regularMaterial = ({ scheme, color, glassOpacity: level }: LucentTheme) => ({
  blurRadius: glass.haze.blur,
  haze: glass.haze.weight[scheme],
  hazeRadius: glass.haze.radius,
  bezel: glass.bezel[scheme],
  refraction: glass.refraction[scheme],
  pullBottom: glass.pullBottom[scheme],
  pullBand: glass.pullBand[scheme],
  pullTop: glass.pullTop[scheme],
  pullTopBand: glass.pullTopBand[scheme],
  refractionYScale: glass.refractionYScale[scheme],
  wideRadius: glass.wideRadius[scheme],
  wideMix: glass.wideMix[scheme],
  chroma: glass.chroma[scheme],
  toneOn: glass.tone[scheme].on,
  toneBase: glass.tone[scheme].base,
  toneGain: glass.tone[scheme].gain,
  toneGamma: glass.tone[scheme].gamma,
  frostBase: glass.tone[scheme].frostBase,
  frostGain: glass.tone[scheme].frostGain,
  frostGamma: glass.tone[scheme].frostGamma,
  frostChroma: glass.tone[scheme].frostChroma,
  toneBow: glass.tone[scheme].bow,
  frostBow: glass.tone[scheme].frostBow,
  // Dark is toned before the haze's blur, so detail averages as iOS 27's dark glass does (darker than flat). Light's
  // tone only shapes the pill, after the haze, which keeps its own averaging (HAZE_IN_SHADER).
  tonePre: scheme === 'dark',
  falloff: glass.falloff[scheme],
  dispersion: glass.dispersion,
  saturation: glass.saturation[scheme],
  adaptive: glass.adaptive[scheme],
  lightAngle: glass.lightAngle,
  specular: glass.specular,
  highlightWidth: glass.highlightWidth,
  edgeSharp: glass.edgeSharp,
  edgeSoft: glass.edgeSoft[scheme],
  sharpWidth: glass.sharpWidth,
  softWidth: glass.softWidth,
  shadowRadius: glass.shadowRadius[scheme],
  shadowOffset: glass.shadowOffset[scheme],
  shadowSpread: glass.shadowSpread[scheme],
  tint: color.barTint,
  ...levelOf(scheme, level),
  ...solidPaint(color),
  shadow: color.barShadow,
  rimSide: glass.rimSide,
  ...glassEdge(scheme),
  insetShade: glass.insetShade[scheme],
  insetOffset: glass.insetOffset,
  insetBlur: glass.insetBlur,
  tintDarken: colorTint[scheme].darken,
  tintMix: colorTint[scheme].mix,
});

const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;

// A value from a [shorter side, value] table, read in a straight line between its points and held past either end.
const atSide = (table: readonly (readonly [number, number])[], side: number) => {
  if (side <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) {
    const [s1, v1] = table[i];
    if (side <= s1) {
      const [s0, v0] = table[i - 1];
      return v0 + ((v1 - v0) * (side - s0)) / (s1 - s0);
    }
  }
  return table[table.length - 1][1];
};

// iOS 27's GlassView at its size (`glassSize`): from its shorter side, the shadow, how frosted it is and, in dark mode,
// its tone. The drawing reaches past the glass by the shadow's tail.
export const sizedGlass = (scheme: LucentTheme['scheme'], side: number, level: number = glassOpacity.default) => {
  const size = glassSize[scheme];
  const sigma = atSide(size.sigma, side);
  // The near-sharp share, scaled by the glass level: more of it toward Clear, none at Tinted.
  const at = Math.min(1, Math.max(0, level));
  const sharpScale =
    at <= glassOpacity.default
      ? 1 + (glassSize.clearSharp[scheme] - 1) * (1 - at / glassOpacity.default)
      : 1 - (at - glassOpacity.default) / (1 - glassOpacity.default);
  const sharp = Math.min(1, (1 - atSide(size.haze, side)) * sharpScale);
  // How far toward Clear (1 at Clear) or Tinted (1 at Tinted) the level is.
  const clearness = Math.max(0, 1 - at / glassOpacity.default);
  const tintedness = Math.max(0, (at - glassOpacity.default) / (1 - glassOpacity.default));
  return {
    shadow: `rgba(0, 0, 0, ${atSide(size.shadow, side)})`,
    shadowRadius: sigma,
    shadowOffset: glassSize.shadowOffset,
    shadowSpread: 0,
    shadowSoft: 2,
    outset: Math.max(glass.pad, Math.ceil(glassSize.shadowOffset + sigma * 2.5)),
    haze: 1 - sharp,
    // Toward Clear, large glass frosts with a narrower blur (iOS keeps the photo's lights as blobs and text lines).
    hazeRadius: mix(glass.haze.radius, atSide(glassSize.clearHazeRadius, side), clearness),
    toneGain:
      'clearToneGain' in size
        ? mix(
            mix(atSide(size.toneGain, side), atSide(size.clearToneGain, side), clearness),
            atSide(size.tintedToneGain, side),
            tintedness,
          )
        : atSide(size.toneGain, side),
    ...('toneBow' in size
      ? {
          toneBow: mix(
            mix(atSide(size.toneBow, side), atSide(size.clearToneBow, side), clearness),
            atSide(size.tintedToneBow, side),
            tintedness,
          ),
          // Dark Tinted is its tone above, not a lean toward black; the lean also halved its colour, as iOS's Tinted
          // does (chroma over the photo 7 against Default's 14).
          levelLean: 0,
          chroma: glass.chroma[scheme] * (1 - glassSize.dark.tintedChroma * tintedness),
        }
      : null),
    ...('toneBase' in size ? { toneBase: atSide(size.toneBase, side) } : null),
    hazeLift: mix('hazeLift' in size ? atSide(size.hazeLift, side) : 0.2, glassSize.tintedLift, tintedness),
    ...('toneAfterFrom' in size && (side >= size.toneAfterFrom || tintedness > 0) ? { tonePre: false } : null),
  };
};

// iOS 27's clear GlassView (simulator, 2026-12-07), the same in light and dark and at every size: the backdrop kept
// sharp and lifted, 32 + 0.95 of it (black 32, grey 154, white 255), no shadow, the regular glass's outline, and its
// edge bending what's behind over about 16pt, without colour fringes.
const clearGlass = (scheme: LucentTheme['scheme'], side: number) => ({
  tint: 'rgba(0, 0, 0, 0)',
  toneOn: 1,
  toneBase: glass.clear.toneBase,
  toneGain: glass.clear.toneGain,
  toneGamma: 1,
  toneBow: 0,
  tonePre: false,
  bezel: atSide(glass.clear.bezel, side),
  refraction: atSide(glass.clear.refraction, side),
  dispersion: 0,
  shadow: 'rgba(0, 0, 0, 0)',
  shadowRadius: 0,
  ...glassEdge(scheme),
});

// The regular or clear glass material for a GlassView-style surface, in the app's theme.
export const useGlassMaterial = (style: GlassStyle, colorScheme: GlassColorScheme = 'auto', side = 0) => {
  const theme = useLucentTheme(undefined, colorScheme);
  if (style === 'clear') {
    return { ...clearPresets[theme.scheme], ...solidPaint(theme.color), ...clearGlass(theme.scheme, side) };
  }
  return {
    ...regularMaterial(theme),
    rimSide: glass.outlineSide,
    ...glassEdge(theme.scheme),
    ...sizedGlass(theme.scheme, side, theme.glassOpacity),
    ...(theme.scheme === 'light'
      ? { tintDarken: glassViewTint.light.darken, tintScale: glassViewTint.light.scale }
      : null),
  };
};
