---
'expo-lucent': patch
---

Scrolling in sheets on Android matches iOS 27.2:

- one drag is shared between the sheet and its scroll view: the sheet rises to its largest detent and the content scrolls the rest of the same drag; a drag down moves the sheet only if the content was at its top as it began, otherwise the content rubber-bands and the sheet stays;
- scroll views in sheets get Lucent's iOS scroll physics (deceleration, rubber band, indicator);
- a `List` with pull to refresh keeps its pull in a sheet, and without a large title the refresh starts at 91 of pull, as on iOS.
