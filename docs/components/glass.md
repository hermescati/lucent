<!-- lucent:component
name: Glass
family: content
order: 1
copies: `expo-glass-effect`
android: The refraction shader that bends, blurs and lights what's behind
exports: GlassView, GlassContainer, GlassBackdrop, isLiquidGlassAvailable, isGlassEffectAPIAvailable
-->

# Glass

The Liquid Glass material. Same API as [`expo-glass-effect`](https://docs.expo.dev/versions/v58.0.0/sdk/glass-effect/):
`GlassView`, `GlassContainer`, `isLiquidGlassAvailable` and `isGlassEffectAPIAvailable`, which are UIKit's
`UIGlassEffect` and `UIGlassContainerEffect`.

- **iOS:** `expo-glass-effect`'s own exports, so you get Apple's glass.
- **Android:** Lucent's glass, a native shader that bends, frosts and lights what's behind it. It's matched against
  iOS 27.2 on the iPhone 18 Pro Max simulator: the material at every size, glass level and colour scheme; the corners;
  how shapes in a container merge; the press; and the animated style changes.

<p align="center">
  <img src="../media/glass.webp" width="540" alt="A glass capsule on Android over a night street with string lights: tapped, it grows and brightens and dips back; held and dragged, it leans after the finger; then it morphs from regular to clear, fades out and comes back" />
</p>

> Try it: in the [playground](../../example), open **Components → Glass**. Every prop below has a row there, with the
> glass sizes and shapes from Apple's iOS 27 kit and the backdrops to compare them over (a photo, white, black, grey,
> stripes, a black-to-white ramp, colours and text).

## Usage

```tsx
import { GlassView } from 'expo-lucent';

<GlassView isInteractive style={{ width: 220, height: 64, borderRadius: 32 }}>
  <Text>Liquid Glass</Text>
</GlassView>;
```

The shape comes from the view's `style`: its size and its corners (`borderRadius`, or each corner's own, start and end
included). As on iOS, the corners are always Apple's continuous curve, whatever `borderCurve` says, and a radius of 0 is
a square corner.

### Blending shapes

Glass inside a `GlassContainer` is drawn as one: shapes closer than `spacing` reach toward each other and merge.

```tsx
import { GlassContainer, GlassView } from 'expo-lucent';

<GlassContainer spacing={24} style={{ flexDirection: 'row', gap: 12 }}>
  <GlassView style={{ width: 72, height: 72, borderRadius: 36 }} />
  <GlassView style={{ width: 72, height: 72, borderRadius: 36 }} />
</GlassContainer>;
```

### Changing style

`glassEffectStyle` can animate from one style to the next, as UIKit's does:

```tsx
<GlassView glassEffectStyle={{ style: expanded ? 'regular' : 'clear', animate: true }} />
```

Without `animationDuration` it moves on UIKit's default spring: about half a second between regular and clear and back
from `none`, faster going to `none`. With one, it's UIKit's ease-in-out over that many seconds.

### What the glass sees (Android)

Glass draws what's behind it, so on Android it needs that content captured. `LucentProvider` captures the whole app, and
Lucent's `Stack` and `NativeTabs` capture their screens, so glass anywhere sees what's behind it without anything
more.

`GlassBackdrop` narrows it: glass inside one sees only what's in it. Use it when the glass should see a particular
layer, such as a photo behind a card in a scrolling feed. On iOS it's a plain `View`.

```tsx
import { GlassBackdrop, GlassView } from 'expo-lucent';

<GlassBackdrop style={{ flex: 1 }}>
  <Image source={photo} style={StyleSheet.absoluteFill} />
  <GlassView style={styles.card} />
</GlassBackdrop>;
```

## Props

### GlassView

| Prop               | Type                                                                        | Default     | Notes                                                                                                |
| ------------------ | --------------------------------------------------------------------------- | ----------- | ---------------------------------------------------------------------------------------------------- |
| `glassEffectStyle` | `'regular' \| 'clear' \| 'none' \| { style, animate?, animationDuration? }` | `'regular'` | `clear` is see-through, lifted and bends at its edge, without frost or shadow. `animate`: see above. |
| `tintColor`        | `ColorValue`                                                                | —           | Tints the glass, inside a container too.                                                             |
| `isInteractive`    | `boolean`                                                                   | `false`     | Pressed, the glass grows, brightens and leans after a dragged finger (see below).                    |
| `colorScheme`      | `'auto' \| 'light' \| 'dark'`                                               | `'auto'`    | The glass's own scheme, whatever the app's.                                                          |

