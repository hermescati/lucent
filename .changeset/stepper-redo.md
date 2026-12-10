---
'expo-lucent': patch
---

`Stepper` matched to iOS 27.2:

- iOS draws SwiftUI's stepper through Lucent's own view, with a real `disabled` (it used to collapse the range), and follows a label added or removed after it first draws;
- Android's stepper is rebuilt from the simulator's measurements: the capsule blends into what's behind as iOS's does, a pressed half darkens at once, the divider is 1pt, the glyph at an end greys, and `disabled` looks unchanged, as on iOS;
- a side steps as it's touched and, held, repeats at iOS's pace (every 0.5s, then 0.1s from 3s, then 0.05s);
- labelled steppers lay out as iOS's rows, in a list too; TalkBack reads two buttons as VoiceOver does; Increase Contrast and right to left match iOS; the solid fallback paints it opaque.
