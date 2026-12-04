---
'expo-lucent': minor
---

Add `Alert`, with React Native's API: `Alert.alert` and `Alert.prompt` make the same calls on both platforms. On iOS it's React Native's `Alert`, UIKit's alert; on Android, Lucent draws iOS 27.2's, measured frame by frame on the simulator, in a window above the app and any sheet: a 320-wide liquid glass card with iOS's text, 48pt capsule buttons side by side or stacked, and vibrant colours taken off what's behind it; one spring for the card, the dimming and the fade; the card growing and lightening under a press and stretching after a dragged finger; a prompt's fields followed by the card as the keyboard opens; Back pressing the cancel button; one alert at a time; every text size, right to left, TalkBack, Remove animations, and a solid look below Android 13 and with high-contrast text. `LucentProvider` mounts the host that draws it; without it, Android shows its own dialog, as React Native's does.
