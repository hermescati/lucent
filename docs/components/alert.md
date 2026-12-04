<!-- lucent:component
name: Alert
family: content
order: 2
copies: React Native's `Alert`
android: A glass card over the app, with prompts and stacked buttons
exports: Alert
-->

# Alert

The alert iOS 26 and 27 draw: a card in the middle of the screen with a title, a message and buttons, over the dimmed
app, and a prompt's text fields when it asks for text. Lucent copies React Native's `Alert`, so the same calls show an
alert on both platforms and React Native's docs apply.

- **iOS:** UIKit's alert (`UIAlertController`), through React Native's `Alert` as it is.
- **Android:** Lucent's recreation, measured against iOS 27.2 on the iPhone 18 Pro Max simulator: a liquid glass card
  in a window above the app, sheets included, moved by one spring on the UI thread.

<p align="center">
  <img src="../media/alert.webp" width="360" alt="Lucent's alert on Android over a night street photo: it appears over the dimmed page as a frosted glass card, is pressed and dragged down and sideways so it grows and stretches after the finger, closes with Cancel, then opens again and closes with OK" />
</p>

> Try it: in the [playground](../../example), open **Components → Alerts**. Every argument below has a row there, with
> what to show behind the alert, and the page shows the code for what you set.

## Usage

```tsx
import { Alert } from 'expo-lucent';

Alert.alert('Delete Campaign?', 'This can’t be undone.', [
  { text: 'Cancel', style: 'cancel' },
  { text: 'Delete', style: 'destructive', onPress: () => remove(campaign) },
]);

Alert.prompt('Rename Campaign', undefined, (name) => rename(campaign, name), 'plain-text', campaign.name);
```

On Android the alert is drawn by a host that `LucentProvider` mounts, so wrap the app in it (see
[Theming](../theming.md)). Without it, `Alert.alert` shows Android's own dialog, as React Native's does, and
`Alert.prompt` shows nothing, as React Native's has no Android version.

## API

The same as React Native's `Alert`. Lucent adds nothing.

### `Alert.alert(title, message?, buttons?, options?)`

| Argument  | Type            | Notes                                                                                  |
| --------- | --------------- | -------------------------------------------------------------------------------------- |
| `title`   | `string`        | Semibold, leading. Alone, or with no title and only a message, it's one line, centred. |
| `message` | `string`        | Under the title, in the card's secondary colour.                                       |
| `buttons` | `AlertButton[]` | Without any, a single OK.                                                              |
| `options` | `AlertOptions`  | `cancelable`, `onDismiss` (Android) and `userInterfaceStyle` (`'light'` or `'dark'`).  |

Each `AlertButton`:

| Field         | Type                                     | Notes                                                                         |
| ------------- | ---------------------------------------- | ----------------------------------------------------------------------------- |
| `text`        | `string`                                 |                                                                               |
| `onPress`     | `(value?) => void`                       | Runs once the alert has gone, as UIKit calls it.                              |
| `style`       | `'default' \| 'cancel' \| 'destructive'` | `cancel` goes last when the buttons stack; `destructive` draws its label red. |
| `isPreferred` | `boolean`                                | The one button drawn in the accent, as iOS draws only the preferred button.   |

### `Alert.prompt(title, message?, callbackOrButtons?, type?, defaultValue?, keyboardType?, options?)`

| Argument            | Type                                                | Notes                                                                                        |
| ------------------- | --------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `callbackOrButtons` | `(text) => void` or `AlertButton[]`                 | A callback gets Cancel and OK, OK handing it the text. Buttons' `onPress` gets the text too. |
| `type`              | `'plain-text' \| 'secure-text' \| 'login-password'` | `login-password` asks for both and hands `{ login, password }`.                              |
| `defaultValue`      | `string`                                            | The field's starting text.                                                                   |
| `keyboardType`      | `string`                                            | As `TextInput`'s.                                                                            |

## Android behaviour

