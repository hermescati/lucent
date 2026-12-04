---
'expo-lucent': minor
---

Lucent's Android text is now Inter (SIL Open Font License, bundled and loaded with expo-font), set as iOS sets SF: iOS's text styles, SF's tracking by size, and Inter Display from 20pt as SF Pro Display takes over there, measured against iOS 27.2 to within about 1% of SF's widths where Roboto ran 2–9% narrow; the button's padding, the tab bar's widths, the bar's label weights and the text fields' baseline are refitted to it. `LucentProvider` gains `typeface`: `'system'`, a family name, or a family per weight, which every component takes on Android and, on iOS, the navigation bar's titles and text buttons, `NativeTabs`' labels, and `Button`, `TextInput` and `TextEditor` through SwiftUI's `font`, scaling with Dynamic Type. `useLucentFont` gives app text the same font for SwiftUI's text styles or a size of its own.
