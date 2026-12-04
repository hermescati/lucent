---
'expo-lucent': patch
---

Android: a Button grows with the text size as iOS 27.2's does. Its label steps through iOS's sizes (subheadline at the small size, body otherwise), the capsule grows 1.196 points per point of label, and its sides pad a little more at each accessibility size; before, the label scaled inside a capsule that stayed the same height.
