---
'expo-lucent': patch
---

Android: pressing Back just as a screen was pushed could abort the app. When no back transition could start, the stack went back through JavaScript a moment later, and by then a tap could have pushed a screen whose push was still running; popping it from under that transition left react-native-screens finishing it on a stack of one screen. That delayed back is now dropped while a transition is running, as a back pressed mid-transition already is.
