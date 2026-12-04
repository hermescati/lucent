<!-- lucent:component
name: Segmented control
family: controls
order: 3
copies: `@expo/ui`
android: The track with a glass thumb you tap or drag across segments
exports: SegmentedControl
-->

# SegmentedControl

Choose one of a few options: the segmented control iOS 26 and 27 draw, a capsule track split evenly into segments
with a thumb under the selected one. Same API as
[`@expo/ui/community/segmented-control`](https://docs.expo.dev/versions/v58.0.0/sdk/ui/) (itself the API of
`@react-native-segmented-control/segmented-control`), with SwiftUI's control size and symbol segments added.

- **iOS:** SwiftUI's segmented `Picker`, through `@expo/ui`, with `controlSize` and `Image` segments.
- **Android:** Lucent's recreation, measured against iOS 27.2 on the iPhone 18 Pro Max simulator: iOS's two heights,
  capsule track and thumb, label weights and colours, and the spring a new selection slides on; the thumb lifts into
  Lucent glass while it's held and dragged.

<p align="center">
  <img src="../media/segmented-control.webp" width="540" alt="Lucent's segmented control on Android in dark mode over a photo: tapping from Day to Week to Month, the thumb gliding in glass; pressing Week, its label dimming, and dragging the dim to Day to choose it; then holding the thumb and dragging the glass lens across to Month and a little past the end" />
</p>

> Try it: in the [playground](../../example), open **Components → Segmented Controls**. Every prop below has a row
> there, with what to show behind the control, and the page shows the code for what you set.

## Usage

```tsx
import { SegmentedControl } from 'expo-lucent';

const [index, setIndex] = useState(0);

<SegmentedControl
  values={['Day', 'Week', 'Month']}
  selectedIndex={index}
  onChange={(event) => setIndex(event.nativeEvent.selectedSegmentIndex)}
/>;
```

If you only need the label, use `onValueChange`:

```tsx
<SegmentedControl values={['List', 'Grid']} selectedIndex={0} onValueChange={(value) => setLayout(value)} />
```

Symbols instead of labels, and the large size:

```tsx
<SegmentedControl
  values={['List', 'Grid']}
  icons={[
    { sf: 'list.bullet', md: 'format_list_bulleted' },
    { sf: 'square.grid.2x2', md: 'grid_view' },
  ]}
  size="large"
  selectedIndex={index}
  onChange={(event) => setIndex(event.nativeEvent.selectedSegmentIndex)}
/>
```

The control fills the width it's given, as iOS's does; give it a `width` in `style` for a narrower one.

## Props

| Prop                 | Type                                                                | Default     | Notes                                                                                                                                                                      |
| -------------------- | ------------------------------------------------------------------- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `values`             | `string[]`                                                          | `[]`        | Segment labels, in order.                                                                                                                                                  |
| `selectedIndex`      | `number`                                                            | —           | The selected segment. Out of range (or `-1`), no segment is selected and there's no thumb.                                                                                 |
| `onChange`           | `(event: { nativeEvent: { selectedSegmentIndex, value } }) => void` | —           | Called when the user picks a segment.                                                                                                                                      |
| `onValueChange`      | `(value: string) => void`                                           | —           | Same, with just the label.                                                                                                                                                 |
| `enabled`            | `boolean`                                                           | `true`      | `false` draws the whole control at half opacity, as iOS does, and ignores touches.                                                                                         |
| `tintColor`          | `string`                                                            | —           | The thumb's colour. The labels keep the text colour, as on iOS.                                                                                                            |
| `appearance`         | `'light' \| 'dark'`                                                 | —           | Draws the control in that scheme whatever the app's.                                                                                                                       |
| `size`               | `'mini' \| 'small' \| 'regular' \| 'large' \| 'extraLarge'`         | `'regular'` | Lucent. SwiftUI's control sizes. iOS 27 draws two heights: 32 points for `mini`, `small` and `regular`, 49 for `large` and `extraLarge`, its labels the same size at both. |
| `icons`              | `({ sf?: SFSymbol; md?: AndroidSymbol } \| undefined)[]`            | —           | Lucent. A symbol per segment, drawn instead of its label, as SwiftUI draws an `Image` segment. The segment's `values` entry stays its name for screen readers.             |
| `accessibilityLabel` | `string`                                                            | —           | The control's name for screen readers.                                                                                                                                     |
| `style`              | `StyleProp<ViewStyle>`                                              | —           | Layout: width, margins. The height comes from `size`.                                                                                                                      |
| `testID`             | `string`                                                            | —           |                                                                                                                                                                            |

