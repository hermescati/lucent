---
'expo-lucent': patch
---

Android: with high-contrast text on, Lucent's icons keep their colour and no longer sit in a black or white box. Material Symbols were drawn as text, which Android redraws on a box of its own with that setting, where iOS leaves SF Symbols alone; they're now drawn as shapes, in the same place. This reaches every icon: tab bar, navigation bar and toolbar items, buttons, list rows, menus, search, the switch and the segmented control.
