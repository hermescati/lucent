<!-- lucent:component
name: Text fields
family: content
order: 5
copies: `@expo/ui`, SwiftUI
android: iOS's fields, cursor, selection handles and glass loupe
exports: TextInput, TextEditor
-->

# Text fields

The fields iOS 26 and 27 draw for typing: a single line, a password, a field that grows a line at a time, and a box of
text for longer writing.

- **`TextInput`** copies `@expo/ui`'s universal `TextInput`, so its props are Expo's and Expo's docs apply. It's
  SwiftUI's `TextField`, or `SecureField` with `secureTextEntry`, and grows with `multiline`.
- **`TextEditor`** is SwiftUI's `TextEditor`, which Expo doesn't have: a box that fills its frame and scrolls inside it.
  Its props are named as `TextInput`'s.

Both are form rows in a `List` or `FieldGroup.Section`, and bare text anywhere else, as SwiftUI's are.

- **iOS:** SwiftUI's own fields: `TextInput` through `@expo/ui`, `TextEditor` through a small native view of Lucent's.
- **Android:** Lucent's recreation on React Native's text input, measured against iOS 27.2 on the iPhone 18 Pro Max
  simulator: iOS's type, cursor, selection handles, loupe and line breaking, drawn natively.

<p align="center">
  <img src="../media/text-fields.webp" width="540" alt="Lucent's multiline text field on Android in dark mode, in a form row: tapped at the end of its text, typed into until it grows a line, then the cursor held up into the glass loupe and dragged along the text to where it's let go" />
</p>

> Try it: in the [playground](../../example), open **Components → Text Fields**. Each field has a page with its
> options, the field in a form row, and the same field on its own a tap away.

## Usage

The text lives in an observable state from `@expo/ui`'s `useNativeState`, as Expo's `TextInput` takes it, or the field
keeps its own and reports each edit through `onChangeText`.

```tsx
import { useNativeState } from '@expo/ui';
import { FieldGroup, List, TextEditor, TextInput } from 'expo-lucent';

export default function NewCampaign() {
  const name = useNativeState('');
  const notes = useNativeState('');
  return (
    <List>
      <FieldGroup.Section title="Campaign">
        <TextInput value={name} placeholder="Campaign name" returnKeyType="next" />
        <TextInput placeholder="Password" secureTextEntry autoComplete="password" />
        <TextInput placeholder="Description" multiline />
      </FieldGroup.Section>
      <FieldGroup.Section title="Notes">
        <TextEditor value={notes} style={{ height: 120 }} />
      </FieldGroup.Section>
    </List>
  );
}
```

`ref.focus()`, `blur()`, `clear()` and `isFocused()` work on both; `TextInput`'s ref also has `setSelection(start, end)`.

## `TextInput` props

The same as `@expo/ui`'s `TextInput`. Lucent adds none.