## Android behaviour

- **Shape:** the track and the thumb are plain capsules, as iOS 27.2's are (their ends trace semicircles within a
  few hundredths of a point; unlike the Button's, they aren't Apple's continuous curve). The thumb sits 2 points inside
  its segment on every side.
- **Labels** are 13 points, regular, and medium on the selected segment, in the text colour on both; with a tint the
  labels stay the text colour.
- **A new `selectedIndex`** slides the thumb across as it is, on iOS 27.2's spring (measured at 400ms, damping 0.85,
  whatever the distance), with no glass.
- **Tap a segment** and the thumb lifts into glass, widens as it glides across, drops back into a white pill once it's
  there and settles with a small swing of its trailing edge, as iOS 27.2's does, fitted frame by frame. The medium
  weight moves to the new label as the glide starts.
- **Press another segment** and only its label dims, as on iOS 27.2; drag and the dim follows your finger over the other
  segments. Lift over one and it's chosen, the thumb gliding there as a tap's does; lift over the selected segment and
  nothing changes. As on iOS 27.2, the press reaches 70 points above and below the control and any distance sideways
  (past an end, the end segment is under your finger); drag farther and the dim fades, and lifting there changes
  nothing.
- **Inside a scroll view,** a drag that starts on the control stays the control's, as on iOS 27.2: it doesn't scroll.
  If something else does take the touch (a parent gesture, the system), nothing is chosen and a held thumb drops back
  where it was.
- **Press the thumb** and it lifts into a glass lens and stays lifted as long as your finger is down; **drag it** and
  it follows, the label under it turning medium with a haptic tick, and pulls a little past either end, as iOS's does.
  Dragged fast, it stretches with the speed and squashes against the end it stops at before settling. It lands where
  you let go. The selection updates as soon as you pick a segment, as on iOS.
- **Tap the selected thumb,** however briefly, and it lifts all the way and drops back, as iOS's does; tapped again
  quickly, it stays glass between taps instead of flashing white, and turns white once you stop.
- **Swiping back:** a sideways drag that starts on the control stays the control's, on both platforms, so the thumb
  can be dragged without the stack swiping back. This is Lucent's choice, not iOS's.
- **Reduce Motion:** as on iOS 27.2, the thumb doesn't glide or lift into glass. A new selection's thumb appears where
  it lands and fades in over about 150ms; pressing the thumb does nothing, and dragging from it dims the labels under
  your finger as pressing another segment does, choosing the one you lift over.
- **Text size:** the labels stay 13 points whatever the system's text size, as iOS 27.2's segmented control ignores
  Dynamic Type (even at the largest accessibility size, its height and labels don't change).
- **Right to left,** the control mirrors as iOS 27.2's does: the segments run from the right, and the thumb glides,
  drags and pulls past the ends mirrored.
- **Colours** come from `colors` (`segmentedTrack`, `segmentedThumb`); `tintColor` overrides the thumb. There's no
  shadow under the thumb, as iOS 27.2 draws none (`segmentedShadow` is no longer used). See
  [Theming](../theming.md).
- **Accessibility:** the control is a tab list and each segment a button with its selected state; the touch area
  reaches 48dp with the control's slop.
- **Solid fallback** (below Android 13, high-contrast text): the same track and thumb, drawn solid; held, the thumb keeps
  its shape and slides rather than lifting into glass, and stops at the ends of the track.

### Differences from iOS

- **Labels** are Inter, not SF ([Theming](../theming.md#typeface)): within about 1% of SF's ink widths ("Month" 37.0
  points to iOS's 36.7), "Week" about 4% wider. On iOS the control keeps the system font whatever `typeface` says:
  SwiftUI's segmented picker takes no font.
