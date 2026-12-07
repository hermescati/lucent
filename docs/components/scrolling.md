<!-- lucent:component
name: Scrolling
family: content
order: 4
copies: React Native
android: iOS's drag, fling, rubber band, bounce, paging and scroll indicator
exports: ScrollView, FlatList, SectionList
-->

# Scrolling

`ScrollView`, `FlatList` and `SectionList` are React Native's, with iOS's scrolling on both platforms. Their props are
React Native's, so React Native's docs apply. iOS-only props such as `bounces`, `decelerationRate`, `contentInset` and
`indicatorStyle` work on Android too.

- **iOS:** React Native's own components, which are UIKit's `UIScrollView`. Lucent re-exports them.
- **Android:** React Native's scroll view still lays out the content and sends the scroll events. Lucent's native view
  around it moves the content the way `UIScrollView` does, measured against iOS 27.2 on the iPhone 18 Pro Max simulator:
  the drag, the fling, the rubber band past either edge, the bounce, paging and snapping, the animated `scrollTo` and
  iOS's scroll indicator.

Lucent's `List` and the text fields' scrolling use the same physics.

<p align="center">
  <img src="../media/scrolling.webp" width="540" alt="The playground's Components list on Android: pulled down past the top so the content stretches and springs back, flicked up to the end, where it bounces as the large title collapses and the tab bar minimizes, then flicked back to the top" />
</p>

> Try it: in the [playground](../../example), open **Components → Scrolling**. Every prop below has a row there, with
> `ScrollView`, `FlatList` or `SectionList` and content that fits, overflows or pages.

## Usage

Import them from Lucent in place of React Native:

```tsx
import { FlatList, ScrollView } from 'expo-lucent';

export default function Campaigns({ campaigns }) {
  return (
    <FlatList
      data={campaigns}
      keyExtractor={(campaign) => campaign.id}
      renderItem={({ item }) => <CampaignRow campaign={item} />}
      contentInsetAdjustmentBehavior="automatic"
    />
  );
}

export function Gallery({ photos }) {
  return (
    <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}>
      {photos.map((photo) => (
        <Photo key={photo.id} photo={photo} />
      ))}
    </ScrollView>
  );
}
```

In Lucent's `Stack` or `NativeTabs`, a `ScrollView` or list is the screen's own scroll view, as a `UIScrollView` is to
UIKit's bars:

- the navigation bar follows it and collapses its large title;
- the tab bar minimizes;
- with `contentInsetAdjustmentBehavior` other than `'never'`, the content starts below the bar and ends above the bars
  at the bottom.

Refs work as React Native's: `scrollTo`, `scrollToEnd`, `scrollToIndex` and the rest, and Reanimated's `scrollTo` and
scroll handlers.

## Props

Every React Native prop passes through. These are the ones whose Android behaviour Lucent changes, most of them iOS-only
in React Native. Lucent adds none.