| Prop                                       | Type                                               | Default        | Notes                                                                                   |
| ------------------------------------------ | -------------------------------------------------- | -------------- | --------------------------------------------------------------------------------------- |
| `value`                                    | `ObservableState<string>`                          | —              | From `useNativeState`. Omit to let the field keep its own text.                         |
| `onChangeText`                             | `(text) => void`                                   | —              | Every edit.                                                                             |
| `defaultValue`                             | `string`                                           | —              | The starting text without `value`.                                                      |
| `placeholder`, `placeholderTextColor`      | `string`, `ColorValue`                             | tertiary label | Shown while empty.                                                                      |
| `secureTextEntry`                          | `boolean`                                          | `false`        | A password: iOS's dots, and typing into it again replaces what's there.                 |
| `multiline`                                | `boolean`                                          | `false`        | Grows a line at a time. Return still submits, as `@expo/ui`'s does.                     |
| `numberOfLines` (`rows`)                   | `number`                                           | —              | With `multiline`: reserves that many lines from the start and scrolls inside past them. |
| `keyboardType` (`inputMode`)               | `KeyboardTypeOptions`                              | `'default'`    |                                                                                         |
| `returnKeyType` (`enterKeyHint`)           | `ReturnKeyTypeOptions`                             | `'default'`    |                                                                                         |
| `onSubmitEditing`                          | `(text) => void`                                   | —              | Return, after which the field lets go of the keyboard.                                  |
| `autoCapitalize`                           | `'none' \| 'sentences' \| 'words' \| 'characters'` | `'sentences'`  |                                                                                         |
| `autoCorrect`                              | `boolean`                                          | `true`         | Off, no corrections or spell-check underlines.                                          |
| `autoComplete`                             | `AutoComplete`                                     | —              | Autofill's hint.                                                                        |
| `autoFocus`, `selectTextOnFocus`           | `boolean`                                          | `false`        |                                                                                         |
| `editable` (`readOnly`)                    | `boolean`                                          | `true`         | Not editable, the text can still be selected and copied.                                |
| `maxLength`                                | `number`                                           | —              |                                                                                         |
| `textAlign`                                | `'auto' \| 'left' \| 'right' \| 'center'`          | `'auto'`       | `'justify'` falls back to the default, as on iOS.                                       |
| `cursorColor`, `selectionColor`            | `ColorValue`                                       | the accent     | On iOS one tint covers both.                                                            |
| `selectionHandleColor`                     | `ColorValue`                                       | the accent     | Android only, as in Expo.                                                               |
| `caretHidden`                              | `boolean`                                          | `false`        | Hides the cursor and, as on iOS, the selection highlight.                               |
| `onFocus`, `onBlur`                        | `() => void`                                       | —              |                                                                                         |
| `onSelectionChange`, `onContentSizeChange` | functions                                          | —              |                                                                                         |
| `style`, `textStyle`                       | `UniversalStyle`, `UniversalTextStyle`             | —              | A `textStyle.fontSize` takes UIKit's line height for that size.                         |
| `testID`                                   | `string`                                           | —              |                                                                                         |

## `TextEditor` props

Lucent's own, as Expo has no `TextEditor`. It has no placeholder and no submit, as SwiftUI's has neither, and Return
always starts a new line.

| Prop                                                         | Type                              | Default   | Notes                                                                       |
| ------------------------------------------------------------ | --------------------------------- | --------- | --------------------------------------------------------------------------- |
| `value`, `onChangeText`, `defaultValue`                      | as `TextInput`'s                  | —         |                                                                             |
| `style`                                                      | `ViewStyle`                       | —         | `height` (or `minHeight`) sets the box; in a form, the row is that plus 30. |
| `textStyle`                                                  | `{ fontSize, fontWeight, color }` | body text |                                                                             |
| `keyboardType`, `autoCapitalize`, `autoCorrect`, `maxLength` | as `TextInput`'s                  |           |                                                                             |
| `autoFocus`, `editable` (`readOnly`)                         | `boolean`                         |           |                                                                             |
| `cursorColor`, `selectionColor`, `textAlign`                 | as `TextInput`'s                  |           |                                                                             |
| `onFocus`, `onBlur`, `ref`, `testID`                         |                                   |           | The ref is `TextInput`'s without `setSelection`.                            |

## Android behaviour

