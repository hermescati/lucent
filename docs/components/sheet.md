<!-- lucent:component
name: Sheet
family: navigation
order: 3
copies: expo-router's `formSheet`
android: The floating glass card: detents, the grabber, dimming, stacked sheets
api: `Stack` screens with `presentation: 'formSheet'`
-->

# Sheet

A `Stack` screen presented as a sheet, as iOS 26 and 27 draw them: a card that rises from the bottom, rests at its
detents, drags between them and away, and dims what's behind it. Lucent copies expo-router's `formSheet` presentation,
so the options are React Navigation's native-stack sheet options and Expo's docs apply.

- **iOS:** UIKit's sheet (`UISheetPresentationController`), through expo-router and react-native-screens.
- **Android:** Lucent's recreation, measured against iOS 27.2 on the iPhone 18 Pro Max simulator: a glass card over the
  page and the tab bar, moved by one spring on the UI thread.

<p align="center">
  <img src="../media/sheet.webp" width="360" alt="Lucent's sheet on Android: presented at medium as frosted glass over the dimmed page, dragged up to large where it turns opaque, back down to medium, then sent away with a tap on the dimming" />
</p>

> Try it: in the [playground](../../example), open **Components → Sheets**. Every option below has a row there, and the
> page shows the code for what you set.

## Usage

Declare the screen in a `Stack` layout and push it as usual:

```tsx
import { Stack } from 'expo-lucent/navigation';

<Stack>
  <Stack.Screen
    name="filters"
    options={{
      presentation: 'formSheet',
      sheetAllowedDetents: [0.5, 1],
      sheetGrabberVisible: true,
      // Without a background of its own, the sheet shows its material: glass, opaque at its large detent.
      contentStyle: { backgroundColor: 'transparent' },
    }}
  />
</Stack>;
```

The sheet's screen is an ordinary `Stack` screen: give it a title and a Done button with `Stack.Screen` and
`Stack.Toolbar`, and put a `List`, `FieldGroup` or scroll view in it.

```tsx
export default function Filters() {
  const router = useRouter();
  return (
    <>
      <Stack.Screen options={{ title: 'Filters' }} />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button onPress={() => router.back()}>Done</Stack.Toolbar.Button>
      </Stack.Toolbar>
      <List>{/* … */}</List>
    </>
  );
}
```

## Options

All are `Stack.Screen` options, the same on both platforms.

