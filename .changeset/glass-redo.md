---
'expo-lucent': patch
---

Glass on Android matched to iOS 27.2's `GlassView` and `GlassContainer`, measured on the simulator:

- the material changes with the glass's size, as iOS 27's does: larger glass frosts fully, casts a deeper shadow and darkens in dark mode, within a few levels of iOS at every glass level and scheme;
- clear glass keeps the backdrop sharp and lifted and bends it over its edge;
- tints are drawn as iOS draws them, inside a container too (a container's tint was ignored);
- every corner prop shapes the glass, start and end included, on Apple's continuous curve; a radius of 0 is a square corner, no longer a capsule;
- a container's shapes merge with a round fillet as UIKit's do;
- the press grows the glass by its size (16pt under 120pt, less for larger glass), brightens it as iOS's does (more in dark mode), springs in and dips back on iOS's timing, and leans after a dragged finger;
- `glassEffectStyle` with `animate` morphs between regular and clear and fades to and from `none` on UIKit's curves, for a lone `GlassView` and in a container;
- Reduce Motion stops the press growing and leaning, as on iOS.

`LucentProvider` now captures the whole app for glass to see, so `GlassView` works anywhere without a `GlassBackdrop`.
