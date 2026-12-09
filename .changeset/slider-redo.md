---
'expo-lucent': patch
---

`Slider` matched to iOS 27.2:

- iOS draws SwiftUI's slider through Lucent's own view, straight into a `List` row's SwiftUI (it overflowed its row);
- Android's slider is rebuilt from the simulator's measurements: a 6pt track and ticks that blend into what's behind, a 37×24 thumb kept inside the track's ends with iOS's shadow, and a 58×38 clear glass lens while held;
- the motion follows iOS's recordings: the lens grows on the press and shrinks back frosting white, the thumb follows the finger one to one, resists near steps and flows between them, rubber-bands past the ends and springs back, with a haptic tick at each step;
- Reduce Motion keeps the plain thumb, high-contrast text strengthens the fill as iOS's Increase Contrast does, right to left is mirrored, and the touch area reaches 48dp;
- the solid fallback paints the track and ticks opaque and keeps the thumb's shadow while held.
- the end icons bounce as a drag reaches the minimum or maximum, the thumbless slider drags (thickening while held), and labelled ticks mark values without snapping to them, as on iOS;
- iOS now follows changes to `step`, `ticks`, `thumb` and `tintColor` after the slider first draws (they kept their first values), and takes `LucentProvider`'s tint.
