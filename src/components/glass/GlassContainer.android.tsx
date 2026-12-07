import type { GlassContainerProps } from 'expo-glass-effect';
import { useCallback, useMemo, useState, type ComponentRef, type Ref } from 'react';
import { useAnimatedProps, useReducedMotion } from 'react-native-reanimated';

import { ContainerContext, type GlassShape } from './helpers/shared';
import { useGlassStyleMotion } from './helpers/styleMotion';
import { AnimatedNativeGlassView } from '../../core/glass/NativeGlass';
import { useGlassMaterial } from '../../core/glass/material';
import { glassMorph, glassMorphAt } from '../../core/glass/morph';
import { glassViewPress, glassViewPressOf } from '../../core/glass/presets';
import { useLucentTheme } from '../../theme/LucentProvider';

const maxShapes = 4;
const containerBlend = { base: 8, perSpacing: 0.45 };

export const GlassContainer = ({ spacing = 0, children, ref, ...rest }: GlassContainerProps) => {
  const [shapes, setShapes] = useState<Record<string, GlassShape>>({});

  const set = useCallback((id: string, shape: GlassShape | null) => {
    setShapes((current) => {
      if (!shape) {
        const { [id]: _removed, ...others } = current;
        return others;
      }
      return { ...current, [id]: shape };
    });
  }, []);
  const context = useMemo(() => ({ set }), [set]);

  const all = Object.values(shapes).slice(0, maxShapes);
  const visible = all.filter((shape) => shape.style !== 'none');
  // Gone to none, the shapes keep their outline while the glass fades out of it.
  const drawn = visible.length > 0 ? visible : all;
  // One material for every shape, as UIKit's container draws them as one: regular if any shape is, sized by the largest
  // shape's shorter side, morphing between regular and clear as GlassView's does, moving as the shape that changed
  // asks (the first that animates).
  const shorter = Math.max(0, ...drawn.map((shape) => Math.min(shape.width, shape.height)));
  const morph = glassMorph(useGlassMaterial('regular', 'auto', shorter), useGlassMaterial('clear', 'auto', shorter));
  const style =
    visible.length === 0 ? 'none' : visible.some((shape) => shape.style === 'regular') ? 'regular' : 'clear';
  const motion = all.find((shape) => shape.animate);
  const { clearness, presence } = useGlassStyleMotion(style, motion !== undefined, motion?.duration ?? 0);
  const animatedProps = useAnimatedProps(() => ({
    presence: presence.get(),
    ...glassMorphAt(morph, clearness.get()),
  }));
  const tint = visible.find((shape) => shape.tint !== undefined)?.tint;
  // With Reduce Motion, pressed glass only brightens, as iOS's.
  const reduceMotion = useReducedMotion();
  const { scheme } = useLucentTheme();

  return (
    <ContainerContext.Provider value={context}>
      <AnimatedNativeGlassView
        ref={ref as unknown as Ref<ComponentRef<typeof AnimatedNativeGlassView>>}
        {...morph.same}
        lift
        animatedProps={animatedProps}
        glassTint={tint}
        // UIKit's bridge between shapes `spacing` apart: a round fillet this wide (fitted at spacing 20 and 40).
        blend={spacing > 0 ? containerBlend.base + containerBlend.perSpacing * spacing : 0}
        blendRound
        continuous={1}
        cornerRadius={Math.max(0, ...drawn.map((shape) => shape.radius))}
        pressSpring={glassViewPress.spring}
        // One growth for the whole container (the native press takes one): its largest pressable shape's.
        pressGrow={
          reduceMotion
            ? 0
            : Math.max(
                0,
                ...drawn
                  .filter((shape) => shape.interactive)
                  .map((shape) => glassViewPressOf(shape.width, shape.height).grow),
              )
        }
        pressGlowSpread={glassViewPress.glowSpread}
        pressShapes={drawn.map((shape) =>
          shape.interactive ? glassViewPressOf(shape.width, shape.height, scheme).glow : 0,
        )}
        shapes={
          drawn.length > 0
            ? drawn.flatMap((shape) => [shape.x, shape.y, shape.x + shape.width, shape.y + shape.height])
            : [0, 0, 0, 0]
        }
        {...rest}>
        {children}
      </AnimatedNativeGlassView>
    </ContainerContext.Provider>
  );
};