| Prop                                                             | Type                                   | Default                   | Notes                                                                                               |
| ---------------------------------------------------------------- | -------------------------------------- | ------------------------- | --------------------------------------------------------------------------------------------------- |
| `bounces`                                                        | `boolean`                              | `true`                    | The rubber band past either edge. Off, the content stops at the edge.                               |
| `alwaysBounceVertical`, `alwaysBounceHorizontal`                 | `boolean`                              | `true` along the scroll   | Content that fits still bounces.                                                                    |
| `decelerationRate`                                               | `'normal' \| 'fast' \| number`         | `'normal'`                | How much of a fling's speed is left after each millisecond: 0.998 for `normal`, 0.99 for `fast`.    |
| `pagingEnabled`                                                  | `boolean`                              | `false`                   | A swipe moves at most one page and settles on UIKit's spring.                                       |
| `snapToInterval`, `snapToOffsets`                                | `number`, `number[]`                   | —                         | The flick's landing moves to a snap point, as React Native's iOS rules pick it.                     |
| `snapToAlignment`, `snapToStart`, `snapToEnd`                    | as React Native's                      | `'start'`, `true`, `true` |                                                                                                     |
| `disableIntervalMomentum`                                        | `boolean`                              | `false`                   | With `snapToInterval`: one interval on at most.                                                     |
| `contentInset`                                                   | `{ top, bottom, left, right }`         | —                         | Room around the content, reached by scrolling to either end, with iOS's negative offsets before it. |
| `contentInsetAdjustmentBehavior`                                 | as React Native's                      | `'never'`                 | In `Stack` or `NativeTabs`: anything but `'never'` clears the bars.                                 |
| `showsVerticalScrollIndicator`, `showsHorizontalScrollIndicator` | `boolean`                              | `true`                    | iOS's indicator.                                                                                    |
| `indicatorStyle`                                                 | `'default' \| 'black' \| 'white'`      | `'default'`               | `default` is black at 35% in light mode and white at 50% in dark.                                   |
| `scrollIndicatorInsets`                                          | `{ top, bottom, left, right }`         | —                         | Added to the bars' own insets, which the indicator's track always clears.                           |
| `keyboardDismissMode`                                            | `'none' \| 'on-drag' \| 'interactive'` | `'none'`                  | `interactive` closes the keyboard as the drag starts, as `on-drag` does (see below).                |
| `scrollEnabled`                                                  | `boolean`                              | `true`                    |                                                                                                     |

`maximumZoomScale` and the other zoom props do nothing on Android.

## Android behaviour

All measured on iOS 27.2 and matched frame by frame on a release build:

- **The drag** follows the finger 1:1 once it has gone 10pt, as UIKit's pan does, and follows the fingers' centre, so a
  second finger put down or lifted doesn't move the content. A drag more across than along the scroll is left to what's
  around it.
- **A fling** carries on and slows down, losing 0.2% of its speed each millisecond (`normal`).
- **Past an edge** the content stretches by UIKit's rubber band, `(1 − 1 / (x · 0.55 / d + 1)) · d` for a pull of `x`
  in a view `d` long.
- **The bounce:**
  - A flick that reaches an edge goes past it and comes back on a critically damped spring (ω 11.5).
  - A stretch you let go of goes back more slowly, as an exponential (ω 9.4).
  - A touch during a fling or a bounce stops it where it is, and the tap goes no further.
- **Paging** settles on the page nearest where the flick would coast to, at most one page on, on a spring just under
  critical (ω 15.8, ζ 0.87). Snapping coasts to its point on the normal deceleration.
- **An animated `scrollTo`**, and a tab tapped again to go to the top, take 291ms on UIKit's curve,
  `cubic-bezier(0.35, 0.02, 0.67, 1)`.
- **The scroll indicator** is iOS's:
  - 3pt wide and 3pt in from the edge, along a track between the bars.
  - At least 36pt long, shrinking to 7pt while stretched.
  - It shows while the content moves, is held 1.08s once it stops, then fades over 190ms.
  - It stays at the right in right-to-left layouts, as on iOS.
- **Pull to refresh** on Lucent's `List` follows the finger 1:1 for its lead before the rubber band takes over, and
  the content rests below the spinner while it runs.
- **Horizontal scroll views** keep a sideways drag from the stack's swipe back, as on iOS: a pull past the leading edge
  rubber-bands instead of going back.
- **A mouse wheel or a trackpad** scrolls the content by its steps.

## Accessibility

- TalkBack scrolls a page at a time with its scroll gestures. A page is what shows between the bars, scrolled on the
  same 291ms curve.
- Reduce Motion changes nothing, as iOS keeps its scroll physics with it on.

## Differences from iOS

- **No status bar tap.** Android's status bar takes every touch in its strip, so the tap that scrolls to the top on iOS
  never reaches the app. Tapping the current tab again does it, as on iOS.
- **The keyboard doesn't follow the finger.** `keyboardDismissMode="interactive"` closes it as the drag starts, as
  `on-drag` does.
- **Sheets keep React Native's scrolling.** A scroll view inside a sheet has no rubber band or iOS deceleration yet,
  and a `List`'s pull to refresh doesn't run in one.
- **No zooming.**
