# Lucent docs

Lucent copies Expo's own APIs, so each page lists the Expo API it copies, what Lucent adds and how Android behaves. Expo's docs apply too.

Glass, theming, the alert, lists, text fields and the controls come from `expo-lucent`. The tab bar, navigation bar, sheets and search bar come from `expo-lucent/navigation`, which is the only entry point that needs expo-router.

To see each component working and change its props on a device, run the [playground](../example).

## Components

<!-- lucent:components:start -->

| Component                                                     | Exports                                                                                               | Copies                          |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------- |
| [Tab bar](components/tabs.md)                                 | `NativeTabs`, `TabScrollView`, `TabScrollMarker`, `useTabBarScroll`, `useTabBarInset`                 | expo-router's `NativeTabs`      |
| [Navigation bar](components/stack.md)                         | `Stack`, `useHeaderScroll`, `useHeaderInset`, `useToolbarInset`                                       | expo-router's `Stack`           |
| [Sheet](components/sheet.md)                                  | `Stack` screens with `presentation: 'formSheet'`                                                      | expo-router's `formSheet`       |
| [Search bar](components/search.md)                            | `SearchBar`, `useTabSearch`                                                                           | expo-router's `Stack.SearchBar` |
| [Glass](components/glass.md)                                  | `GlassView`, `GlassContainer`, `GlassBackdrop`, `isLiquidGlassAvailable`, `isGlassEffectAPIAvailable` | `expo-glass-effect`             |
| [Alert](components/alert.md)                                  | `Alert`                                                                                               | React Native's `Alert`          |
| [Lists](components/lists.md)                                  | `List`, `ListItem`, `FieldGroup`                                                                      | `@expo/ui`                      |
| [Scrolling](components/scrolling.md)                          | `ScrollView`, `FlatList`, `SectionList`                                                               | React Native                    |
| [Text fields](components/text-fields.md)                      | `TextInput`, `TextEditor`                                                                             | `@expo/ui`, SwiftUI             |
| [Content unavailable view](components/content-unavailable.md) | `ContentUnavailableView`                                                                              | SwiftUI                         |
| [Button](components/button.md)                                | `Button`, `useButtonColor`                                                                            | `@expo/ui`                      |
| [Switch](components/switch.md)                                | `Switch`                                                                                              | `@expo/ui`                      |
| [Segmented control](components/segmented-control.md)          | `SegmentedControl`                                                                                    | `@expo/ui`                      |
| [Slider](components/slider.md)                                | `Slider`                                                                                              | `@expo/ui`                      |
| [Stepper](components/stepper.md)                              | `Stepper`                                                                                             | SwiftUI                         |
| [Progress view](components/progress-view.md)                  | `ProgressView`                                                                                        | SwiftUI                         |

<!-- lucent:components:end -->

## Guides

- [Theming](theming.md): `LucentProvider`, glass opacity and colour overrides.
- [API design](design.md): the rules Lucent's API follows, and what's planned next.
