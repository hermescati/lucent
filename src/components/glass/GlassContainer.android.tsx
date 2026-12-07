import type { GlassContainerProps } from 'expo-glass-effect';
import { useCallback, useMemo, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';

import { ContainerContext, type GlassShape } from './helpers/shared';
import { NativeGlassView } from '../../core/glass/NativeGlass';
import { useGlassMaterial } from '../../core/glass/material';
import { glassViewPress, glassViewPressOf } from '../../core/glass/presets';

const maxShapes = 4;
const containerBlend = { base: 8, perSpacing: 0.45 };

export const GlassContainer = ({ spacing = 0, children, ...rest }: GlassContainerProps) => {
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

  const visible = Object.values(shapes)
    .filter((shape) => shape.style !== 'none')
    .slice(0, maxShapes);
  // One material for every shape, as UIKit's container draws them as one: sized by the largest shape's shorter side,
  // in the first tint a shape asks for.
  const material = useGlassMaterial(
    visible.some((shape) => shape.style === 'regular') ? 'regular' : 'clear',
    'auto',
    Math.max(0, ...visible.map((shape) => Math.min(shape.width, shape.height))),
  );
  const tint = visible.find((shape) => shape.tint !== undefined)?.tint;
  // With Reduce Motion, pressed glass only brightens, as iOS's.
  const reduceMotion = useReducedMotion();

  return (
    <ContainerContext.Provider value={context}>
      <NativeGlassView
        {...material}
        lift
        glassTint={tint}
        presence={visible.length > 0 ? 1 : 0}
        // UIKit's bridge between shapes `spacing` apart: a round fillet this wide (fitted at spacing 20 and 40).
        blend={spacing > 0 ? containerBlend.base + containerBlend.perSpacing * spacing : 0}
        blendRound
        continuous={1}
        cornerRadius={Math.max(0, ...visible.map((shape) => shape.radius))}
        pressSpring={glassViewPress.spring}
        // One growth for the whole container (the native press takes one): its largest pressable shape's.
        pressGrow={
          reduceMotion
            ? 0
            : Math.max(
                0,
                ...visible
                  .filter((shape) => shape.interactive)
                  .map((shape) => glassViewPressOf(shape.width, shape.height).grow),
              )
        }
        pressGlowSpread={glassViewPress.glowSpread}
        pressShapes={visible.map((shape) => (shape.interactive ? glassViewPressOf(shape.width, shape.height).glow : 0))}
        shapes={
          visible.length > 0
            ? visible.flatMap((shape) => [shape.x, shape.y, shape.x + shape.width, shape.y + shape.height])
            : [0, 0, 0, 0]
        }
        {...rest}>
        {children}
      </NativeGlassView>
    </ContainerContext.Provider>
  );
};
