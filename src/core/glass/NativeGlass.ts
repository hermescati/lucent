import { requireNativeView } from 'expo';
import type { ColorValue, ViewProps } from 'react-native';
import Animated from 'react-native-reanimated';

export interface NativeGlassViewProps extends ViewProps {
  group?: string;
  underlay?: string;
  overlay?: string;
  shapes?: number[];
  // One of `shapes` stretched as a whole about its middle (a circle into an ellipse), toward a finger dragged off it:
  // [index, across, down]; `shapes` keeps its unstretched size.
  shapePull?: number[];
  inset?: number;
  cornerRadius?: number;
  blend?: number;
  blurRadius?: number;
  bezel?: number;
  refraction?: number;
  refractOutward?: boolean;
  refractOutwardY?: boolean;
  refractionYScale?: number;
  falloff?: number;
  bumpPeak?: number;
  bumpShape?: number;
  bumpInset?: number;
  bumpSplit?: number;
  bumpShapeY?: number;
  bumpCurve?: number;
  dispersion?: number;
  magnify?: number;
  magnifyY?: number;
  frostMagnify?: number;
  saturation?: number;
  adaptive?: number;
  dim?: number;
  lightAngle?: number;
  specular?: number;
  highlightWidth?: number;
  edgeSharp?: number;
  edgeSoft?: number;
  sharpWidth?: number;
  softWidth?: number;
  glowX?: number;
  glowY?: number;
  glowSpread?: number;
  glowStrength?: number;
  // Which of `shapes` the glow stays inside; the first, without it.
  glowShape?: number;
  shadowRadius?: number;
  shadowOffset?: number;
  shadowSpread?: number;
  shadowGap?: number;
  shadowSoft?: number;
  insetSide?: number;
  insetSideWidth?: number;
  insetRamp?: number;
  pinch?: number;
  pinchWidth?: number;
  pinchSpread?: number;
  rimPrism?: number;
  rimWidth?: number;
  rimOutside?: boolean;
  rimSide?: number;
  rimFloor?: number;
  rimCrisp?: boolean;
  rimOptic?: boolean;
  rimOpticTop?: number;
  rimOpticDarken?: number;
  haze?: number;
  hazeRadius?: number;
  hazeLift?: number;
  edgeAxis?: number;
  prismAxis?: number;
  prismShift?: number;
  insetShade?: number;
  insetOffset?: number;
  insetBlur?: number;
  pinchLeft?: number;
  pinchRight?: number;
  sampleMaxX?: number;
  ellipse?: number;
  // A lens moving fast, lopsided (GlassShader's droplet): one end narrowed toward its tip (sign: + right), the top half
  // squashed in and the bottom half pushed out.
  dropletTaper?: number;
  dropletTop?: number;
  dropletBottom?: number;
  continuous?: number;
  wallSide?: number;
  wallRound?: number;
  wallLead?: number;
  topBend?: number;
  topDepth?: number;
  chroma?: number;
  pullBottom?: number;
  pullBand?: number;
  pullTop?: number;
  pullTopBand?: number;
  rimOut?: number;
  rimOutBand?: number;
  rimPull?: number;
  rimPullBand?: number;
  wideRadius?: number;
  wideMix?: number;
  frost?: number;
  frostClear?: number;
  frostRadius?: number;
  // A blur on top of `blurRadius` that eases off down the view: this much at the top, easing off from `fadeFrom` to
  // nothing at `fadeTo` (dp from the view's top).
  fadeBlur?: number;
  fadeFrom?: number;
  fadeTo?: number;
  toneBase?: number;
  toneGain?: number;
  toneGamma?: number;
  toneOn?: number;
  frostBase?: number;
  frostGain?: number;
  frostGamma?: number;
  frostChroma?: number;
  // iOS 27's Liquid Glass setting, past the tone: how much backdrop Clear lets back through (on the glass, under the
  // frost), and how far Tinted leans toward the glass's own result over white (+) or black (−).
  levelClear?: number;
  levelFrostClear?: number;
  levelLean?: number;
  toneBow?: number;
  frostBow?: number;
  tonePre?: boolean;
  sampleBackdrop?: boolean;
  onBackdropLuma?: (event: { luma: number }) => void;
  frostLeft?: number;
  frostTop?: number;
  frostRight?: number;
  frostBottom?: number;
  clipLeft?: number;
  clipTop?: number;
  clipRight?: number;
  clipBottom?: number;
  clipScaleX?: number;
  clipScaleY?: number;
  clipSoft?: number;
  clipOn?: number;
  clipContent?: boolean;
  aboveTone?: boolean;
  radiusBottom?: number;
  /** A GlassView's corners, top-left, top-right, bottom-right, bottom-left (0 square); unset, cornerRadius's. */
  cornerRadii?: number[];
  /** Merge shapes with a round fillet (GlassContainer's), not the quadratic blend. */
  blendRound?: boolean;
  tint?: ColorValue;
  rim?: ColorValue;
  fallback?: ColorValue;
  // Drawn solid: the frost's colour, an outline and a drop shadow in place of the glass's (GlassPlain).
  fallbackPill?: ColorValue;
  fallbackRim?: ColorValue;
  fallbackRimWidth?: number;
  // Drawn solid, how many points at its bottom it fades out over, to clear.
  fallbackFade?: number;
  // Fading at its top instead.
  fallbackFadeTop?: boolean;
  fallbackShadow?: ColorValue;
  fallbackShadowRadius?: number;
  fallbackShadowOffset?: number;
  shadow?: ColorValue;
  plain?: boolean;
  alphaPass?: boolean;
  lift?: boolean;
  // Lifted glass draws in layers, each over the lower ones whatever the tree's order (a sheet's over the tab bar).
  liftLayer?: number;
  outset?: number;
  presence?: number;
  glassTint?: ColorValue;
  tintDarken?: number;
  tintMix?: number;
  /** How much the tint is scaled down where the glass reads dark (0 none). */
  tintScale?: number;
  interactive?: boolean;
  pressScale?: number;
  pressGrow?: number;
  pressGlow?: number;
  pressGlowSpread?: number;
  // The press's light drawn over the glass's children, not in the glass under them: a sheet's rows and page background.
  pressGlowOver?: boolean;
  pressShapes?: number[];
  // A gesture taking the touch over (a sheet's drag) leaves the press on and following the finger until it lifts, as
  // iOS 27.2 keeps a sheet's bar button pressed while the button's touch drags the sheet. Lucent's own.
  holdPress?: boolean;
  // Per surface: the press spring [in ω, in damping, out ω, out damping], how much it leans toward the finger (1, or 0),
  // and a pull from where the finger went down [stretch per its own length dragged, shift per point].
  pressSpring?: number[];
  pressLean?: number;
  // How far the press's light follows the finger from the middle (0 to 1; 0.35 unset).
  pressFollow?: number;
  pressPull?: number[];
}

interface NativeGlassBlurProps extends ViewProps {
  radius?: number;
}

export interface NativeGlassBackdropProps extends ViewProps {
  group?: string;
  offscreen?: boolean;
  saturation?: number;
  brightness?: number;
}

export const NativeGlassView = requireNativeView<NativeGlassViewProps>('Lucent', 'LucentGlassView');

export const AnimatedNativeGlassView = Animated.createAnimatedComponent(NativeGlassView);

export const NativeGlassBackdrop = requireNativeView<NativeGlassBackdropProps>('Lucent', 'LucentGlassBackdropView');

export const AnimatedNativeGlassBackdrop = Animated.createAnimatedComponent(NativeGlassBackdrop);

interface NativeGlassLayerProps extends ViewProps {
  group?: string;
}

/** Where a backdrop's raised layers (a sheet) draw: laid over what's drawn after the backdrop, such as the tab bar. */
export const NativeGlassLayer = requireNativeView<NativeGlassLayerProps>('Lucent', 'LucentGlassLayerView');

export const NativeGlassBlur = requireNativeView<NativeGlassBlurProps>('Lucent', 'LucentGlassBlurView');

export const AnimatedNativeGlassBlur = Animated.createAnimatedComponent(NativeGlassBlur);
