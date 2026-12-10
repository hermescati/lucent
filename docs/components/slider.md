<!-- lucent:component
name: Slider
family: controls
order: 4
copies: `@expo/ui`
android: The thin track with a glass-lens thumb
exports: Slider
-->

# Slider

Pick a number from a range by dragging. The API is the universal `Slider` from
[`@expo/ui`](https://docs.expo.dev/versions/v58.0.0/sdk/ui/), with SwiftUI's own slider options added as optional
props: a tint, value icons at the ends, ticks, a neutral value, limits within the range, and iOS 26's thumbless style.

- **iOS:** SwiftUI's `Slider`, through Lucent's own small Swift view (`@expo/ui`'s exposes none of iOS 26's slider
  options), so what's drawn is exactly iOS's.
- **Android:** Lucent's recreation, measured against iOS 27.2 on the iPhone 18 Pro Max simulator: the track, the thumb
  and its shadow, the glass lens it turns into while held, the ticks and icons, and every motion, frame by frame.

<p align="center">
  <img src="../media/slider.webp" width="540" alt="Lucent's slider on Android in dark mode over a photo, with sun icons: the thumb is pressed into a glass lens, dragged past the right end, where the track stretches and the icon bounces, back past the left end, then to the middle and let go, shrinking back to the thumb" />
</p>

> Try it: in the [playground](../../example), open **Components → Sliders**. Every prop below has a row there, **Behind
> the slider** puts a photo, white, black or text under it, **In a list** shows two sliders as Settings rows, and the
> page shows the code for what you set.

## Usage

```tsx
import { Slider } from 'expo-lucent';

const [volume, setVolume] = useState(0.5);

<Slider value={volume} onValueChange={setVolume} accessibilityLabel="Volume" />;
```

With a range, a step and icons at the ends:

```tsx
<Slider
  value={size}
  onValueChange={setSize}
  min={0}
  max={6}
  step={1}
  minimumValueIcon={{ sf: 'textformat.size.smaller', md: 'text_decrease' }}
  maximumValueIcon={{ sf: 'textformat.size.larger', md: 'text_increase' }}
  accessibilityLabel="Text Size"
/>
```

The slider stretches to the width of its parent. In a `List` section it lays itself out as a row, as in Settings →
Display & Brightness.

## Props

| Prop                 | Type                                            | Default       | Notes                                                                                                                                                                                                              |
| -------------------- | ----------------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `value`              | `number`                                        | —             | The current value. Required. Set from code, the thumb jumps there, as on iOS.                                                                                                                                      |
| `onValueChange`      | `(value: number) => void`                       | —             | Called as the value changes during a drag. Required.                                                                                                                                                               |
| `min`                | `number`                                        | `0`           |                                                                                                                                                                                                                    |
| `max`                | `number`                                        | `1`           |                                                                                                                                                                                                                    |
| `step`               | `number`                                        | —             | Snaps to `min`, `min + step`, … `max`, with a tick at each step, as iOS 26 draws them. Leave it out for a continuous slider.                                                                                       |
| `disabled`           | `boolean`                                       | `false`       | The slider at half opacity, ignoring touches.                                                                                                                                                                      |
| `testID`             | `string`                                        | —             |                                                                                                                                                                                                                    |
| `modifiers`          | `ModifierConfig[]`                              | —             | iOS only: `@expo/ui/swift-ui` modifiers. Ignored on Android.                                                                                                                                                       |
| `tintColor`          | `string`                                        | the app's     | Lucent. The fill's colour. Without it, `LucentProvider`'s `tintColor`.                                                                                                                                             |
| `minimumValueIcon`   | `{ sf?: SFSymbol; md?: AndroidSymbol }`         | —             | Lucent. A symbol at the minimum end, as SwiftUI's `minimumValueLabel`: `sf` on iOS, `md` on Android.                                                                                                               |
| `maximumValueIcon`   | `{ sf?: SFSymbol; md?: AndroidSymbol }`         | —             | Lucent. The same at the maximum end.                                                                                                                                                                               |
| `accessibilityLabel` | `string`                                        | —             | Lucent. What screen readers call the slider, as SwiftUI's slider label. Never drawn.                                                                                                                               |
| `onSlidingStart`     | `(value: number) => void`                       | —             | Lucent. Called when the thumb is pressed, as SwiftUI's `onEditingChanged(true)`.                                                                                                                                   |
| `onSlidingComplete`  | `(value: number) => void`                       | —             | Lucent. Called when it's let go, as `onEditingChanged(false)`.                                                                                                                                                     |
| `lowerLimit`         | `number`                                        | —             | Lucent. The lowest value the thumb reaches; the track still runs from `min` (iOS 26's `enabledBounds`).                                                                                                            |
| `upperLimit`         | `number`                                        | —             | Lucent. The highest value it reaches.                                                                                                                                                                              |
| `neutralValue`       | `number`                                        | —             | Lucent. Where the fill starts, in place of `min`: a balance or an offset filling either way (iOS 26's `neutralValue`).                                                                                             |
| `ticks`              | `number \| { value: number; label?: string }[]` | —             | Lucent. Dots under the track: a count spread evenly, or each tick's value. The thumb lands on them, unless any has a label (then they only mark values, as on iOS). Labels are for screen readers only, as on iOS. |
| `thumb`              | `'automatic' \| 'hidden'`                       | `'automatic'` | Lucent. `hidden` draws a thicker track and no thumb, as a media scrubber (iOS 26's `sliderThumbVisibility`): touched anywhere, the track thickens and drags.                                                       |
| `style`              | `StyleProp<ViewStyle>`                          | —             | Layout only: margins and alignment.                                                                                                                                                                                |

## Android behaviour

All measured on iOS 27.2:

- **Size:** 31pt tall at every text size, with a 6pt track (7pt thumbless) and a 37×24 white thumb that stays inside
  the track's ends, with the kit's two-layer shadow. Icons sit at the body text size, 2pt in from the ends and 10pt
  from the track, and grow with the text.
- **Track and ticks** blend into what's behind, as iOS's do: multiplied in light mode, screened in dark. Ticks are 3pt
  dots 8.5pt below the track; the one under the resting thumb is hidden.
- **Press:** only the thumb grabs (within 4pt of its sides); a touch on the track does nothing. Pressed, the thumb
  lifts into a 58×38 clear glass lens at once (a spring of ω 30, ζ 0.62), and `onSlidingStart` fires.
- **Drag:** the thumb stays put for the first 10pt, as SwiftUI's drag does, then follows the finger one to one from
  there. The lens widens and flattens with speed, up to 14% each way. With a `step` (or `ticks`), it resists near each value and flows between them, flipping at halfway with a
  haptic tick. Past an end it rubber-bands, at most about 10pt out, and the track stretches after it, thinning as it's pulled, with its ticks riding along. Dragged onto the minimum or the maximum (not a limit), that end's value icon bounces: ×1.26, then a
  small dip, settled in about 0.7s.
- **Thumbless:** the value runs the track's full length. Touched anywhere on it, the track thickens from 7 to 16.7pt
  (about 180ms) and drags as the thumb does, from where it was touched; past an end the track stretches and thins (by
  about 16%), with no fill beyond it; let go, it thins back.
- **Release:** the lens shrinks back to the thumb (ω 11.5, ζ 0.72, a 3% dip), frosting white as it goes, and
  `onSlidingComplete` fires. Off a step it springs to the step; past an end, back to it.
- **In a list** the slider is a row of iOS's height, inset as Settings draws it, with the separator inset at both ends.
- **Reduce Motion:** no lens, as on iOS: the thumb keeps its shape while held. The drag, the pull toward steps, the
  rubber band and the spring back stay.
- **Increase Contrast** (Android's high-contrast text) strengthens the fill alone, as iOS's does: system blue becomes
  #0654A3 in light mode and #75BAFF in dark; other tints darken by a fifth in light mode and brighten by a quarter in
  dark.
- **Right to left:** mirrored: the fill runs from the right and the icons swap ends.
- **TalkBack** reads an adjustable slider with its `accessibilityLabel` and value; swiping up or down moves it by a
  `step`, or a tenth of the range without one. The touch area reaches 48dp tall.

### Differences from iOS

- **Icons** are Material Symbols, chosen with `md`. Material flips directional glyphs (walk, run) in right to left;
  SF keeps the tortoise and hare facing the same way.
- **Screen readers:** VoiceOver also reads iOS's value icons by their symbol names; TalkBack skips Android's.
- **The lens over black** is fainter than iOS's, whose clear glass lifts what's behind it.
- **Haptics** tick at each step on Android; iOS's couldn't be measured on the simulator.
- **Text direction** is read when the app starts, as React Native does everywhere: restart the app after changing it.

## Fallback

With the solid fallback (below Android 13, with high-contrast text, or with `setGlassFallback('solid')`), the track and
ticks paint opaque in place of blending, and the thumb stays a white thumb with its shadow while held, with no lens.

## Theming

The fill takes `tintColor`. The track, thumb, shadow and ticks come from `colors`: `sliderTrack`, `sliderThumb`,
`sliderShadow`, `sliderShadowFar` and `sliderTick`. See [Theming](../theming.md).
