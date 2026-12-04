import ExpoModulesCore
import UIKit

/// Keeps a sideways drag that starts on what it holds (a button) for that, rather than the stack's swipe back. iOS 26
/// swipes back from anywhere, buttons included; Lucent leaves its controls out on purpose, so a held button can be
/// dragged sideways and stretch. A recognizer here notices the drag going across before the swipe back starts, and the
/// navigation controller's swipes wait for it to fail; it never takes the touch from the button, and a drag that goes up
/// or down first fails it at once, so a page still scrolls from a button.
class SidewaysTouchView: ExpoView, UIGestureRecognizerDelegate {
  private lazy var sideways: SidewaysRecognizer = {
    let recognizer = SidewaysRecognizer()
    recognizer.delegate = self
    recognizer.cancelsTouchesInView = false
    recognizer.delaysTouchesBegan = false
    recognizer.delaysTouchesEnded = false
    return recognizer
  }()

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    addGestureRecognizer(sideways)
  }

  // Alongside the button's own gestures, never instead of them.
  func gestureRecognizer(
    _ gestureRecognizer: UIGestureRecognizer,
    shouldRecognizeSimultaneouslyWith other: UIGestureRecognizer
  ) -> Bool {
    true
  }

  // The swipes back wait for it: the navigation controller's content and edge pops, and any pan on its view.
  func gestureRecognizer(
    _ gestureRecognizer: UIGestureRecognizer,
    shouldBeRequiredToFailBy other: UIGestureRecognizer
  ) -> Bool {
    guard let navigation = navigationController() else { return false }
    if other === navigation.interactivePopGestureRecognizer { return true }
    if #available(iOS 26.0, *), other === navigation.interactiveContentPopGestureRecognizer { return true }
    return other.view === navigation.view && other is UIPanGestureRecognizer
  }

  private func navigationController() -> UINavigationController? {
    var responder: UIResponder? = next
    while let current = responder {
      if let controller = current as? UIViewController, let navigation = controller.navigationController {
        return navigation
      }
      responder = current.next
    }
    return nil
  }
}

/// Recognizes once a drag has gone a few points more across than down; fails if it goes down first.
private final class SidewaysRecognizer: UIGestureRecognizer {
  // Under the swipe back's own start, so this comes first.
  private let claimAfter: CGFloat = 4
  private var start: CGPoint = .zero

  override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent) {
    super.touchesBegan(touches, with: event)
    guard let touch = touches.first else { return }
    start = touch.location(in: nil)
  }

  override func touchesMoved(_ touches: Set<UITouch>, with event: UIEvent) {
    super.touchesMoved(touches, with: event)
    guard let touch = touches.first else { return }
    let at = touch.location(in: nil)
    let across = abs(at.x - start.x)
    let down = abs(at.y - start.y)
    switch state {
    case .possible:
      if across > claimAfter || down > claimAfter { state = across > down ? .began : .failed }
    case .began, .changed:
      state = .changed
    default:
      break
    }
  }

  override func touchesEnded(_ touches: Set<UITouch>, with event: UIEvent) {
    super.touchesEnded(touches, with: event)
    state = state == .began || state == .changed ? .ended : .failed
  }

  override func touchesCancelled(_ touches: Set<UITouch>, with event: UIEvent) {
    super.touchesCancelled(touches, with: event)
    state = state == .began || state == .changed ? .cancelled : .failed
  }
}
