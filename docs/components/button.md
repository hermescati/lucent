<!-- lucent:component
name: Button
family: controls
order: 1
copies: `@expo/ui`
android: Every SwiftUI style, size, shape and role, with glass that lifts
exports: Button, useButtonColor
-->

# Button

The button iOS 26 and 27 draw in an app's own screens, sheets and forms: a filled, bordered, plain, borderless or
liquid glass button, in SwiftUI's five control sizes and border shapes, with SwiftUI's roles. Same API as the `Button`
from [`@expo/ui`](https://docs.expo.dev/versions/v58.0.0/sdk/ui/), with Lucent's additions, so one call draws the same
button on both platforms.

- **iOS:** SwiftUI's `Button`, through `@expo/ui`, with the matching `buttonStyle`, `controlSize`, `role` and
  `buttonBorderShape`.
- **Android:** Lucent's recreation, measured against iOS 27.2 on the iPhone 18 Pro Max simulator: iOS's sizes,
  continuous capsules and rounded rectangles, held colours and timing, and real Lucent glass for the glass styles.

<p align="center">
  <img src="../media/button.webp" width="540" alt="Lucent's button on Android in dark mode over a photo: a clear glass button held and dragged, growing and leaning after the finger, then switched to prominent glass and pressed, given a plus beside Add, and turned into a circle around the plus alone and pressed" />
</p>

> Try it: in the [playground](../../example), open **Components → Buttons**. Every prop below has a row there, with
> what to show behind the button, and the page shows the code for what you set.

The bars' buttons (`Stack.Toolbar` items, the back button), the tab bar's and an alert's are their own controls, as
on iOS (`UIBarButtonItem`, `UIAlertAction`): they share the glass but not this component. Use `Button` where an app
puts a button in its own content.

## Usage

```tsx
import { Button } from 'expo-lucent';

<Button label="Continue" onPress={save} />;
```

Glass, an icon, a size, a role:

```tsx
<Button label="Done" variant="glassProminent" onPress={close} />
<Button label="Share" icon={{ sf: 'square.and.arrow.up', md: 'share' }} variant="glass" size="large" onPress={share} />
<Button label="Delete" variant="outlined" role="destructive" onPress={remove} />
```

With an icon and no label, the button is a circle. Give it an `accessibilityLabel` so screen readers can name it:

```tsx
<Button icon={{ sf: 'plus', md: 'add' }} accessibilityLabel="Add" variant="glass" onPress={add} />
```

Full width, a rounded rectangle, loading:

```tsx
<Button label="Sign In" size="large" style={{ width: '100%' }} onPress={signIn} />
<Button label="Edit" shape="roundedRectangle" cornerRadius={8} onPress={edit} />
<Button label="Saving" loading onPress={save} />
```

## Props

| Prop                 | Type                                                                              | Default       | Notes                                                                                                                                                                                       |
| -------------------- | --------------------------------------------------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `label`              | `string`                                                                          | —             | The button's text.                                                                                                                                                                          |
| `children`           | `ReactNode`                                                                       | —             | Custom content in place of `label` and `icon`.                                                                                                                                              |
| `onPress`            | `() => void`                                                                      | —             |                                                                                                                                                                                             |
| `variant`            | `'filled' \| 'outlined' \| 'text' \| 'borderless' \| 'glass' \| 'glassProminent'` | `'filled'`    | SwiftUI's borderedProminent, bordered and plain; Lucent adds `borderless` (an accent label, no fill), `glass` and `glassProminent` (glass tinted with the accent).                          |
| `role`               | `'default' \| 'cancel' \| 'destructive' \| 'close' \| 'confirm'`                  | `'default'`   | Lucent. SwiftUI's roles. `destructive` draws the button red. `close` and `confirm` with nothing else in them are SwiftUI's own buttons: the words "Close" and "Done" in the button's style. |
| `icon`               | `{ sf?: SFSymbol; md?: AndroidSymbol }`                                           | —             | Lucent. An SF Symbol on iOS and a Material Symbol on Android, before the label.                                                                                                             |
| `size`               | `'mini' \| 'small' \| 'regular' \| 'large' \| 'extraLarge'`                       | `'regular'`   | Lucent. SwiftUI's control sizes: 28, 34 and 50 points tall. iOS draws `mini` as `small` and `extraLarge` as `large`, and so does Android.                                                   |
| `shape`              | `'automatic' \| 'capsule' \| 'roundedRectangle' \| 'circle'`                      | `'automatic'` | Lucent. SwiftUI's border shapes. `automatic` is a capsule, or a circle around a lone icon. A circle is as wide as it's tall and cuts a label off at its edge.                               |
| `cornerRadius`       | `number`                                                                          | —             | Lucent. With `shape="roundedRectangle"`, its corner. Without it, iOS's for the size: 5 small, 7 regular, 9 large.                                                                           |
| `loading`            | `boolean`                                                                         | `false`       | Lucent. A spinner where the icon was, the label kept, as UIKit's `showsActivityIndicator` draws it. Presses don't run `onPress` meanwhile.                                                  |
| `tintColor`          | `string`                                                                          | —             | Lucent. Overrides the accent for this button. Without it, the button uses `LucentProvider`'s `tintColor`.                                                                                   |
| `accessibilityLabel` | `string`                                                                          | `label`       | Lucent. What screen readers say; needed for an icon-only button.                                                                                                                            |
| `disabled`           | `boolean`                                                                         | `false`       | Greys the button out and ignores taps.                                                                                                                                                      |
| `hidden`             | `boolean`                                                                         | `false`       | Hides the button but keeps its space.                                                                                                                                                       |
| `onAppear`           | `() => void`                                                                      | —             | Called when the button appears.                                                                                                                                                             |
| `onDisappear`        | `() => void`                                                                      | —             | Called when the button goes away.                                                                                                                                                           |
| `style`              | `StyleProp<ViewStyle>`                                                            | —             | Layout only: margins, alignment and size. `width: '100%'` or `alignSelf: 'stretch'` fills the width, as SwiftUI's `buttonSizing(.flexible)`.                                                |
| `testID`             | `string`                                                                          | —             |                                                                                                                                                                                             |
| `modifiers`          | `ModifierConfig[]`                                                                | —             | iOS only: `@expo/ui/swift-ui` modifiers, applied after Lucent's. Ignored on Android.                                                                                                        |

Below iOS 26 there is no glass: `glass` falls back to `outlined` and `glassProminent` to `filled`. Use
[`isLiquidGlassAvailable()`](glass.md) to check.

## Colours

As on iOS:

- `filled` and `glassProminent` fill with the accent and have a white label.
- `outlined` sits on a grey fill with an accent label; `borderless` is the accent label alone.
- `text` and `glass` have a label in the text colour.
- `role="destructive"` swaps the accent for red.
- `disabled` drops the accent: the filled styles turn grey, glass keeps its glass with a grey label, prominent glass
  turns grey glass, `borderless` greys its label and `text` shows its label at half.

The accent is `LucentProvider`'s `tintColor` on both platforms; on iOS it reaches the button through `NativeTabs`, as
with `@expo/ui`. `tintColor` on the button overrides it for that button only.

## Android behaviour

- **Shapes** are Apple's continuous curve, not circular corners: capsule ends traced within half a point of iOS 27.2's,
  rounded rectangles at iOS's corners for each size.
- **Held**, a button changes as iOS's do, measured per style and scheme: in light mode the fill and label fade toward
  what's behind, in dark mode a filled button's fill lightens. The held look is on as the finger lands and fades back
  over 400ms once it lifts.
- **Glass buttons** grow about 16pt under the finger, light brightest where it is, and stretch after a drag; let go,
  they dip below their size and settle, while a drag's stretch eases back to rest without swinging past it, as iOS
  27.2's does. It's the press every piece of Lucent's glass has. Glass
  bends what's behind it, so outside `NativeTabs` wrap the content behind it in `GlassBackdrop`. See
  [Glass](glass.md#glass-outside-the-tab-bar-android).
- **Loading** puts iOS's activity indicator, 20pt at every size, where the icon was, in the label's colour.
- **Swiping back:** a sideways drag that starts on a button stays the button's, on both platforms, so a held glass
  button can be dragged sideways without the stack swiping back. This is Lucent's choice, not iOS's: iOS 26 swipes back
  from anywhere.
- The grey fill, red and disabled grey come from `colors` (`buttonFill`, `buttonDestructive`, `buttonDisabled`). See
  [Theming](../theming.md).
- Custom `children` take the label colour from `useButtonColor()`; plain text as `children` gets it on its own.
- Icons are Material Symbols (`md`); give the `sf` name too and the same `icon` works on iOS. Beside a label, an icon
  is placed by what it draws, as iOS places an SF Symbol, so the padding and the gap to the label match iOS's whatever
  margin the Material Symbol has in its box.

### Differences from iOS

- **Labels** are Inter, not SF ([Theming](../theming.md#typeface)): "Continue" is 67.3pt of ink to iOS's 67.0, and the
  padding is fitted to Inter's side bearings, so the button is as wide as iOS's within a pixel. An app's own `typeface`
  keeps that padding, so its button can differ by its own bearings.
- **A tall icon** keeps the size's height; iOS's button grows with a tall SF Symbol (a regular one is 36.7pt with the
  share symbol, 35.3pt with the trash can).
- **`role="confirm"`** draws as iOS's does, but `@expo/ui` has no confirm role yet, so on iOS the button doesn't carry
  the role for VoiceOver.

## Accessibility

On Android, as on iOS:

- **TalkBack** announces a button with its label (or `accessibilityLabel`) and its disabled state. A bare `close` or
  `confirm` button is "Close" or "Done".
- **Reduce Motion** ("Remove animations"): a glass button still lights under the finger but neither grows nor
  stretches, as iOS 27.2's doesn't. The held look still fades, and a loading spinner keeps turning, as iOS's does.
- **Larger text:** the label steps through iOS's text sizes (subheadline at the small size, body otherwise) and the
  button grows with it, as iOS 27.2's does: its height by 1.196 points per point of label, and from the first
  accessibility size its sides pad a little more each step. Within a point of iOS at all twelve text sizes.
- **High contrast text** stands for iOS's Increase Contrast and draws the solid look below. An icon keeps its colour,
  as an SF Symbol does, where Android boxes text.

## Solid fallback

Below Android 13, with high-contrast text or with `setGlassFallback('solid')`, the glass styles are solid: `glass` is
One UI's surface (white in light mode, near black in dark) with a fine edge, `glassProminent` a solid accent capsule.
Held, they shade as Lucent's other solid surfaces do; disabled and loading look as above. The other styles have no
glass and don't change.
