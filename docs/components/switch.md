<!-- lucent:component
name: Switch
family: controls
order: 2
copies: `@expo/ui`
android: The toggle whose thumb turns into a glass lens
exports: Switch
-->

# Switch

The on/off switch iOS 26 and 27 draw in settings and forms, with SwiftUI's other toggle style, a button that stays
highlighted while it's on. Same API as the `Switch` from [`@expo/ui`](https://docs.expo.dev/versions/v58.0.0/sdk/ui/),
with Lucent's additions, so one call draws the same switch on both platforms.

- **iOS:** SwiftUI's `Toggle`, through `@expo/ui`, with `toggleStyle`, `tint` and the label's `systemImage`.
- **Android:** Lucent's recreation, measured against iOS 27.2 on the iPhone 18 Pro Max simulator: the track, thumb and
  label layout, the thumb that lifts into a glass lens while it's held, and a tap, a hold, a drag and a value set from
  outside fitted frame by frame to iOS's recordings.

<p align="center">
  <img src="../media/switch.webp" width="540" alt="Lucent's switch on Android in dark mode over a photo: tapped on, its thumb held and the glass lens dragged across and back, let go to land off, then held and let go to turn it on" />
</p>

> Try it: in the [playground](../../example), open **Components → Switches**. Every prop below has a row there, with
> what to show behind the switch and switches in list rows, and the page shows the code for what you set.

## Usage

```tsx
import { Switch } from 'expo-lucent';

const [enabled, setEnabled] = useState(false);

<Switch value={enabled} onValueChange={setEnabled} accessibilityLabel="Notifications" />;
```

With a label, the switch becomes a full-width row: the label leading, wrapping onto more lines when it's long, and the
switch trailing, as a SwiftUI `Toggle` lays out. A symbol can go before the label:

```tsx
<Switch label="Airplane Mode" icon={{ sf: 'airplane', md: 'flight' }} value={airplane} onValueChange={setAirplane} />
```

In a list, put the switch in the row's trailing content, as Settings does:

```tsx
<ListItem trailing={<Switch value={wifi} onValueChange={setWifi} accessibilityLabel="Wi-Fi" />}>Wi-Fi</ListItem>
```

As a button that stays highlighted while it's on (SwiftUI's `toggleStyle(.button)`):

```tsx
<Switch variant="button" label="Bold" icon={{ sf: 'bold', md: 'format_bold' }} value={bold} onValueChange={setBold} />
```

## Props

| Prop                 | Type                                    | Default    | Notes                                                                                                             |
| -------------------- | --------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------- |
| `value`              | `boolean`                               | —          | Whether the switch is on. Required.                                                                               |
| `onValueChange`      | `(value: boolean) => void`              | —          | Called when the user flips the switch. Required.                                                                  |
| `label`              | `string`                                | —          | Text beside the switch; makes the switch a full-width row.                                                        |
| `variant`            | `'switch' \| 'button'`                  | `'switch'` | Lucent. SwiftUI's toggle styles: the switch, or a button filled with the accent while it's on.                    |
| `icon`               | `{ sf?: SFSymbol; md?: AndroidSymbol }` | —          | Lucent. An SF Symbol on iOS and a Material Symbol on Android, before the label, as a `Toggle`'s `systemImage`.    |
| `tintColor`          | `string`                                | —          | Lucent. The track's colour while it's on (system green without it). A button-style toggle takes it as its accent. |
| `accessibilityLabel` | `string`                                | `label`    | Lucent. What screen readers say; give it to a switch without a label.                                             |
| `disabled`           | `boolean`                               | `false`    | Draws the switch at half opacity (its label and symbol keep their colour) and ignores touches, as iOS does.       |
| `style`              | `StyleProp<ViewStyle>`                  | —          | Lucent. Layout only: margins and alignment.                                                                       |
| `testID`             | `string`                                | —          |                                                                                                                   |
| `modifiers`          | `ModifierConfig[]`                      | —          | iOS only: `@expo/ui/swift-ui` modifiers, applied after Lucent's. Ignored on Android.                              |

The switch is controlled: it shows `value`, so update `value` in `onValueChange` or the switch slides back.

## Android behaviour

All measured on iOS 27.2:

- **Size:** a 63 by 28 track with a 37 by 24 thumb 2 points in, both plain capsules (iOS's ends are semicircles, not
  Apple's continuous curve). The switch keeps its size at every text size; its label grows with the system's.
- **Press:** the thumb lifts into a clear glass lens, 59 by 40, in place, overshooting a little as it grows.
- **Tap:** the lens finishes lifting, then slides across at full size as glass, the track's colour starting under it.
  In dark mode it frosts grey on the way, its green glowing through. It turns into the white thumb as it lands; the
  thumb dips about 5% under its size and eases back, as iOS's does.
- **Hold, then let go:** the lens frosts milky at the lift, slides across faster than a tap's, shrinking to the thumb
  from about halfway, and is white about 130ms after the lift, with the same small dip as it settles.
- **Drag:** the lens trails the finger on iOS's spring (about 0.13 seconds behind at a steady pace), so a quick drag
  leaves it behind and it catches up. Past either end it gives like a scroll view's rubber band, so it keeps moving a
  little however far the finger goes. Its shape follows its motion: it flattens and widens slightly with its speed
  and bulges a little taller as it slows. The track turns on only once the lens reaches the on end, and off at the off
  end.
- **Letting go after a drag:** if the lens reached the other end, the switch lands on the last end it reached;
  otherwise the lift flips it, as a tap does. So a short drag, a drag out past the end it started at, and a press
  dragged off the switch (even drifting sideways) all flip it, as on iOS. A dragged lens deflates where it is, then
  the small thumb slides across.
- **A value set from outside** (or by a screen reader) slides the white thumb across without lifting it into glass.
- **Reduce Motion:** no lens; the white thumb slides, as iOS's does. Followed live.
- **In a scroll view** a drag that starts on the switch stays its own, as on iOS, and a touch a scroll takes doesn't
  flip it.
- **Swiping back:** a sideways drag that starts on the switch stays the switch's, on both platforms, so its lens can be
  dragged without the stack swiping back. This is Lucent's choice, not iOS's: iOS 26 swipes back from anywhere.
- **Right to left**, the switch mirrors: on is at the left end.
- **Haptics:** a toggle tick as it flips.
- **Button style:** a regular bordered button's capsule (34 points, iOS's padding), filled with the accent at 18%
  under an accent label when on, the bare label when off.
- Colours come from `colors` (`switchOn`, `switchOff`, `switchThumb`). See [Theming](../theming.md).

### Differences from iOS

- **Labels** are Inter, not SF ([Theming](../theming.md#typeface)), and symbols are Material Symbols, so a button-style
  toggle runs a couple of points wider than iOS's.

## Fallback

With the solid fallback (below Android 13, or with high-contrast text), there's no glass: the white thumb keeps its
shape while it's held, slides between the ends and stops at them, in both schemes.
