---
'expo-lucent': patch
---

On Android, a scroll view that starts at or below the navigation bar, such as a list under a fixed area at the top of a screen, no longer brings in the bar's scroll edge or collapses its large title as it scrolls: its content never passes under the bar, and iOS 26 draws the edge only where a scroll view meets the bar.
