---
'expo-lucent': minor
---

Add `Button`, with the same API as `@expo/ui`'s plus Lucent's additions: the `borderless`, `glass` and `glassProminent` variants, SwiftUI's `role` (`cancel`, `destructive`, `close`, `confirm`), five control sizes, border shapes (`shape`, `cornerRadius`), `icon`, `loading` and `tintColor`, and full width through `style`. On iOS it renders SwiftUI's button; on Android, Lucent draws iOS 27.2's, measured on the simulator: continuous capsules and rounded rectangles, held colours and timing per style and scheme, disabled greys, iOS's activity indicator while loading, and real glass for the glass styles. A sideways drag that starts on a button stays the button's rather than swiping back. `useButtonColor()` gives custom `children` the label colour. The theme gains `buttonFill`, `buttonDestructive` and `buttonDisabled`.
