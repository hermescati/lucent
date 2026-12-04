<!-- lucent:component
name: Content unavailable view
family: content
order: 5
copies: SwiftUI
android: iOS's empty state: symbol, title, description and actions
exports: ContentUnavailableView
-->

# Content unavailable view

The empty state iOS 17 and later draw when a screen has nothing to show: a grey symbol, a bold title, a description
and the actions that fix it, centred in the space left between the bars. The API follows SwiftUI's
`ContentUnavailableView` as `@expo/ui` exposes it, with the symbol named `sf` + `md` as in `NativeTabs.Trigger.Icon`,
`actions` taking React Native views, and SwiftUI's search variant as `search`.

- **iOS:** SwiftUI's `ContentUnavailableView`, through Lucent's own small Swift view (`@expo/ui`'s doesn't expose the
  search variant), so what's drawn is exactly iOS's.
- **Android:** Lucent's recreation, measured against iOS 27.2 on the iPhone 18 Pro Max simulator: the symbol, the type,
  the gaps and the actions, at every text size, light and dark, left to right and right to left.

<p align="center">
  <img src="../media/content-unavailable.webp" width="540" alt="Lucent's ContentUnavailableView on Android in dark mode: two buttons chosen on its page and shown, Create Campaign pressed, then back, search set to a searched text and shown, then back" />
</p>

> Try it: in the [playground](../../example), open **Components → Content Unavailable**. Every prop below has a row
> there, **Show It** opens the view as a screen would hold it (over the page or over an empty grouped list), and the
> page shows the code for what you set.

## Usage

```tsx
import { Button, ContentUnavailableView } from 'expo-lucent';

<ContentUnavailableView
  title="No Campaigns"
  sf="tray"
  md="inbox"
  description="Campaigns you create appear here."
  actions={<Button label="Create Campaign" onPress={create} />}
/>;
```

It fills the space it's given and centres its content there, so give it the screen or a box with a size or `flex: 1`.
Over an empty list, lay it over the list, as SwiftUI's `.overlay` does:

```tsx
<View style={{ flex: 1 }}>
  <List>{rows}</List>
  {rows.length === 0 ? (
    <View style={StyleSheet.absoluteFill}>
      <ContentUnavailableView title="No Campaigns" sf="tray" md="inbox" />
    </View>
  ) : null}
</View>
```

For a search that found nothing, SwiftUI's search variant draws the system's own symbol and words:

```tsx
<ContentUnavailableView search={query} />
```

## Props

| Prop          | Type                   | Default | Notes                                                                                                                                                                                           |
| ------------- | ---------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `title`       | `string`               | —       | Bold, in the label colour.                                                                                                                                                                      |
| `sf`          | `SFSymbol`             | —       | Lucent. The SF Symbol above the title on iOS.                                                                                                                                                   |
| `md`          | `AndroidSymbol`        | —       | Lucent. The Material Symbol above the title on Android. Without it, no symbol, and nothing holds its place.                                                                                     |
| `description` | `string`               | —       | In the secondary label colour, centred and wrapping.                                                                                                                                            |
| `actions`     | `ReactNode`            | —       | Below the description, centred and stacked: usually one or two `Button`s, which come out at the small control size, as SwiftUI makes them there.                                                |
| `search`      | `boolean \| string`    | —       | Lucent. SwiftUI's `.search`: a magnifying glass, "No Results" and "Check the spelling or try a new search."; with a string, `.search(text:)`: "No Results for “…”". It ignores the props above. |
| `testID`      | `string`               | —       |                                                                                                                                                                                                 |
| `style`       | `StyleProp<ViewStyle>` | —       | Layout only: margins and size.                                                                                                                                                                  |

A `Button` in `actions` takes the small size unless it's given one, as SwiftUI's `controlSize(.small)` does there.

## Android behaviour

All measured on iOS 27.2:

- **Type:** the title in title3 bold (20pt at the default text size), the description in title3 regular, in iOS's
  label and secondary label colours. A title that wraps sets a point more a line than title3's.
- **Symbol:** a 52pt Material Symbol in the secondary colour, 15pt above the title.
- **Wrapping:** the text wraps inside 36pt each side, as iOS's does.
- **Actions:** small, stacked 15pt apart, starting 30pt below the description.
- **Placement:** centred in the space between the bars, as iOS centres it in its safe area: under the navigation bar,
  and above the tab bar or a bottom toolbar.
- **Text size:** everything steps through iOS's text sizes, as iOS's does: the title and description through UIKit's
  title3 sizes (17 to 55pt), the symbol a little slower (0.85× to 2.34×) and the buttons with their labels. Measured
  at all twelve sizes, within about a point of iOS's.
- **Right to left:** the content is centred, so nothing in it moves; the bars mirror.
- **TalkBack** reads the title, the description, then each action, as VoiceOver does. The symbol isn't read, and the
  title isn't a heading, as iOS's isn't.

### Differences from iOS

- **Symbols** are Material Symbols, chosen with `md`, so the glyph differs from the `sf` one; its size, colour and
  place match.
- **Text** is Inter, not SF ([Theming](../theming.md#typeface)), within about 1% of SF's widths.
- **Line breaks:** iOS keeps a lone word off the last line of a description; Android leaves it there (see
  [Later](../later.md#no-lone-last-word)).
- **Search** words are in English on Android; iOS writes them in the user's language.
- **Increase Contrast:** iOS darkens the secondary grey. Android's high-contrast text draws all text black or white on a
  box of its own instead, whatever its colour; the symbol keeps its grey, as on iOS.

## Fallback

The view has no glass of its own, so it looks the same with the solid fallback (below Android 13, with high-contrast
text, or with `setGlassFallback('solid')`); its buttons draw their own solid look. See [Button](button.md#solid-fallback).
