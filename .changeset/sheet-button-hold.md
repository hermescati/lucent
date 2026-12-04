---
'expo-lucent': patch
---

On Android, a sheet's bar button held while its touch drags the sheet stays pressed until the finger lifts, as iOS 27.2's does, where the sheet's drag cancelled the press. While held, it stretches with the finger's travel: dragged 275pt down, it goes 9% narrower and 8.4% taller, as iOS's Done does, and settles back with the press. A floating sheet in dark mode now presses as iOS's does: a touch anywhere on it, a row or a bar button too, grows it about 2pt at each edge and lights it under the finger, over its content, through a drag of the sheet until the finger lifts. The large sheet, a light one and the solid look don't press, as on iOS.
