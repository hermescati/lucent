<!-- lucent:component
name: Theming
family: theming
exports: LucentProvider, useLucentTheme, useLucentFont, setGlassFallback
-->

# Theming

`LucentProvider` sets the colour scheme, accent colour, glass opacity and typeface for the whole app. It's optional: without it, Lucent follows the system scheme and uses system blue. On Android it also hosts Lucent's [alert](components/alert.md): without it, `Alert.alert` falls back to Android's own dialog.

> Try it: in the [playground](../example), open the **Settings** tab.

## Usage

```tsx
// app/_layout.tsx
import { LucentProvider } from 'expo-lucent';
import { Stack } from 'expo-router';

export default function RootLayout() {
  return (
    <LucentProvider tintColor="#FF8433">
      <Stack />
    </LucentProvider>
  );
}
```

## Props

| Prop           | Type                                                              | Default     | Notes                                                                                                                      |
| -------------- | ----------------------------------------------------------------- | ----------- | -------------------------------------------------------------------------------------------------------------------------- |
| `colorScheme`  | `'auto' \| 'light' \| 'dark'`                                     | `'auto'`    | Which scheme Lucent's Android components draw in, `Stack`'s bar on iOS, and the status bar icons under `Stack` on Android. |
| `tintColor`    | `string`                                                          | system blue | The app's accent: the selected tab, the search caret, the slider's fill.                                                   |
| `glassOpacity` | `number`, `0`–`1`                                                 | `0.5`       | Android only. See below.                                                                                                   |
| `colors`       | `{ light?: Partial<LucentColors>; dark?: Partial<LucentColors> }` | —           | Overrides single colours per scheme.                                                                                       |
| `typeface`     | `'system' \| string \| { regular, medium?, semibold?, bold? }`    | —           | The typeface Lucent's text draws in. Unset: Inter on Android, the system font on iOS. See below.                           |

### Glass opacity

iOS lets people choose how Liquid Glass looks, from Clear to Tinted (Settings → Appearance → Liquid Glass), and native glass follows that choice. Android has no such setting, so `glassOpacity` makes the choice for the whole app: `0` is clearest, `1` most tinted. The default, `0.5`, matches iOS's default. On iOS the system setting applies and this prop is ignored.

```tsx
<LucentProvider glassOpacity={0.7}>{children}</LucentProvider>
```

### Typeface

Apple's SF Pro can only be used on Apple's platforms, so on Android Lucent draws its text in [Inter](https://rsms.me/inter/) (SIL Open Font License, bundled and loaded with expo-font as the theme loads), set as iOS sets SF:

- iOS's text styles, sizes, weights and line heights.
- SF's tracking by size: text up to 19pt is tightened as SF tightens it (−0.43pt at 17, −0.23 at 15), and from 20pt on Inter Display, Inter's cut for large type, takes over, as SF Pro Display does.
- Measured against iOS 27.2, words land within about 1% of SF's widths at text sizes (up to 2.6% for a single short word), and within −1 to +1.6% for titles; Roboto, Android's own font, ran 2–9% narrow.

Until Inter has loaded, which takes a moment at the first launch, text draws in the system font.

`typeface` changes it:

| Value                                    | iOS                                                                                            | Android                                                                                                                                                           |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| unset                                    | the system font (SF)                                                                           | Inter                                                                                                                                                             |
| `'system'`                               | the system font                                                                                | Roboto, the system's, at Apple's weights                                                                                                                          |
| a family name                            | that family, its weights by `fontWeight`                                                       | that family, its weights by `fontWeight`: a system family such as `'serif'`, or one expo-font loads with a face per weight (`fontDefinitions`, Android 10 and up) |
| `{ regular, medium?, semibold?, bold? }` | a family per weight, as expo-font loads static files; a missing weight takes the nearest given | the same                                                                                                                                                          |

```tsx
import { useFonts } from 'expo-font';

const [loaded] = useFonts({
  'Brand-Regular': require('./assets/Brand-Regular.ttf'),
  'Brand-SemiBold': require('./assets/Brand-SemiBold.ttf'),
  'Brand-Bold': require('./assets/Brand-Bold.ttf'),
});

<LucentProvider typeface={{ regular: 'Brand-Regular', semibold: 'Brand-SemiBold', bold: 'Brand-Bold' }}>
  {children}
</LucentProvider>;
```

An app's own typeface keeps its own spacing: the SF tracking is Inter's alone.

On Android every Lucent component takes the typeface, the alert included. On iOS Lucent hands it to what UIKit and SwiftUI let an app restyle:

| Takes the typeface                                                                          | Keeps the system font                                                                                                              |
| ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `Stack`'s title and large title, sized with Dynamic Type                                    | The back button's label: a custom font turns off UIKit's own choice of label for the room it has                                   |
| `Stack.Toolbar` text buttons in the navigation bar                                          | The bottom toolbar's text buttons: expo-router 58 doesn't pass a bottom button's `style` on to UIKit                               |
| `NativeTabs`' labels (an app's own `labelStyle` wins)                                       | The search bar's text: UIKit's search field takes colours only                                                                     |
| `Button`, `TextInput` and `TextEditor`, through SwiftUI's `font`, scaling with Dynamic Type | `SegmentedControl` (no font in SwiftUI's picker), `Stack.Toolbar.Menu` (UIKit's menus), `Alert` (UIKit's alert has no public font) |

