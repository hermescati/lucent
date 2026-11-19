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

  // The editor's own state, kept here: the props live as long as the view, where SwiftUI rebuilds the view struct on
  // every change of them (state made in it was made anew each time, empty, and the editor lost its text after the
  // first key), and the ref's methods reach the same state. Its own object: the props don't pass on SwiftUI's change
  // notices for properties of their own.
  let editor = LucentTextEditorState()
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

  init(props: LucentTextEditorProps) {
    self.props = props
  }

  func setText(_ text: String) {
    let state = props.editor
    guard text != state.text else { return }
    state.fromJS = true
    state.text = text
  }

  func focus() {
    props.editor.isFocused = true
  }

  func blur() {
    props.editor.isFocused = false
  }

  func forceResignFirstResponder() {
    if props.editor.isFocused {
      UIApplication.shared.sendAction(#selector(UIResponder.resignFirstResponder), to: nil, from: nil, for: nil)
    }
    props.editor.isFocused = false
  }

  var body: some View {
    LucentTextEditorBody(props: props, state: props.editor)
  }
}

// The editor itself, observing its state.
private struct LucentTextEditorBody: View {
  @ObservedObject var props: LucentTextEditorProps
  @ObservedObject var state: LucentTextEditorState
  @FocusState private var focused: Bool

  var body: some View {
    TextEditor(text: $state.text)
      .focused($focused)
      .onAppear {
        if !state.started {
          state.started = true
          if props.initialText != state.text {
            state.fromJS = true
            state.text = props.initialText
          }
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
        if focused != newValue { focused = newValue }
      }
      .onChange(of: focused) { newValue in
        if state.isFocused != newValue { state.isFocused = newValue }
        props.onFocusChange(["value": newValue])
      }
  }
}