| Option                            | Type                          | Default   | Notes                                                                                                                   |
| --------------------------------- | ----------------------------- | --------- | ----------------------------------------------------------------------------------------------------------------------- |
| `presentation`                    | `'formSheet' \| 'pageSheet'`  | —         | `formSheet` takes the detents below; `pageSheet` is a large sheet.                                                      |
| `sheetAllowedDetents`             | `number[] \| 'fitToContents'` | `[1]`     | Heights as fractions of the screen, smallest first (`0.5` is iOS's medium, `1` its large), or the content's height.     |
| `sheetInitialDetentIndex`         | `number \| 'last'`            | `0`       | The detent it opens at.                                                                                                 |
| `sheetGrabberVisible`             | `boolean`                     | `false`   | The grabber along the top. A tap steps the sheet to its next detent, and back to its first from its largest.            |
| `sheetCornerRadius`               | `number`                      | system    | The top corners. The bottom ones follow the screen's own corners.                                                       |
| `sheetLargestUndimmedDetentIndex` | `number \| 'none' \| 'last'`  | `'none'`  | Up to this detent the page behind isn't dimmed.                                                                         |
| `sheetExpandsWhenScrolledToEdge`  | `boolean`                     | `true`    | A scroll at a smaller detent expands the sheet first; the content scrolls once it's at its largest.                     |
| `gestureEnabled`                  | `boolean`                     | `true`    | Whether a drag or a tap on the dimming sends the sheet away. Off, the sheet resists a drag below its smallest detent.   |
| `contentStyle`                    | `{ backgroundColor }`         | the app's | `'transparent'` shows the sheet's material: glass, turning opaque past the middle toward its large detent.              |
| `unstable_sheetFooter`            | `() => ReactNode`             | —         | A view along the sheet's bottom, such as a button. The content stops above it and the sheet's material shows behind it. |

## Android behaviour

- Detents follow iOS 27.2's rule, so a sheet's heights carry over to any screen size: a sheet below large floats 8 in
  from the sides and bottom, and its height is `f × (screen − status bar − 65) + 32.5`. At large it's flush with the
  sides and bottom.
- Between large and the detent below it, the sheet comes away from the edges as it moves: its side and bottom inset go
  from 0 to 8 with its position, and its bottom corners stay concentric with the screen's (68 flush, about 60 at 8 in, on the Pro Max).
- The content is laid out at the screen's width and scaled to the sheet's, as iOS's is, so as the sheet comes away from
  the edges the content shrinks with it in one motion rather than laying out again.
- Material, with no background of its own: frosted glass below large, blurring the page and the tab bar through it, and
  opaque white (`#1C1C1E` in dark mode) at large. The switch happens as the sheet crosses the middle between large and
  the next detent, over 220ms, even with the finger still down, as iOS's does.
- A list in a sheet follows the material, as iOS 27.2's does: its cards are a translucent grey on glass and turn solid
  white (`#2C2C2E` dark) as the sheet turns opaque, and its page fills in grey behind them.
- Motion, measured frame by frame against iOS: the sheet presents and settles on a critically damped spring (no bounce,
  settled in about 0.4s). A drag follows the finger one to one and stops hard at the largest detent. Let go, it goes to
  the detent nearest where the release's speed would carry it, or away, carrying the finger's speed. A tap on the
  dimming sends it down in 105ms, easing in for two frames and then dropping, on iOS's curve. The dimming follows the
  sheet's position.
- A finger on a floating sheet in dark mode presses it as a glass button is pressed, as iOS 27.2's is: anywhere on
  it, a row or a bar button too, the sheet grows about 2pt at each edge and lights up under the finger, over its rows
  and background. It stays pressed while the touch drags the sheet and lets go when the finger lifts. The large sheet
  doesn't press, and neither does a light one, as on iOS.
- A bar button whose touch drags the sheet stays pressed until the finger lifts, as on iOS, and stretches with the
  finger's travel: dragged 275 down, iOS's Done goes 9% narrower and 8% taller, and Lucent's matches it.
- A drag on the dimming does nothing, as on iOS: the page under it doesn't scroll.
- Scrolling content and the sheet share one drag, decided as iOS 27.2's sheet decides it, with iOS's scroll physics
  (deceleration, rubber band, scroll indicator) inside:
  - Up at a smaller detent (with `sheetExpandsWhenScrolledToEdge`), the sheet rises with the finger, and once it's at
    its largest the content scrolls the rest of the same drag.
  - Down, the sheet moves only if the content was at its top as the drag began: a drag that starts on scrolled content
    scrolls it back and rubber-bands past its top, and the sheet stays.
  - A fling ends where it lets go: a fling up from a smaller detent takes the sheet to its largest, the content still.
  - A list with pull to refresh keeps a pull from its top for the refresh, at every detent; the sheet doesn't move.
  - A mouse wheel on a sheet held at a smaller detent steps it up.
- The keyboard, as iOS 27.2 handles it: focusing a field in a sheet that has a larger detent takes it to its largest,
  with the keyboard over its bottom. When the keyboard closes, the sheet goes back to the detent it was at, unless it
  was moved meanwhile. Dragged down while typing, the sheet lets go of the field and the keyboard closes. A sheet with
  nowhere larger to go rides up on the keyboard instead.
- A sheet over a sheet opens 10 lower at its large detent, and the one below sets back into a card 16 in from the
  sides, its grabber hidden, as the top one rises.
- Under a dimming sheet, the page's navigation bar and toolbar buttons go grey and flat, as UIKit draws tinted
  controls there: the glass keeps its outline and loses its shadow.
- The grabber draws over the bar's scroll edge, so it stays in view once the content scrolls under the bar.
- The sheet covers the tab bar, which takes no touches while a sheet is up.
- **Large detent's top:** Android hands a downward drag that starts in the top 13dp under the status bar to the
  notification shade, so a sheet there could never be dragged down by its grabber. Lucent's large detent starts 14dp
  below the status bar for that reason; iOS's starts right at it.
- Back, the Back key and Android's back gesture dismiss the sheet as Done does. Mid-dismissal, the sheet ignores new
  touches, as UIKit's does.

### Differences from iOS

- The page under an undimmed detent (`sheetLargestUndimmedDetentIndex`) is visible but doesn't take touches.
- A sheet set back behind another dims as the page does (×0.8); iOS dims it a little less (about ×0.88).
- iOS's `fitToContents` sizes React Native content oddly (a `List` opens at an empty large sheet, a short scroll view
  very small). Android fits the content's real height.

## Accessibility

On Android, as on iOS:

- **TalkBack** reads the grabber as a button, "Sheet Grabber", with its state, "Half screen" or "Expanded", and
  activating it steps the sheet as a tap does.
- **Reduce Motion:** iOS 27.2 keeps the sheet's motion with Reduce Motion on, so Lucent does too, with Android's
  "Remove animations" as well.
- **High contrast text** (Android) stands for iOS's Increase Contrast: the grabber draws stronger, at the tertiary
  label's contrast strength, and the sheet is drawn solid. iOS's Increase Contrast also makes the dimming about 3%
  darker, which Android doesn't.
- **Right-to-left languages** mirror the sheet as iOS does, checked against iOS 27.2 in Arabic: the bar's Done button,
  a list's checkmarks and chevrons swap sides, and the content keeps the same insets at every detent.
- **Haptics:** none. UIKit's sheet plays no haptic as it settles at a detent or dismisses, and Lucent's doesn't either.

## Solid fallback

Below Android 13, with high-contrast text, or with `setGlassFallback('solid')`, the sheet is drawn solid in light and
dark mode, without the shader: an opaque card, with the same detents, motion and dimming.
The bar's buttons on it lie flat, with their outline and no shadow, as One UI's buttons on a sheet do. A touch doesn't
press the solid sheet.
