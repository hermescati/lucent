import ExpoModulesCore
import ExpoUI

public class LucentModule: Module {
  public func definition() -> ModuleDefinition {
    Name("Lucent")

    Function("renderVectorIcon") {
      (key: String, viewBox: [Double], layers: [VectorLayer], size: Double, scale: Double) throws -> String in
      try VectorIconRenderer.render(key: key, viewBox: viewBox, layers: layers, size: size, scale: scale)
    }

    // SwiftUI's TextEditor, in `@expo/ui`'s hosts and forms: `LucentTextEditorView`.
    ExpoUIView(LucentTextEditorView.self) {
      // On the main queue, as SwiftUI's state must change there.
      AsyncFunction("setText") { (view: LucentTextEditorView, text: String) in
        view.setText(text)
      }.runOnQueue(.main)
      AsyncFunction("focus") { (view: LucentTextEditorView) in
        view.focus()
      }.runOnQueue(.main)
      AsyncFunction("blur") { (view: LucentTextEditorView) in
        view.blur()
      }.runOnQueue(.main)
    }

    // SwiftUI's ContentUnavailableView with its search variant: `LucentContentUnavailableView`.
    ExpoUIView(LucentContentUnavailableView.self)

    // SwiftUI's Slider with iOS 26's ticks, neutral value, enabled bounds and thumb visibility: `LucentSliderView`.
    ExpoUIView(LucentSliderView.self)

    // SwiftUI's Stepper with decimals, disabled, editing callbacks and custom steps: `LucentStepperView`.
    ExpoUIView(LucentStepperView.self)
    // SwiftUI's ProgressView with total, currentValueLabel, style and size: `LucentProgressView`.
    ExpoUIView(LucentProgressView.self)

    // Holds a sideways drag that starts on a control for it, not the stack's swipe back: `SidewaysTouchView`.
    View(SidewaysTouchView.self) {}

    // Named after its class on iOS: `NavigationItemView`.
    View(NavigationItemView.self) {
      Prop("largeTitleInline") { (view: NavigationItemView, value: Bool?) in view.largeTitleInline = value ?? false }
    }
  }
}
