# Later

System-level behaviour Lucent will recreate on Android, kept apart from the components that use it. Each item is
measured on iOS 27.2 (iPhone 18 Pro Max simulator) before it's built.

## Scrolling

Android's scrolling feels dead next to iOS's, on pages and in text alike. One native engine with iOS's behaviour,
used by Lucent's own `ScrollView` and `FlatList` (React Native's API, the physics native) and by the text fields'
own scrolling:

- the content follows the finger 1:1;
- a flick keeps going and slows down on iOS's long curve;
- past an edge, a rubber band with growing resistance, springing back on release;
- iOS's scroll indicator, shrinking while stretched (today's Android fields already draw it: 3pt, 3pt in, black at 35%);
- a tap during a flick stops it without placing the cursor;
- content that fits hands the swipe to the page around it.

The overscroll also feeds pull to refresh and the nav bar's large title, which grows when a page is pulled down.

To measure first: the deceleration, how far the band stretches per pull, the spring back, the indicator's shrink,
whether short content bounces, and the handoff between an editor and the page it sits in.

Order: after the text fields and Alert.

### Scrolling in sheets

The scrolling PR leaves sheets on React Native's own scrolling: no rubber band or iOS deceleration inside a sheet yet,
and a list's pull to refresh doesn't run in one. The sheet's drag (a gesture-handler pan, on the UI thread) decides
frame by frame whether the sheet or the content takes the finger, and holds the content at its top by scrolling it back;
the physics view moves the content from the finger itself, so it undoes that, and the two gestures fight over the touch.

To do: decide it natively, in the physics view, with one drag shared between the sheet and its content: the sheet's
position, its detents and spring, and the content's scroll and stretch. Then recheck the sheet's motion against its iOS
recordings (expand on scroll, drag down from the content's top, the hard stop at the largest detent, flings).

### Swipe back over sideways scrolling and controls

A horizontal scroll view (and a control held by `SidewaysTouchView`) claims a sideways drag after 4pt, asking its
parents not to take the touch, which cancels the stack's swipe back before its own 10pt. Gesture handler sees each
event before the views do, though, so a flick fast enough to move more than 10pt in its first event (≈25pt per event
on a 120Hz screen) starts the swipe back first. On iOS the scroll view wins (a pull past its leading edge rubber-bands).

To do: the swipe back gives way when the touch starts on a horizontal scroll view or a sideways control, decided at
touch-down rather than raced on the first move.

### The keyboard following the finger

`keyboardDismissMode="interactive"`: on iOS the keyboard follows a drag that reaches it and, on release, closes or
comes back. On Android it closes at the drag's start for now, as `on-drag` does. Not measured yet: the simulator
wouldn't show its on-screen keyboard (Device Hub kept a hardware keyboard attached, even with its "Simulate hardware
keyboard" setting off).

To measure on iOS 27.2: where the keyboard starts following (the finger reaching its top edge, or before), whether it
moves 1:1, what decides close or return on release (velocity, distance), the motion of each, and whether the content
and its inset follow the keyboard.

To do on Android (11 and up): the physics view takes the keyboard's position during its drag with
`WindowInsetsController.controlWindowInsetsAnimation(ime)` and finishes it shown or hidden on release; below 11, as
`on-drag`.

## Spell-check suggestions

Android shows its own popup when a misspelled word is tapped: a square card listing suggestions, "Add to dictionary"
and "Delete". Apps can't restyle it. iOS shows a one-line glass capsule under the word, the word selected:

- a misspelled word: its replacements side by side, with dividers ("sentence | sentences");
- a word autocorrect changed (light blue underline): the original word with an undo arrow, then other replacements;
- a word with none: "No Replacements Found" in grey.

iOS underlines words it can't fix with red dots; Android's line is wavy.

Both capsules follow iOS's taps in text, and a press that moves only a few points is still a tap:

- a tap on a misspelled word: the suggestions capsule;
- a tap on that word again, the capsule up: the capsule goes, the word stays selected with its handles;
- a tap on the cursor: the edit menu (Paste, Select, Select All, AutoFill), and again to hide it;
- a tap anywhere else: whatever's up goes and the cursor moves there.

On Android, Lucent would hide the system popup, ask Android's spell checker for the suggestions itself, show iOS's
capsule and replace the word on a pick; and draw iOS's dotted and blue underlines.

## Edit menu

The Cut / Copy / Paste bar over a selection. Android's is the system's floating toolbar; iOS's is a glass capsule like
the suggestions one. Built together with the spell-check capsule, which shares its shape and placement.

## Large title in right to left on iOS

On iOS in a right-to-left language, the navigation bar's large title is drawn mirrored: its letters are flipped and
read backwards. Found on iOS 27.2 with the app in Arabic, while checking the SegmentedControl's right to left. The
title should sit at the right and read normally, as UIKit's does. Android's mirrored bar is unaffected.

## No lone last word

UIKit sets multi-line text so its last line isn't a single word: it pushes a word down to keep the last one company.
In a ContentUnavailableView at a larger text size, iOS 27.2 wraps "Campaigns you create / appear here." where Android
leaves "here." alone. It's how iOS sets all its text, so it belongs to Lucent's text as a whole (titles, alerts,
descriptions), not one component. Android has no such setting; a text's layout would have to be checked and a line
break placed before the last line's word.
