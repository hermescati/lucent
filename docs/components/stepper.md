<!-- lucent:component
name: Stepper
family: controls
order: 5
copies: SwiftUI
android: The grey capsule, each side greying at its end
exports: Stepper
-->

# Stepper

Minus and plus buttons that step a value between a minimum and a maximum. `@expo/ui` has no universal stepper, so
Lucent's API follows SwiftUI's `Stepper` with React Native's naming, every SwiftUI option included: any number (whole
or not), a label, `disabled`, callbacks as a side is pressed and let go, and steps of the app's own
(`onIncrement`/`onDecrement`).

- **iOS:** SwiftUI's `Stepper`, through Lucent's own small Swift view (`@expo/ui`'s counts in whole numbers only and
  takes no `disabled`), so what's drawn is exactly iOS's.
- **Android:** Lucent's recreation, measured against iOS 27.2 on the iPhone 18 Pro Max simulator: the capsule and how it
  blends into what's behind, the pressed half, the divider, the glyphs at the ends, and the pace of a held side.

<p align="center">
  <img src="../media/stepper.webp" width="540" alt="Lucent's stepper on Android in dark mode over a photo, labelled Quantity: plus tapped twice and minus once, each half darkening as it's touched, then plus held, stepping every half second and then faster, up to 10, where its glyph greys, then minus held back down" />
</p>

> Try it: in the [playground](../../example), open **Components → Steppers**. Every prop below has a row there, **Behind
> the stepper** puts a photo, white, black or text under it, **In a list** shows two steppers as list rows, and the page
> shows the code for what you set.

## Usage

```tsx
import { Stepper } from 'expo-lucent';

const [quantity, setQuantity] = useState(1);

<Stepper value={quantity} min={1} max={10} onValueChange={setQuantity} accessibilityLabel="Quantity" />;
```

With a label, the stepper is a full-width row, the label at its leading edge, as iOS lays it out:

```tsx
<Stepper label={`Quantity: ${quantity}`} value={quantity} min={1} max={10} onValueChange={setQuantity} />
```

In steps of a tenth:

```tsx
<Stepper value={opacity} min={0} max={1} step={0.1} onValueChange={setOpacity} accessibilityLabel="Opacity" />
```

With steps of the app's own, unbounded, as SwiftUI's `Stepper(label:onIncrement:onDecrement:)`; a side without a
handler is disabled:

```tsx
<Stepper label={`Page ${page}`} onIncrement={() => setPage(page + 1)} onDecrement={() => setPage(page - 1)} />
```

In a `List` section it lays itself out as a row of iOS's height, with the separator inset at both ends.

## Props

| Prop                 | Type                      | Default | Notes                                                                                                                      |
| -------------------- | ------------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------- |
| `value`              | `number`                  | `0`     | The current value, whole or not.                                                                                           |
| `onValueChange`      | `(value: number) => void` | —       | Called with the new value on each step.                                                                                    |
| `min`                | `number`                  | `0`     | The minus side greys out here.                                                                                             |
| `max`                | `number`                  | `100`   | The plus side greys out here.                                                                                              |
| `step`               | `number`                  | `1`     |                                                                                                                            |
| `label`              | `string`                  | —       | Makes the stepper a full-width row, the label at its leading edge.                                                         |
| `disabled`           | `boolean`                 | `false` | Ignores touches and reads as disabled to screen readers. iOS 27.2 draws it unchanged, and so does Android.                 |
| `hidden`             | `boolean`                 | `false` | Hidden, though still taking its room.                                                                                      |
| `testID`             | `string`                  | —       |                                                                                                                            |
| `modifiers`          | `ModifierConfig[]`        | —       | iOS only: `@expo/ui/swift-ui` modifiers. Ignored on Android.                                                               |
| `accessibilityLabel` | `string`                  | —       | Lucent. What screen readers call the stepper when it shows no label.                                                       |
| `onSteppingStart`    | `(value: number) => void` | —       | Lucent. Called as a side is pressed, as SwiftUI's `onEditingChanged(true)`.                                                |
| `onSteppingComplete` | `(value: number) => void` | —       | Lucent. Called as it's let go, as `onEditingChanged(false)`.                                                               |
| `onIncrement`        | `() => void`              | —       | Lucent. Steps of the app's own: given it or `onDecrement`, the stepper calls them in place of stepping `value`, unbounded. |
| `onDecrement`        | `() => void`              | —       | Lucent. The minus side's own step. A side without a handler is disabled.                                                   |
| `style`              | `StyleProp<ViewStyle>`    | —       | Layout only: margins, alignment and size.                                                                                  |

SwiftUI's `.tint` and `.controlSize` aren't props: iOS 27.2 draws the stepper the same with any tint and at every size.

## Android behaviour

All measured on iOS 27.2:

- **Size:** a 93×32 capsule at every text size; a label grows with the text. A 1pt divider between the halves, inset
  4pt top and bottom, and a 13pt minus and plus.
- **Fill:** blends into what's behind, as iOS's does: multiplied in light mode, screened in dark.
- **Press:** a side steps as it's touched, and its half darkens and its glyph grows ×1.06 at once, back as it's let go (black over black in dark
  mode). Held, it steps again every half second, every tenth of a second from 3 seconds, and every twentieth from about
  4.4 seconds. `onSteppingStart` and `onSteppingComplete` fire as it's pressed and let go.
- **At an end** that side's glyph greys to the tertiary label; the fill stays.
- **In a list** the stepper is a row 51.7pt tall, the label and the stepper 20pt from the card's edges.
- **Increase Contrast** (Android's high-contrast text) draws the fill, the pressed half, the divider and the end glyph
  stronger, as plain colours rather than blends, as iOS does.
- **Right to left:** mirrored, as iOS's: the label and the minus side at the right, the plus at the left.
- **TalkBack** reads two buttons, "Quantity, Decrement" and "Quantity, Increment", with the value, as VoiceOver does.

### Differences from iOS

- **Haptics:** none on either; iOS's couldn't be measured on the simulator.
- **Text direction** is read when the app starts, as React Native does everywhere: restart the app after changing it.

## Fallback

With the solid fallback (below Android 13, with high-contrast text, or with `setGlassFallback('solid')`), the fill and
the pressed half paint opaque, in the colours iOS's blend gives over the page.

## Theming

The fill, the pressed half, the divider and the glyph at an end come from `colors`: `stepperFill`, `stepperPressed`,
`stepperDivider` and `stepperGlyphOff`. See [Theming](../theming.md).
