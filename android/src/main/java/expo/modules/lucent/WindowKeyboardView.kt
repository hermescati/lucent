package expo.modules.lucent

import android.content.Context
import android.view.View
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsAnimationCompat
import androidx.core.view.WindowInsetsCompat
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView

/**
 * The keyboard in this view's own window (an alert's dialog window, which Reanimated's keyboard tracking, bound to the
 * app's window, doesn't see): `onKeyboard` gives the height it's going to, in dp, and how long it takes to get there,
 * as it starts to move, so a view can move with it. A dialog's window (React Native's Modal) isn't sent the keyboard's
 * animation, only its end as it starts: that comes with a duration of -1, the system's own keyboard timing.
 */
class WindowKeyboardView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private val onKeyboard by EventDispatcher()
  private var animating = false
  private var last = -1f
  private var root: View? = null

  private val density get() = resources.displayMetrics.density

  private fun imeHeight(): Float {
    val insets = ViewCompat.getRootWindowInsets(this) ?: return 0f
    return insets.getInsets(WindowInsetsCompat.Type.ime()).bottom / density
  }

  private fun send(height: Float, duration: Long) {
    if (height == last) return
    last = height
    onKeyboard(mapOf("height" to height, "duration" to duration))
  }

  private val callback =
    object : WindowInsetsAnimationCompat.Callback(DISPATCH_MODE_CONTINUE_ON_SUBTREE) {
      override fun onPrepare(animation: WindowInsetsAnimationCompat) {
        if (animation.typeMask and WindowInsetsCompat.Type.ime() != 0) animating = true
      }

      override fun onStart(
        animation: WindowInsetsAnimationCompat,
        bounds: WindowInsetsAnimationCompat.BoundsCompat,
      ): WindowInsetsAnimationCompat.BoundsCompat {
        // Laid out at the end state by now: the height it's going to.
        if (animation.typeMask and WindowInsetsCompat.Type.ime() != 0) send(imeHeight(), animation.durationMillis)
        return bounds
      }

      override fun onProgress(
        insets: WindowInsetsCompat,
        running: MutableList<WindowInsetsAnimationCompat>,
      ): WindowInsetsCompat = insets

      override fun onEnd(animation: WindowInsetsAnimationCompat) {
        if (animation.typeMask and WindowInsetsCompat.Type.ime() != 0) {
          animating = false
          send(imeHeight(), 0)
        }
      }
    }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    val top = rootView
    root = top
    ViewCompat.setWindowInsetsAnimationCallback(top, callback)
    ViewCompat.setOnApplyWindowInsetsListener(top) { view, insets ->
      if (!animating) send(insets.getInsets(WindowInsetsCompat.Type.ime()).bottom / density, -1)
      ViewCompat.onApplyWindowInsets(view, insets)
    }
  }

  override fun onDetachedFromWindow() {
    root?.let {
      ViewCompat.setWindowInsetsAnimationCallback(it, null)
      ViewCompat.setOnApplyWindowInsetsListener(it, null)
    }
    root = null
    super.onDetachedFromWindow()
  }
}
