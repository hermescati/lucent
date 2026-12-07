---
'expo-lucent': minor
---

Add `ScrollView`, `FlatList` and `SectionList`: React Native's, with iOS's scrolling on Android. On iOS they're React Native's own. On Android, Lucent moves React Native's scroll view as `UIScrollView` does, measured on the iOS 27.2 simulator and matched frame by frame:

- the drag follows the fingers' centre 1:1;
- a fling decelerates at 0.998 per ms (0.99 for `fast`);
- UIKit's rubber band past either edge;
- a flick's bounce on a critically damped spring, and a stretch let go that goes back more slowly;
- a touch that stops a fling or bounce where it is;
- `pagingEnabled` on UIKit's page spring, and `snapToInterval` and `snapToOffsets` landing on their points;
- an animated `scrollTo` on UIKit's 291ms curve;
- `contentInset`;
- iOS's scroll indicator with its styles and insets, shrinking while stretched and fading 1.08s after the content stops;
- TalkBack page scrolls.

In `Stack` or `NativeTabs` the scroll view is the screen's own: the large title and the tab bar follow it, and `contentInsetAdjustmentBehavior` clears the bars. `List` and `TextEditor` scroll on the same physics, and `List`'s pull to refresh follows the finger before the rubber band takes over. `TextEditor`'s text is no longer cut at the box's top and bottom edges while it scrolls.
