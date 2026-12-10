<!-- lucent:component
name: Progress view
family: controls
order: 6
copies: SwiftUI
android: iOS's spinner and thin capsule bar
exports: ProgressView
-->

# Progress view

A spinner for work of unknown length, or a bar for how far along it is. `@expo/ui` has no universal progress view, so
Lucent's API follows SwiftUI's `ProgressView` with React Native's naming, every SwiftUI option included: a `total`, a
current-value label, progress that runs by itself across a span of time, the style and the size.

- **iOS:** SwiftUI's `ProgressView`, through Lucent's own small Swift view (`@expo/ui`'s takes no `total`,
  current-value label, style or size), so what's drawn is exactly iOS's.
- **Android:** Lucent's recreation, measured against iOS 27.2 on the iPhone 18 Pro Max simulator: the bar and its
  shading, the labels, the spinner at each size and its pace, and a timer's bar and clock.

<p align="center">
  <img src="../media/progress-view.webp" width="540" alt="Lucent's progress view on Android in dark mode: a bar labelled Downloading, with 3 of 10 files under it, filling from empty to full, then the spinner with its label, stepping a spoke at a time" />
</p>

> Try it: in the [playground](../../example), open **Components → Progress Views**. Every prop below has a row there
> (shown when it can change something), **Behind the progress view** puts a photo, white, black or text under it, **In
> a list** shows a bar and a spinner as list rows, and the page shows the code for what you set.

## Usage

```tsx
import { ProgressView } from 'expo-lucent';

<ProgressView />; // a spinner
<ProgressView label="Preparing" />;
<ProgressView value={0.45} label="Downloading" />;
```

With a total and the current value under the bar:

```tsx
<ProgressView value={450} total={1000} label="Photos" currentValueLabel="450 of 1,000" />
```

Progress that runs by itself, as SwiftUI's `ProgressView(timerInterval:)`: the bar empties across the span (or, with
`countsDown={false}`, fills), with the time left under it:

```tsx
<ProgressView timerInterval={{ lower: start, upper: end }} label="Offer ends" />
```

In a `List` section it lays itself out as a row, inset by the form's margin, with the separator inset at both ends.

## Props

| Prop                 | Type                                                        | Default       | Notes                                                                                                        |
| -------------------- | ----------------------------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------ |
| `value`              | `number \| null`                                            | —             | How far along, from 0 to `total`. Leave it out for a spinner. A change jumps, as on iOS.                     |
| `total`              | `number`                                                    | `1`           | What `value` counts up to.                                                                                   |
| `label`              | `string`                                                    | —             | What's in progress: above the bar, or under the spinner.                                                     |
| `currentValueLabel`  | `string`                                                    | —             | Lucent. A second line under the bar ("3 of 10 files"), as SwiftUI's `currentValueLabel`. Needs a value.      |
| `timerInterval`      | `{ lower: Date; upper: Date }`                              | —             | Lucent. In place of `value`: progress that runs by itself across the span, with its clock under the bar.     |
| `countsDown`         | `boolean`                                                   | `true`        | Lucent. With `timerInterval`, whether the bar empties (and the clock shows the time left) or fills.          |
| `progressStyle`      | `'automatic' \| 'linear' \| 'circular'`                     | `'automatic'` | Lucent. SwiftUI's `.progressViewStyle`. iPhone has no ring: `circular` with a value draws the spinner.       |
| `size`               | `'mini' \| 'small' \| 'regular' \| 'large' \| 'extraLarge'` | `'regular'`   | Lucent. SwiftUI's `.controlSize`: the spinner at 14, 14, 20, 35 and 35pt. The bar is the same at every size. |
| `tintColor`          | `string`                                                    | accent        | The bar's fill, or the spinner's colour. The app's accent tints the bar only: the spinner stays grey.        |
| `hidden`             | `boolean`                                                   | `false`       | Hidden, though still taking its room.                                                                        |
| `testID`             | `string`                                                    | —             |                                                                                                              |
| `modifiers`          | `ModifierConfig[]`                                          | —             | iOS only: `@expo/ui/swift-ui` modifiers. Ignored on Android.                                                 |
| `accessibilityLabel` | `string`                                                    | —             | Lucent. What screen readers call it when it shows no label.                                                  |
| `style`              | `StyleProp<ViewStyle>`                                      | —             | Layout only: margins, alignment and size. A bar fills its row's width; a spinner, only its own.              |

## Android behaviour

All measured on iOS 27.2:

- **Bar:** 4pt, a capsule, on a translucent grey track, filled with the tint, the fill shaded 2% darker at its top. Any
  value above 0 shows at least 8pt of fill; 0 shows none. A change jumps to the new value.
- **Labels:** the label in body text above the bar, the current value in footnote grey under it; under a spinner, both
  in grey, centred.
- **Spinner:** eight spokes, a dark head with three fading behind it, stepping a spoke every tenth of a second (a turn
  in 0.8s), clockwise.
- **Timer:** the bar moves every frame on the UI thread. The clock reads minutes and seconds, the time left rounded up
  (6.85s left reads 0:07), or, counting up, the time gone rounded down. A countdown watched to its end keeps the
  smallest fill, as iOS stops on its last frame.
- **Reduce Motion:** the spinner and a timer keep moving, as iOS's do: they're status, not decoration.
- **Increase Contrast** (Android's high-contrast text) draws the track and the greys stronger, as iOS does.
- **Right to left:** mirrored: the bar fills from the right, the labels at the right.
- **TalkBack** reads one element, the label and the current value ("Downloading, 3 of 10 files") with the percentage,
  as VoiceOver does.

### Differences from iOS

- **High-contrast text** on Android also makes all text black or white, so the labels aren't iOS's grey there.
- **Text direction** is read when the app starts, as React Native does everywhere: restart the app after changing it.

## Fallback

The progress view draws no glass, so the solid fallback (below Android 13, with high-contrast text, or with
`setGlassFallback('solid')`) looks the same.

## Theming

The track and the grey of the spinner and the labels come from `colors`: `progressTrack` and `progressSecondary`; the
fill is the tint. See [Theming](../theming.md).
