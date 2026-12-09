import ExpoModulesCore
import ExpoUI
import SwiftUI

/**
 SwiftUI's `Slider`, as `@expo/ui`'s, plus what iOS 26 added that it doesn't expose: `neutralValue`, `enabledBounds`
 (Lucent's `lowerLimit`/`upperLimit`), ticks and `sliderThumbVisibility`; and SF Symbols at the two ends
 (`minimumValueLabel`/`maximumValueLabel`). Before iOS 26 it's the classic slider, the limits only clamping the value.
 Registered through `ExpoUIView`, so it lives in a `Host` and takes `@expo/ui`'s modifiers.
 */
final class LucentSliderProps: UIBaseViewProps {
  @Field var value: Double = 0
  @Field var min: Double = 0
  @Field var max: Double = 1
  @Field var step: Double?
  @Field var lowerLimit: Double?
  @Field var upperLimit: Double?
  @Field var neutralValue: Double?
  // Ticks: either a count spread evenly from min to max, or each tick's value (with its label, "" for none).
  @Field var tickCount: Int = 0
  @Field var tickValues: [Double] = []
  @Field var tickLabels: [String] = []
  @Field var thumbHidden: Bool = false
  @Field var minimumSymbol: String = ""
  @Field var maximumSymbol: String = ""
  @Field var label: String = ""
  @Field var tint: Color?
  @Field var disabled: Bool = false
  @Field var mostRecentEventCount: Int?
  var onValueChanged = EventDispatcher()
  var onEditingChanged = EventDispatcher()
}

struct LucentSliderView: ExpoSwiftUI.View {
  @ObservedObject var props: LucentSliderProps
  @State private var value: Double = 0
  @State private var eventCount = 0

  init(props: LucentSliderProps) {
    self.props = props
  }

  var body: some View {
    // SwiftUI keeps a slider's step, ticks and thumb visibility from when it first drew them (a thumb hidden and shown
    // again stays hidden): a change to any makes a new slider (the value lives here, so it carries over).
    thumbVisibility(slider).id(identity)
      .tint(props.tint)
      .disabled(props.disabled)
      .onAppear { value = clamp(props.value) }
      .onChange(of: props.value) { newValue in
        // A value JS sent before our newest change is an echo of a drag that has moved on (as @expo/ui's slider).
        if let seen = props.mostRecentEventCount, seen < eventCount { return }
        value = clamp(newValue)
      }
      .onChange(of: value) { newValue in
        if props.value != newValue {
          eventCount += 1
          props.onValueChanged(["value": newValue, "eventCount": eventCount])
        }
      }
  }

  private var identity: String {
    "\(props.step ?? 0)|\(props.tickCount)|\(props.tickValues)|\(props.tickLabels)|\(props.thumbHidden)"
  }

  private var bounds: ClosedRange<Double> {
    let lo = props.min
    return lo...Swift.max(lo, props.max)
  }

  private var enabledBounds: ClosedRange<Double>? {
    guard props.lowerLimit != nil || props.upperLimit != nil else { return nil }
    let lo = Swift.max(bounds.lowerBound, props.lowerLimit ?? bounds.lowerBound)
    let hi = Swift.min(bounds.upperBound, props.upperLimit ?? bounds.upperBound)
    return lo...Swift.max(lo, hi)
  }

  private func clamp(_ raw: Double) -> Double {
    let range = enabledBounds ?? bounds
    return Swift.min(range.upperBound, Swift.max(range.lowerBound, raw))
  }

  private var binding: Binding<Double> {
    Binding(get: { value }, set: { value = clamp($0) })
  }

  private func editing(_ isEditing: Bool) {
    props.onEditingChanged(["isEditing": isEditing, "value": value])
  }

  private struct Tick {
    let value: Double
    let label: String
  }

  private var ticks: [Tick] {
    if !props.tickValues.isEmpty {
      return props.tickValues.enumerated().map { index, value in
        Tick(value: value, label: index < props.tickLabels.count ? props.tickLabels[index] : "")
      }
    }
    guard props.tickCount >= 2 else { return props.tickCount == 1 ? [Tick(value: bounds.lowerBound, label: "")] : [] }
    let span = bounds.upperBound - bounds.lowerBound
    return (0..<props.tickCount).map { index in
      Tick(value: bounds.lowerBound + span * Double(index) / Double(props.tickCount - 1), label: "")
    }
  }

  @ViewBuilder
  private func symbol(_ name: String) -> some View {
    if !name.isEmpty {
      Image(systemName: name)
    }
  }

  @ViewBuilder
  private var label: some View {
    Text(props.label)
  }

  @ViewBuilder
  private func thumbVisibility(_ content: some View) -> some View {
    if #available(iOS 26.0, *) {
      content.sliderThumbVisibility(props.thumbHidden ? .hidden : .automatic)
    } else {
      content
    }
  }

  @ViewBuilder
  private var slider: some View {
    if #available(iOS 26.0, *) {
      modern
    } else {
      classic
    }
  }

  @available(iOS 26.0, *)
  private func sliderTick(_ tick: Tick) -> SliderTick<Double> {
    tick.label.isEmpty ? SliderTick(tick.value) : SliderTick(tick.label, tick.value)
  }

  @available(iOS 26.0, *)
  @ViewBuilder
  private var modern: some View {
    let ticks = ticks
    if let step = props.step, step > 0 {
      // A stepped slider asks for a tick at each step: those matching a tick get one.
      let near = (bounds.upperBound - bounds.lowerBound) * 1e-6
      Slider(
        value: binding,
        in: bounds,
        step: step,
        neutralValue: props.neutralValue,
        enabledBounds: enabledBounds,
        label: { label },
        minimumValueLabel: { symbol(props.minimumSymbol) },
        maximumValueLabel: { symbol(props.maximumSymbol) },
        tick: { at in ticks.first { abs($0.value - at) <= near }.map(sliderTick) },
        onEditingChanged: editing
      )
    } else if ticks.isEmpty {
      Slider(
        value: binding,
        in: bounds,
        neutralValue: props.neutralValue,
        enabledBounds: enabledBounds,
        label: { label },
        minimumValueLabel: { symbol(props.minimumSymbol) },
        maximumValueLabel: { symbol(props.maximumSymbol) },
        onEditingChanged: editing
      )
    } else {
      Slider(
        value: binding,
        in: bounds,
        neutralValue: props.neutralValue,
        enabledBounds: enabledBounds,
        label: { label },
        minimumValueLabel: { symbol(props.minimumSymbol) },
        maximumValueLabel: { symbol(props.maximumSymbol) },
        ticks: {
          SliderTickContentForEach(ticks.map(\.value), id: \.self) { at in
            sliderTick(ticks.first { $0.value == at } ?? Tick(value: at, label: ""))
          }
        },
        onEditingChanged: editing
      )
    }
  }

  @ViewBuilder
  private var classic: some View {
    if let step = props.step, step > 0 {
      Slider(
        value: binding,
        in: bounds,
        step: step,
        onEditingChanged: editing,
        minimumValueLabel: symbol(props.minimumSymbol),
        maximumValueLabel: symbol(props.maximumSymbol),
        label: { label }
      )
    } else {
      Slider(
        value: binding,
        in: bounds,
        onEditingChanged: editing,
        minimumValueLabel: symbol(props.minimumSymbol),
        maximumValueLabel: symbol(props.maximumSymbol),
        label: { label }
      )
    }
  }
}
