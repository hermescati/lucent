import ExpoModulesCore
import ExpoUI
import SwiftUI

/**
 SwiftUI's `TextEditor`, which `@expo/ui` doesn't have: a box of text that fills its frame and scrolls inside it.
 Registered through `ExpoUIView`, so it lives in a `Host` or a form as `@expo/ui`'s own views do and takes their
 modifiers (keyboard, capitalization, tint, font, frame…).

 The text comes from JS as a starting value and through `setText`; every edit goes back as `onTextChange`, where
 Lucent keeps the app's `useNativeState` in step (`@expo/ui`'s observable state is internal to it).
 */
final class LucentTextEditorProps: UIBaseViewProps {
  @Field var initialText: String = ""
  @Field var maxLength: Int?
  @Field var autoFocus: Bool = false
  var onTextChange = EventDispatcher()
  var onFocusChange = EventDispatcher()
}

final class LucentTextEditorState: ObservableObject {
  @Published var text: String = ""
  @Published var isFocused = false
  var started = false
  // A change made from JS (the starting text, `setText`), which isn't reported back as an edit.
  var fromJS = false
}

struct LucentTextEditorView: ExpoSwiftUI.View, ExpoSwiftUI.FocusableView {
  @ObservedObject var props: LucentTextEditorProps
  @ObservedObject var state = LucentTextEditorState()
  @FocusState private var focused: Bool

  init(props: LucentTextEditorProps) {
    self.props = props
  }

  func setText(_ text: String) {
    guard text != state.text else { return }
    state.fromJS = true
    state.text = text
  }

  func focus() {
    state.isFocused = true
  }

  func blur() {
    state.isFocused = false
  }

  func forceResignFirstResponder() {
    if state.isFocused {
      UIApplication.shared.sendAction(#selector(UIResponder.resignFirstResponder), to: nil, from: nil, for: nil)
    }
    state.isFocused = false
    focused = false
  }

  var body: some View {
    TextEditor(text: $state.text)
      .focused($focused)
      .onAppear {
        if !state.started {
          state.started = true
          setText(props.initialText)
        }
        if props.autoFocus {
          focused = true
        }
      }
      .onChange(of: state.text) { newValue in
        if state.fromJS {
          state.fromJS = false
          return
        }
        if let max = props.maxLength, newValue.count > max {
          state.text = String(newValue.prefix(max))
          return
        }
        props.onTextChange(["value": newValue])
      }
      .onChange(of: state.isFocused) { newValue in
        focused = newValue
      }
      .onChange(of: focused) { newValue in
        state.isFocused = newValue
        props.onFocusChange(["value": newValue])
      }
  }
}
