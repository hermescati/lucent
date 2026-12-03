import ExpoModulesCore
import ExpoUI
import SwiftUI

/**
 SwiftUI's `ContentUnavailableView`, as `@expo/ui`'s, plus the search variant it doesn't expose:
 `ContentUnavailableView.search` and `.search(text:)`, whose symbol and text ("No Results", "No Results for “…”",
 "Check the spelling or try a new search.") come from the system, in the user's language. Registered through
 `ExpoUIView`, so it lives in a `Host` and takes `@expo/ui`'s modifiers. Its children are the actions (`@expo/ui`'s
 slot lookup is internal to it, and the actions are the only children this view has).
 */
final class LucentContentUnavailableProps: UIBaseViewProps {
  @Field var title: String = ""
  @Field var systemImage: String = ""
  @Field var details: String = ""
  @Field var search: Bool = false
  @Field var searchText: String?
}

struct LucentContentUnavailableView: ExpoSwiftUI.View {
  @ObservedObject var props: LucentContentUnavailableProps

  init(props: LucentContentUnavailableProps) {
    self.props = props
  }

  var body: some View {
    if #available(iOS 17.0, tvOS 17.0, *) {
      LucentContentUnavailableBody(props: props) { Children() }
    }
  }
}

// The view itself, on iOS 17 and later, where SwiftUI has it.
@available(iOS 17.0, tvOS 17.0, *)
private struct LucentContentUnavailableBody<Actions: View>: View {
  @ObservedObject var props: LucentContentUnavailableProps
  @ViewBuilder let actions: () -> Actions

  var body: some View {
    if props.search {
      if let text = props.searchText, !text.isEmpty {
        ContentUnavailableView.search(text: text)
      } else {
        ContentUnavailableView.search
      }
    } else {
      ContentUnavailableView {
        // Without a symbol, a label with no icon: the title stays bold and nothing stands in for the symbol (a plain
        // `Text` comes out regular, an empty `systemImage` leaves its room).
        if props.systemImage.isEmpty {
          Label { Text(props.title) } icon: { EmptyView() }
        } else {
          Label(props.title, systemImage: props.systemImage)
        }
      } description: {
        if !props.details.isEmpty {
          Text(props.details)
        }
      } actions: {
        if !(props.children?.isEmpty ?? true) {
          actions()
        }
      }
    }
  }
}