Plus all `View` props. The style's corner props shape the glass: `borderRadius`, `borderTopLeftRadius` and the other
corners, and `borderTopStartRadius` and the other start and end corners, which swap sides right to left.

### GlassContainer

| Prop      | Type     | Default | Notes                                                          |
| --------- | -------- | ------- | -------------------------------------------------------------- |
| `spacing` | `number` | `0`     | How close shapes must come before they reach toward and merge. |

Plus all `View` props.

### GlassBackdrop

Lucent's own (Android). All `View` props.

### Functions

| Function                      | iOS                              | Android                              |
| ----------------------------- | -------------------------------- | ------------------------------------ |
| `isLiquidGlassAvailable()`    | `true` on iOS 26+                | `true` on Android 13+, `false` below |
| `isGlassEffectAPIAvailable()` | Whether the glass API is present | Always `true`                        |

## Android behaviour

All measured on iOS 27.2 and matched against it on Android:

- **The material changes with size**, as iOS 27's does: glass up to about 64pt on its shorter side keeps the bars'
  near-sharp look; larger glass frosts fully by 200pt, casts a deeper shadow (8pt down, its blur and strength growing
  with size) and, in dark mode, darkens. Over flat backdrops and a black-to-white ramp it's within a few levels of iOS
  at every size, glass level (Clear, Default, Tinted) and scheme.
- **The glass level:** iOS's Liquid Glass setting (Clear to Tinted) is `LucentProvider`'s `glassOpacity` on Android;
  see [Theming](../theming.md).
- **Clear glass** keeps the backdrop sharp and lifted (`32 + 0.95` of it) and bends it over its edge, more for larger
  glass.
- **A tint** is drawn as iOS draws it, dimmed in light mode by how dark the glass reads.
- **Corners** are Apple's continuous curve; capsules and rounded rectangles trace iOS's within half a point.
- **In a container**, shapes join with a round fillet as UIKit's do, and the container draws in its first tint.
- **The press** (`isInteractive`):
  - Glass under 120pt along its longer side grows 16pt along it. From 120pt the growth falls with the shorter side, to
    4pt for 160pt and up. Whatever is inside grows with it.
  - It brightens at once, more in dark mode and more for small glass.
  - It springs in and settles, and let go, it dips just below its size and back: the same timing as iOS's, frame by
    frame.
  - Dragged while held, it leans after the finger: 2pt for a finger 160pt away.
- **Style changes** follow iOS's curves within about 10%. One that comes back mid-fade turns from where the glass is.
- **Reduce Motion** (animations removed): as on iOS, the pressed glass doesn't grow or move but still brightens, and
  style changes animate as before.
- **TalkBack** doesn't stop on the glass, as VoiceOver doesn't; what's inside it reads as usual.

## Solid fallback

Below Android 13, with high-contrast text, or with `setGlassFallback('solid')`, glass is drawn as One UI 9's opaque
surface: white in light mode and near-black in dark, with a soft shadow and a hairline. Clear draws the same. A tint
fills it, a press shades it rather than growing it, and a container's shapes stay separate. High-contrast text is also
the closest Android has to iOS's Increase Contrast, which makes iOS's glass near-opaque.

## Platform differences

- **Glass on glass** works one layer deep: glass sees glass behind it, but not glass behind that.
- **Opacity:** as with Expo, an opacity below 1 on the glass or a parent can stop it rendering. Animate a wrapper's
  opacity instead.
- **Clear glass over sharp black-and-white detail**, at small sizes: iOS's frost leans toward white in light mode and
  toward black in dark; Lucent's stays a little closer to the middle (about 12–15 levels at the extremes).
- **In a container:**
  - Shapes about to merge don't reach toward each other in points as iOS's do; they join once close enough.
  - Its pressable shapes share one growth.
  - A single shape set to `none` goes at once rather than fading, since the container draws all its shapes as one.
- **Reduce Motion** is read when the app starts; iOS follows it live.
