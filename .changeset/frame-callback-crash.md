---
'expo-lucent': patch
---

Android: opening and closing a page with a list no longer throws "Cannot set property 'startTime' of undefined" in a debug build. The list turned its drag-to-scroll on and off from a worklet, which froze Reanimated's handle on it; each render registered the callback again under a new id the frozen handle never got, so turning it off reached a callback Reanimated had dropped. The list's drag-to-scroll now runs while the list is up, idle until a row is dragged, and the list's and the glass lenses' frame callbacks are registered once for as long as what they read stays the same, rather than on every render.
