---
'expo-lucent': patch
---

Android: the navigation bar's back button tapped just after a push starts no longer aborts the app. The covered screen still shows its bar until the push moves, and going back from it took it out from under the push, which react-native-screens can't finish. The tap is now dropped, as iOS ignores back mid-transition, as the Back key already was.
