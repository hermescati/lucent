package expo.modules.lucent

import android.content.Context
import android.view.MotionEvent
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import kotlin.math.abs

/**
 * Keeps a sideways drag that starts on what it holds (a button) for that, rather than the stack's swipe back. Once the
 * finger has gone a few points more across than down, it asks its parents not to take the touch: the gesture handler
 * then cancels the swipe back before it starts, as it does for a native view that grabs its touch. A drag that goes up
 * or down first is left alone, so a page still scrolls from a button. iOS 26 swipes back from anywhere, buttons
 * included; Lucent leaves the buttons out on purpose, so a held button can be dragged sideways and stretch.
 */
class SidewaysTouchView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private var startX = 0f
  private var startY = 0f
  private var decided = false

  override fun dispatchTouchEvent(event: MotionEvent): Boolean {
    val handled = super.dispatchTouchEvent(event)
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        startX = event.rawX
        startY = event.rawY
        decided = false
        // Taken here so the rest of the touch comes through: React Native's views don't take touches themselves.
        return true
      }
      MotionEvent.ACTION_MOVE -> {
        if (!decided) {
          val across = abs(event.rawX - startX)
          val down = abs(event.rawY - startY)
          val slop = CLAIM_AFTER * resources.displayMetrics.density
          if (across > slop || down > slop) {
            decided = true
            if (across > down) parent?.requestDisallowInterceptTouchEvent(true)
          }
        }
      }
    }
    return handled || event.actionMasked != MotionEvent.ACTION_CANCEL
  }

  private companion object {
    // Points the finger goes before the drag's direction counts: under the swipe back's 10, so this comes first.
    const val CLAIM_AFTER = 4f
  }
}