- **Type and rows**, from iOS 27.2: body text at 17 on a 22 line, following the system's text size as Dynamic Type
  does. A form row is the line plus 15 above and below (52 at the default size), with the separator from the text's
  start. On its own the field is bare text, as tall as its line. A `textStyle.fontSize` takes UIKit's line for that size
  (a 22pt field's row is 58, as on iOS).
- **Placeholder** in the tertiary label colour. No clear button, as SwiftUI's field has none.
- **The cursor** is iOS's: 2 wide, a line tall, in the accent, fading on UIKit's one-second cycle (held 500ms, out over
  150, gone 200, in over 150) and held solid while typing or moving. It's drawn natively from the text's layout, so it
  keeps up with fast typing. Scrolled text takes it along and the field's edges clip it.
- **Selection** highlights at about a fifth of the accent, with iOS's handles: 2pt bars with 16pt dots above the start
  and below the end, each a 44pt touch target. A double tap selects the whole word, however long.
- **Dragging a handle** shows iOS's loupe above the line: a Liquid Glass lens, 116.7 by 85.7, magnifying 1.23 times. It
  grows out of the line on a spring, stretches a little the way it's moving (at most 5%), and shrinks away in 55ms.
  Android's selection menu hides while a handle moves.
- **Moving the cursor:** a press held still for 350ms takes the cursor, as iOS's does. It floats under the finger with
  the loupe over it, and glides to the nearest letter on release.
- **Line breaking** fills each line before breaking, as UIKit does, and a word too long for its line splits with a
  hyphen.
- **SecureField:** iOS's dots, 7.3 across on a 10 pitch, scrolling past the field's width to keep the cursor in view.
  Focused again with text in it, the first key typed replaces the text, as iOS's does.
- **Multiline** grows 22 a line in one frame, as iOS's does, and `numberOfLines` reserves its lines from the start.
- **Return** submits and lets go of the keyboard, in a multiline field too, as `@expo/ui`'s field does on iOS.
- **The keyboard closing**, with Back or the system's own button, lets go of the field, as closing iOS's keyboard does.
- **A field that scrolls** shows iOS's scroll indicator while it does: a 3pt bar, 3pt in from the right edge, held 1.1s
  after the text stops and fading over 0.2s. A swipe scrolls the text and leaves the cursor where it was, and leaves an
  unfocused field unfocused, as iOS does.

### Differences from iOS

- **Text** is Inter, Lucent's Android typeface ([Theming](../theming.md#typeface)), set where UIKit sets SF in the line
  (the placeholder's capitals level with iOS's, its baseline 0.4pt lower). A `textStyle.fontFamily` replaces it.
- **Spell-check suggestions** are Android's own popup, a card with a list. iOS shows a one-line capsule under the word.
- **The edit menu** (Cut, Copy, Paste) is Android's floating toolbar, not iOS's glass capsule.
- **Scrolling** is Android's: no momentum after a flick, and no rubber band at the ends.

  These three are system-level behaviour, listed in [Later](../later.md) to be recreated apart from the fields.

- **Hyphens** at a split word are drawn over the text, not inserted into it, so copying the text doesn't include them.
- **`modifiers`** (SwiftUI's) and the `selection` observable state have no effect on Android. `onSelectionChange` and
  `ref.setSelection` work.
- **The loupe's glass** needs Android 13. Below it, the loupe is a plain magnifier in a capsule.
- **On iOS**, a multiline `TextInput` in a form row doesn't show starting text longer than a line: an `@expo/ui` bug in
  SwiftUI's vertical text field inside a `List`. Typed text shows. Android shows it.

## Accessibility

On Android, as on iOS:

- **TalkBack** reads each field as an edit box with its text, and its placeholder as the hint.
- **Larger text** grows the line and the row with the system's text size, as Dynamic Type does: at 1.3× a form row is
  59 (iOS 58 at the nearest size).
- **Reduce Motion:** iOS 27.2 keeps the cursor's fade and the loupe's motion with Reduce Motion on, so Lucent keeps
  them with Android's "Remove animations" as well.
- **High contrast text** (Android) stands for iOS's Increase Contrast: the placeholder draws darker, at iOS's values.
- **Right-to-left languages:** the text and the placeholder sit at the right, as on iOS 27.2 (English typed in an
  Arabic app too). A password's dots stay at the left.

## Solid fallback

The fields draw no glass of their own, so they look the same with the solid fallback, below Android 13, with
high-contrast text or with `setGlassFallback('solid')`. Only the loupe changes: there it's a plain magnifier in a
capsule, with the same size, zoom and motion.
