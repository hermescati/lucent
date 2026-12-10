import ExpoModulesCore
import ExpoUI
import SwiftUI

/**
 SwiftUI's `Stepper`, as `@expo/ui`'s, with what that one leaves out: any number (not only whole ones), `disabled`,
 `onEditingChanged` and the `onIncrement`/`onDecrement` form (`.tint` and `.controlSize` change nothing on iOS 27.2).
 Registered through `ExpoUIView`, so it lives in a `Host` and takes `@expo/ui`'s modifiers.
 */
final class LucentStepperProps: UIBaseViewProps {
  @Field var value: Double = 0
  @Field var min: Double = 0
  @Field var max: Double = 100
  @Field var step: Double = 1
  @Field var label: String = ""
  @Field var labelHidden: Bool = true
  // The `onIncrement`/`onDecrement` form: each side calls JS, enabled when JS has a handler for it.
  @Field var custom: Bool = false
  @Field var canIncrement: Bool = true
  @Field var canDecrement: Bool = true
  @Field var disabled: Bool = false
  @Field var mostRecentEventCount: Int?
  var onValueChanged = EventDispatcher()
  var onEditingChanged = EventDispatcher()
  var onIncrement = EventDispatcher()
  var onDecrement = EventDispatcher()
}

struct LucentStepperView: ExpoSwiftUI.View {
  @ObservedObject var props: LucentStepperProps
  @State private var value: Double = 0
  @State private var eventCount = 0

  init(props: LucentStepperProps) {
    self.props = props
  }

  var body: some View {
#if !os(tvOS)
    labelled
      .disabled(props.disabled)
      .onAppear { value = clamp(props.value) }
      .onChange(of: props.value) { newValue in
        // A value JS sent before our newest change is an echo of a hold that has stepped on (as @expo/ui's slider).
        if let seen = props.mostRecentEventCount, seen < eventCount { return }
        value = clamp(newValue)
      }
      .onChange(of: value) { newValue in
        if props.value != newValue {
          eventCount += 1
          props.onValueChanged(["value": newValue, "eventCount": eventCount])
        }
      }
#else
    EmptyView()
#endif
  }

#if !os(tvOS)
  @ViewBuilder
  private var labelled: some View {
    if props.labelHidden {
      stepper.labelsHidden()
    } else {
      stepper
    }
  }

  @ViewBuilder
  private var stepper: some View {
    if props.custom {
      Stepper(
        label: { Text(props.label) },
        onIncrement: props.canIncrement ? { props.onIncrement() } : nil,
        onDecrement: props.canDecrement ? { props.onDecrement() } : nil,
        onEditingChanged: editing
      )
    } else {
      Stepper(
        value: Binding(get: { value }, set: { value = clamp($0) }),
        in: bounds,
        step: props.step,
        label: { Text(props.label) },
        onEditingChanged: editing
      )
    }
  }
#endif

  private var bounds: ClosedRange<Double> {
    props.min...Swift.max(props.min, props.max)
  }

  private func clamp(_ raw: Double) -> Double {
    Swift.min(bounds.upperBound, Swift.max(bounds.lowerBound, raw))
  }

  private func editing(_ isEditing: Bool) {
    props.onEditingChanged(["isEditing": isEditing, "value": value])
  }
}