### Text in the app's own views

`useLucentFont` gives app text the same font, so it sits beside Lucent's: one of SwiftUI's text styles (`largeTitle`, `title`, `title2`, `title3`, `headline`, `subheadline`, `body`, `callout`, `footnote`, `caption`, `caption2`) at its iOS size, line height and weight, or a size of your own. On Android it's Inter, tracked as SF is and in Inter Display from 20pt; on iOS the system font, which tracks itself. React Native's text scaling still applies.

```tsx
import { useLucentFont } from 'expo-lucent';

const headline = useLucentFont('headline');
const price = useLucentFont({ fontSize: 28, fontWeight: '700' });

<Text style={[headline, { color }]}>Recent campaigns</Text>;
```

It returns `fontSize`, `lineHeight` (for a text style), and `fontFamily`, `fontWeight`, `letterSpacing` and `includeFontPadding` as the typeface needs them. A weight as the second argument changes a text style's: `useLucentFont('body', '600')`.

### Colours

`colors` overrides any of the colours Lucent draws its Android components with, per scheme:

```tsx
<LucentProvider
  colors={{
    light: { switchOn: '#007AFF' },
    dark: { switchOn: '#0A84FF' },
  }}>
  {children}
</LucentProvider>
```

| Group             | Colours                                                                                                                                         |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Text              | `text`, `placeholder`, `placeholderActive`                                                                                                      |
| Tab bar           | `barTint`, `barShadow`, `legibilityShadow`                                                                                                      |
| Solid fallback    | `barFallback`, `barFallbackPill`, `barFallbackShadow`, `barFallbackRim`: the surface, selected pill, shadow and hairline drawn below Android 13 |
| Tabs              | `tabInk` (unselected), `tabAccent`, `tabAccentOver`, `tabActive`, `tabActiveOver` (mixed from `tintColor` unless set)                           |
| Lens              | `lens`, `lensActive`, `lensRim`, `lensRimEarly`, `lensTint`, `lensTintEarly`, `lensHeldTint`, `lensHeldRim`, `lensShadow`                       |
| Press             | `pressFill`, `pressLift`                                                                                                                        |
| Badge and search  | `badge`, `badgeText`, `clearButton`                                                                                                             |
| Switch            | `switchOn`, `switchOff`, `switchThumb`                                                                                                          |
| Slider            | `sliderTrack`, `sliderThumb`, `sliderShadow`, `sliderShadowFar`, `sliderTick`                                                                   |
| Stepper           | `stepperFill`, `stepperPressed`, `stepperDivider`, `stepperGlyphOff`                                                                            |
| Progress view     | `progressTrack`, `progressSecondary`                                                                                                            |
| Segmented control | `segmentedTrack`, `segmentedThumb`, `segmentedShadow`                                                                                           |
| Button            | `buttonFill`, `buttonDestructive`, `buttonDisabled`                                                                                             |

## Reading the theme

`useLucentTheme()` returns the resolved `scheme`, `color` (all of the above), `glassOpacity` and `solid`, true where glass draws solid (below Android 13, with high-contrast text, or `setGlassFallback('solid')`). Drawn solid, `color` holds the solid fallback's colours: the selected tab is `tintColor` itself and unselected tabs are grey. Use it to match your own UI to Lucent's.

```tsx
const { scheme, color } = useLucentTheme();
```

Glass presets, springs, radii and type sizes are fixed to Apple's values for now; the typeface is the one choice of type.
