---
'expo-lucent': patch
---

`ProgressView` matched to iOS 27.2:

- iOS draws SwiftUI's progress view through Lucent's own view; the app's accent tints the bar but not the spinner, and a timer follows a new span;
- Android's bar is rebuilt from the simulator's measurements: an 8pt smallest fill, the fill's top shading, the labels' spacing, a timer whose bar moves every frame and whose clock rounds as iOS's;
- the spinner (also pull to refresh and a loading `Button`) turns at iOS's pace, a spoke every 0.1s, with iOS's shading and sizes 14, 20 and 35;
- in a list it lays out as iOS's rows; TalkBack reads it as VoiceOver does; Increase Contrast and right to left match iOS.
