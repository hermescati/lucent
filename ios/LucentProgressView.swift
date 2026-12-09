import ExpoModulesCore
import ExpoUI
import SwiftUI

/**
 SwiftUI's `ProgressView`, as `@expo/ui`'s, with what that one leaves out: `total`, a `currentValueLabel`, the style
 (`.linear` / `.circular`) and `.controlSize`. Registered through `ExpoUIView`, so it lives in a `Host` and takes
 `@expo/ui`'s modifiers.
 */
final class LucentProgressProps: UIBaseViewProps {
  // Without a value (and no timer), a spinner.
  @Field var value: Double?
  @Field var total: Double = 1
  @Field var label: String = ""
  @Field var currentValueLabel: String = ""
  // A timer's span, in milliseconds since 1970; both set, iOS runs the progress itself.
  @Field var timerLower: Double?
  @Field var timerUpper: Double?
  @Field var countsDown: Bool = true
  // "automatic", "linear" or "circular".
  @Field var progressStyle: String = "automatic"
  // "mini", "small", "regular", "large" or "extraLarge".
  @Field var size: String = "regular"
  @Field var tint: Color?
}

struct LucentProgressView: ExpoSwiftUI.View {
  @ObservedObject var props: LucentProgressProps

  init(props: LucentProgressProps) {
    self.props = props
  }

  var body: some View {
    styled
      .controlSize(controlSize)
      .tint(props.tint)
  }

  @ViewBuilder
  private var styled: some View {
    switch props.progressStyle {
    case "linear": progress.progressViewStyle(.linear)
    case "circular": progress.progressViewStyle(.circular)
    default: progress
    }
  }

  @ViewBuilder
  private var progress: some View {
    if let lower = props.timerLower, let upper = props.timerUpper, upper > lower {
      let span = Date(timeIntervalSince1970: lower / 1000)...Date(timeIntervalSince1970: upper / 1000)
      // SwiftUI keeps the span a timer first drew with: a new span (or direction) makes a new timer.
      Group {
        if props.label.isEmpty {
          ProgressView(timerInterval: span, countsDown: props.countsDown)
        } else {
          ProgressView(timerInterval: span, countsDown: props.countsDown) { Text(props.label) }
        }
      }
      .id("\(lower)-\(upper)-\(props.countsDown)")
    } else if let value = props.value {
      let total = props.total > 0 ? props.total : 1
      let clamped = Swift.min(Swift.max(value, 0), total)
      if props.currentValueLabel.isEmpty {
        if props.label.isEmpty {
          ProgressView(value: clamped, total: total)
        } else {
          ProgressView(value: clamped, total: total) { Text(props.label) }
        }
      } else {
        ProgressView(value: clamped, total: total) {
          if !props.label.isEmpty { Text(props.label) }
        } currentValueLabel: {
          Text(props.currentValueLabel)
        }
      }
    } else if props.label.isEmpty {
      ProgressView()
    } else {
      ProgressView { Text(props.label) }
    }
  }

  private var controlSize: ControlSize {
    switch props.size {
    case "mini": return .mini
    case "small": return .small
    case "large": return .large
    case "extraLarge":
      if #available(iOS 17.0, *) { return .extraLarge }
      return .large
    default: return .regular
    }
  }
}
