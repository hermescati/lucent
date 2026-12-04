---
'expo-lucent': minor
---

Add `ContentUnavailableView`: an empty state with a `title`, `sf` (`md` on Android), `description` and `actions` (small buttons, as SwiftUI makes them there), centred in the space it fills, or SwiftUI's search variant with `search` (`true`, or the text searched for). On iOS it renders SwiftUI's `ContentUnavailableView`; on Android, Lucent draws iOS's grey symbol, bold title and secondary description.
