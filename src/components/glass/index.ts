import { RootBackdrop } from '../../core/glass/RootBackdrop';
import { registerRoot } from '../../theme/hosts';

// The backdrop glass on Android sees, around the whole app (a pass-through on iOS).
registerRoot(RootBackdrop);

export { GlassBackdrop } from './GlassBackdrop';
export { GlassContainer } from './GlassContainer';
export { GlassView } from './GlassView';
export { isGlassEffectAPIAvailable, isLiquidGlassAvailable, setGlassFallback } from './helpers/availability';
export type { GlassFallback } from './helpers/fallback';
export type {
  GlassColorScheme,
  GlassContainerProps,
  GlassEffectStyleConfig,
  GlassStyle,
  GlassViewProps,
} from 'expo-glass-effect';