- **The card** is 320 wide, centred in the space between the status bar and the home indicator, with 34pt corners and
  a soft shadow. Liquid glass over a still copy of the app, frosted, its tint at iOS's for each glass level.
- **Text** sits 30 in from the card's sides: the title at 17 semibold, the message at 15, both leading-aligned, lines
  filled before breaking as UIKit does.
- **Buttons** are 48pt capsules, 16 in from the card's sides and 8 apart. Two sit side by side in the order given,
  unless a label doesn't fit; three or more stack, with Cancel moved last.
- **Colours** are iOS's vibrant ones: the message and the button fills are the card's own colour a fixed amount darker
  (light) or lighter (dark), worked out from what's behind the card, so they match iOS over a black page and a white
  one alike.
- **A prompt** puts its field, a 48 capsule, where the buttons would be, the buttons 20 below. `login-password` is one
  rounded group of two rows. The first field takes the keyboard as the alert appears, and the card moves up into the
  room above the keyboard as it rises.
- **Appearing**, the card fades in from 1.19 times its size while the app dims behind it (20% black in light mode, 48%
  in dark), all on one critically damped spring, settled in about 300ms. **Leaving**, the card fades on the same
  spring, without scaling, and the dimming with it; the button's `onPress` runs once it's gone.
- **Pressing** anywhere on the card grows it about 1.5% and lightens it, brightest where the finger went down. A
  pressed button's fill fades toward the card. Dragged, the card stretches after the finger, longer along the drag and
  as much narrower across it, and moves a little toward it; it's the press all of Lucent's glass has, tuned to the
  card. Dragged off a button, the button lets go and nothing runs, and the card stays pressed until the finger lifts.
- **Back** presses the cancel button. With no cancel button it closes the alert only when `cancelable` is set, which
  also lets a tap on the dimming close it.
- **One at a time:** an alert shown while another is up waits for it to close.

### Differences from iOS

- **The app behind is a still copy**, taken as the alert opens. On iOS the app keeps drawing live under the dimming;
  on Android anything moving behind it pauses until the alert closes.
- **Over a photo**, the vibrant colours use the average colour under the card. iOS works them out pixel by pixel; the
  frosting makes the two look alike.
- **Text** is Inter, Lucent's Android typeface ([Theming](../theming.md#typeface)), tracked as SF is: within about 1.5%
  of SF's widths (a lone "Cancel" 2.6% wider), so a long message breaks its lines where iOS's does, or rarely a word
  apart. A `typeface` on `LucentProvider` reaches this alert; iOS's alert keeps the system font.
- **The prompt's field** uses Android's own cursor and selection handles, not the ones Lucent's `TextInput` draws.
- **The keyboard:** the card follows it about a frame behind.
- **More than three buttons** work on Android, as on iOS. React Native's Android dialog shows at most three.

## Accessibility

On Android, as on iOS:

- **TalkBack** reads the title and the message as text and each button as a button with its label. Back is the cancel
  button.
- **Larger text** follows the system's text size at iOS's sizes, never smaller than the default. Up to the largest
  standard size the card stays 320 wide; at the accessibility sizes it widens to 19pt from the screen's sides and its
  buttons grow taller, as on iOS 27.2.
- **Reduce Motion** ("Remove animations"): the card fades in and out without scaling, and doesn't grow when pressed, as
  iOS does. It still lightens.
- **High contrast text** stands for iOS's Increase Contrast and draws the solid look below.
- **Right-to-left languages:** the text sits at the right and two side-by-side buttons swap places, Cancel moving to the
  right, as on iOS 27.2. Stacked buttons keep their order.

## Solid fallback

Below Android 13, with high-contrast text or with `setGlassFallback('solid')`, the card is solid: One UI's surface
(#FAFAFA light, #17171A dark), its buttons and fields One UI's raised fill (#E8E8EC, #2A2A2E) and the message in the
solid grey (#505055, #8A8A8A). A pressed button shades a little darker in light mode and lighter in dark, and nothing
grows. Layout and timing are the same as the glass look's.
