package expo.modules.lucent

import android.content.Context
import android.graphics.Canvas
import android.graphics.Matrix
import android.graphics.RectF
import android.os.SystemClock
import android.view.MotionEvent
import android.view.View
import android.view.Window
import expo.modules.kotlin.AppContext
import kotlin.math.abs
import kotlin.math.exp
import kotlin.math.max

/** Touch and press: the press spring, the lean and stretch, the light that follows the finger, and pressed shapes. */
abstract class GlassPress(context: Context, appContext: AppContext) : GlassProps(context, appContext) {
  protected var press = 0f
  /** Drawn solid, a press only shades the glass (GlassPlain): no growing, leaning or stretching toward the finger. */
  protected abstract val pressesSolid: Boolean
  private var pressVelocity = 0f
  private var pressTarget = 0f
  protected var glowLevel = 0f
  private var touchX = 0f
  private var touchY = 0f
  private var downX = 0f
  private var downY = 0f
  protected var glowFollowX = 0f
  protected var glowFollowY = 0f
  private var lastFrame = 0L
  protected var pressedShape = -1
  private var pressedChild: View? = null
  protected val pressedRect = RectF()

  /**
   * A gesture taking the touch over (react-native-gesture-handler's, a sheet's drag) leaves the press on and following the
   * finger until it lifts, as iOS 27.2 keeps a sheet's bar button pressed while the button's touch drags the sheet. Off,
   * it ends there, as it always has.
   */
  var holdPress = false
  // While held past a takeover: the window's touch callback that follows the finger, and the one it stands in for.
  private var heldBy: Window.Callback? = null
  private var heldOriginal: Window.Callback? = null
  private var heldWindow: Window? = null
  private val onScreen = IntArray(2)
  // Where the touch went down on screen, and how far it has gone since once held: iOS 27.2 stretches a held sheet
  // button by the finger's travel, though the button rides along under it (measured: 0.029% narrower and taller per
  // point dragged, near the pull past an edge). Kept after the lift so the stretch settles with the press.
  private var rawDownX = 0f
  private var rawDownY = 0f
  private var heldDrag = false
  private var heldDragX = 0f
  private var heldDragY = 0f

  override fun dispatchTouchEvent(event: MotionEvent): Boolean {
    val handled = super.dispatchTouchEvent(event)
    // A press ends with its touch whatever the glass is doing by then: its shapes can change under the finger, and a
    // lift it let pass would leave the press on for good.
    val action = event.actionMasked
    if (action == MotionEvent.ACTION_UP || action == MotionEvent.ACTION_CANCEL) {
      if (pressTarget != 0f) {
        pressTarget = 0f
        invalidate()
      }
      return handled
    }
    if (!interactive && !pressesShapes) return handled
    when (action) {
      MotionEvent.ACTION_DOWN -> {
        if (pressesShapes && !pickShape(event.x / density, event.y / density)) {
          // Off every shape: whatever an earlier press left settles back.
          pressTarget = 0f
          invalidate()
          return handled
        }
        touchX = event.x / density
        touchY = event.y / density
        glowFollowX = touchX
        glowFollowY = touchY
        downX = touchX
        downY = touchY
        rawDownX = event.rawX / density
        rawDownY = event.rawY / density
        heldDrag = false
        heldDragX = 0f
        heldDragY = 0f
        pressTarget = 1f
        invalidate()
        return true
      }
      MotionEvent.ACTION_MOVE -> {
        touchX = event.x / density
        touchY = event.y / density
      }
    }
    return handled || pressTarget > 0f
  }

  // react-native-gesture-handler, taking a touch over for one of its gestures, cancels the views it started on through
  // here rather than dispatchTouchEvent, and keeps the rest of the touch, the lift too: the press ends then.
  override fun onTouchEvent(event: MotionEvent): Boolean {
    if (event.actionMasked == MotionEvent.ACTION_CANCEL) {
      if (pressTarget != 0f && !(holdPress && holdUntilLift())) {
        pressTarget = 0f
        invalidate()
      }
    }
    return super.onTouchEvent(event)
  }

  // Follows the rest of the touch from the window, where it still arrives: the finger in this view's own points (it
  // moves with what took the touch, a sheet), until the lift lets the press go. False where there's no window to watch.
  private fun holdUntilLift(): Boolean {
    if (heldBy != null) return true
    val window = appContext.currentActivity?.window ?: return false
    val original = window.callback ?: return false
    val follower = object : Window.Callback by original {
      override fun dispatchTouchEvent(event: MotionEvent): Boolean {
        val handled = original.dispatchTouchEvent(event)
        // Left in place by a callback that stood in for it after it, it only passes touches on once it's let go.
        if (heldBy !== this) return handled
        when (event.actionMasked) {
          MotionEvent.ACTION_MOVE -> follow(event.rawX, event.rawY)
          MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> letGo()
        }
        return handled
      }
    }
    window.callback = follower
    heldBy = follower
    heldOriginal = original
    heldWindow = window
    heldDrag = true
    return true
  }

  private fun follow(rawX: Float, rawY: Float) {
    getLocationOnScreen(onScreen)
    touchX = (rawX - onScreen[0]) / density
    touchY = (rawY - onScreen[1]) / density
    heldDragX = rawX / density - rawDownX
    heldDragY = rawY / density - rawDownY
    invalidate()
  }

  private fun letGo() {
    val follower = heldBy ?: return
    val window = heldWindow
    // Put back the callback it stood in for, unless something has stood in for it since: then it only passes touches on.
    if (window != null && window.callback === follower) window.callback = heldOriginal
    heldBy = null
    heldOriginal = null
    heldWindow = null
    if (pressTarget != 0f) {
      pressTarget = 0f
      invalidate()
    }
  }

  override fun onDetachedFromWindow() {
    letGo()
    super.onDetachedFromWindow()
  }

  protected fun stepPress() {
    val now = SystemClock.uptimeMillis()
    val elapsed = if (lastFrame == 0L) 0f else (now - lastFrame) / 1000f
    lastFrame = now
    if (elapsed <= 0f) return
    // The pressed shape where it is now, not where it was when pressed: a press can start it moving or melting away, as a
    // close button's does, and its glow goes with it rather than staying behind at its old size.
    val source = shapes
    if (pressedShape >= 0 && source != null && pressedShape * 4 + 3 < source.size) {
      val k = pressedShape * 4
      pressedRect.set(source[k], source[k + 1], source[k + 2], source[k + 3])
    }
    val dt = if (elapsed > IDLE_GAP) FRAME_STEP else elapsed.coerceAtMost(MAX_STEP)
    val pressing = pressTarget > 0.5f
    val spring = pressSpring
    val omega = if (spring != null) spring[if (pressing) 0 else 2] else if (pressing) PRESS_IN_OMEGA else PRESS_OUT_OMEGA
    val damping = if (spring != null) spring[if (pressing) 1 else 3] else if (pressing) PRESS_IN_DAMPING else PRESS_OUT_DAMPING
    val steps = kotlin.math.ceil(dt / SUB_STEP).toInt().coerceAtLeast(1)
    val h = dt / steps
    repeat(steps) {
      val pull = omega * omega * (pressTarget - press) - 2f * damping * omega * pressVelocity
      pressVelocity += pull * h
      press += pressVelocity * h
    }
    if (kotlin.math.abs(press - pressTarget) < 1e-3f && kotlin.math.abs(pressVelocity) < 1e-2f) {
      press = pressTarget
      pressVelocity = 0f
    }
    val glowTarget = if (!pressing) 0f else 1f - (1f - GLOW_OUTSIDE) * (touchOutside / OUTSIDE_REACH).coerceIn(0f, 1f)
    val glowTime = if (glowTarget > glowLevel) GLOW_RISE else if (pressing) GLOW_DIM else GLOW_FALL
    glowLevel += (glowTarget - glowLevel) * (1f - exp(-dt / glowTime))
    if (kotlin.math.abs(glowLevel - glowTarget) < 1e-3f) glowLevel = glowTarget
    val follow = 1f - exp(-dt / FOLLOW_TIME)
    glowFollowX += (touchX - glowFollowX) * follow
    glowFollowY += (touchY - glowFollowY) * follow
    if (pressesShapes) pressShapeChild()
    if (interactive || pressesShapes) updateEffect()
  }

  /** Nothing pressing it and nothing left of a press to settle: the glass needn't draw again for it. */
  protected val pressResting: Boolean
    get() = pressTarget == 0f && press == 0f && pressVelocity == 0f && glowLevel == 0f

  protected val pressesShapes: Boolean
    get() = pressShapes?.any { it > 0f } == true && (shapes?.size ?: 0) >= 4

  private fun pickShape(x: Float, y: Float): Boolean {
    val source = shapes ?: return false
    val flags = pressShapes ?: return false
    for (k in 0 until minOf(source.size / 4, flags.size, MAX_SHAPES)) {
      if (flags[k] <= 0f) continue
      if (x >= source[k * 4] && x <= source[k * 4 + 2] && y >= source[k * 4 + 1] && y <= source[k * 4 + 3]) {
        if (k != pressedShape) {
          pressedChild?.let { resetChild(it) }
          press = 0f
          pressVelocity = 0f
          glowLevel = 0f
        }
        pressedShape = k
        pressedRect.set(source[k * 4], source[k * 4 + 1], source[k * 4 + 2], source[k * 4 + 3])
        val child = childAt(pressedRect)
        // The same shape can be a different view by now: the one it was is let go, not left grown.
        if (child !== pressedChild) pressedChild?.let { resetChild(it) }
        pressedChild = child
        return true
      }
    }
    return false
  }

  // The view drawn on a pressed shape: the child laid out on it, matched by its corner and its width, so a layer that
  // fills the whole glass (it shares the first shape's corner) isn't taken for the first button, whose label then
  // stayed put while its glass grew. Failing that, the smallest child under the shape's middle.
  private fun childAt(rect: RectF): View? {
    var fallback: View? = null
    var fallbackArea = Float.MAX_VALUE
    for (c in 0 until childCount) {
      val child = getChildAt(c)
      val left = child.left / density
      val top = child.top / density
      val width = child.width / density
      val height = child.height / density
      if (abs(left - rect.left) < 1f && abs(top - rect.top) < 1f && abs(width - rect.width()) < 1.5f) return child
      val inside = rect.centerX() in left..(left + width) && rect.centerY() in top..(top + height)
      if (inside && width <= rect.width() + 1.5f && width * height < fallbackArea) {
        fallback = child
        fallbackArea = width * height
      }
    }
    return fallback
  }

  private fun resetChild(child: View) {
    child.scaleX = 1f
    child.scaleY = 1f
    child.translationX = 0f
    child.translationY = 0f
  }

  private fun pressShapeChild() {
    val child = pressedChild ?: return
    val (sx, sy) = shapeScale()
    val (stretchX, stretchY) = shapePullScale()
    child.scaleX = sx * stretchX
    child.scaleY = sy * stretchY
    child.translationX = (shapeLeanX * PRESS_LEAN + shapePullX * PULL_SHIFT) * density
    child.translationY = (shapeLeanY * PRESS_LEAN + shapePullY * PULL_SHIFT) * density
    if (press == 0f && pressTarget == 0f) {
      resetChild(child)
      pressedChild = null
      pressedShape = -1
    }
  }

  protected fun shapeScale(): Pair<Float, Float> {
    if (pressesSolid) return Pair(1f, 1f)
    val side = max(pressedRect.width(), pressedRect.height())
    val scale = if (side > 0f) 1f + pressGrow / side * press else 1f
    val lx = kotlin.math.abs(shapeLeanX)
    val ly = kotlin.math.abs(shapeLeanY)
    return Pair(scale * (1f + PRESS_STRETCH * lx - PRESS_STRETCH * ly), scale * (1f + PRESS_STRETCH * ly - PRESS_STRETCH * lx))
  }

  // How much a finger dragged off the pressed shape stretches it, across and down. What's on it stretches with it, as
  // iOS 27's icons and badges do; kept its size, it poked out of the narrowed glass and was cut off.
  protected fun shapePullScale(): Pair<Float, Float> {
    val px = kotlin.math.abs(shapePullX)
    val py = kotlin.math.abs(shapePullY)
    val rate = if (heldDrag) HELD_STRETCH else PULL_STRETCH
    return Pair(1f + rate * (px - py), 1f + rate * (py - px))
  }

  // How far the finger is past the pressed glass along one axis, signed, in points, eased in and out with the press.
  // How much of a drag's pull is still on: the press, but not past rest. Let go, the press's spring swings below rest and
  // back; the pull goes with it to rest and stops there, as iOS 27.2's glass does (a dragged button let go dips 30% of
  // its stretch past rest, where the pull swinging too made it 44%).
  private val pullShare: Float
    get() = press.coerceAtLeast(0f)

  private fun pullOf(follow: Float, low: Float, high: Float): Float {
    val past = if (follow < low) follow - low else if (follow > high) follow - high else 0f
    return past.coerceIn(-PULL_REACH, PULL_REACH) * pullShare
  }

  private fun heldPull(drag: Float): Float = drag.coerceIn(-PULL_REACH, PULL_REACH) * pullShare

  protected val shapePullX: Float
    get() =
      if (pressedShape < 0 || pressesSolid) 0f
      else if (heldDrag) heldPull(heldDragX)
      else pullOf(glowFollowX, pressedRect.left, pressedRect.right)

  protected val shapePullY: Float
    get() =
      if (pressedShape < 0 || pressesSolid) 0f
      else if (heldDrag) heldPull(heldDragY)
      else pullOf(glowFollowY, pressedRect.top, pressedRect.bottom)

  // With pressPull, from where the finger went down; otherwise past the glass's edge.
  private val pullX: Float
    get() =
      if (pressGrow <= 0f || pressesShapes || pressesSolid) 0f
      else if (heldDrag) heldPull(heldDragX)
      else if (pressPull != null) (glowFollowX - downX).coerceIn(-PULL_REACH, PULL_REACH) * pullShare
      else pullOf(glowFollowX, 0f, width / density)

  private val pullY: Float
    get() =
      if (pressGrow <= 0f || pressesShapes || pressesSolid) 0f
      else if (heldDrag) heldPull(heldDragY)
      else if (pressPull != null) (glowFollowY - downY).coerceIn(-PULL_REACH, PULL_REACH) * pullShare
      else pullOf(glowFollowY, 0f, height / density)

  private val shapeHalf: Float
    get() = max(pressedRect.width(), pressedRect.height()) * 0.5f

  protected val shapeLeanX: Float
    get() = if (pressedShape < 0 || pressesSolid) 0f else leanOf(glowFollowX - pressedRect.centerX(), shapeHalf)

  protected val shapeLeanY: Float
    get() = if (pressedShape < 0 || pressesSolid) 0f else leanOf(glowFollowY - pressedRect.centerY(), shapeHalf)

  protected fun shapeLight(follow: Float, center: Float): Float {
    val half = shapeHalf
    return if (half <= 0f) center else center + half * kotlin.math.tanh((follow - center) / half) * pressFollow
  }

  // Along a capsule holding several buttons, the light is on the one pressed, as iOS 27's is, not near the middle, which
  // lit the whole capsule: it follows the finger, kept a corner's radius from the ends.
  protected fun shapeLightX(follow: Float): Float {
    val rect = pressedRect
    val radius = rect.height() * 0.5f
    if (rect.width() < rect.height() * WIDE_SHAPE) return shapeLight(follow, rect.centerX())
    return follow.coerceIn(rect.left + radius, rect.right - radius)
  }

  private val currentScale: Float
    get() {
      if (pressesShapes || pressesSolid) return 1f
      val side = max(width, height) / density
      val target = if (pressGrow > 0f && side > 0f) 1f + pressGrow / side else pressScale
      return 1f + (target - 1f) * press
    }

  private val touchOutside: Float
    get() {
      val l = if (pressedShape >= 0) pressedRect.left else 0f
      val t = if (pressedShape >= 0) pressedRect.top else 0f
      val w = if (pressedShape >= 0) pressedRect.right else width / density
      val h = if (pressedShape >= 0) pressedRect.bottom else height / density
      val dx = max(max(l - touchX, touchX - w), 0f)
      val dy = max(max(t - touchY, touchY - h), 0f)
      return kotlin.math.sqrt(dx * dx + dy * dy)
    }

  protected fun lightOf(follow: Float, extent: Float): Float {
    val half = max(width, height) * 0.5f / density
    val center = extent * 0.5f / density
    return if (half <= 0f) center else center + half * kotlin.math.tanh((follow - center) / half) * pressFollow
  }

  private fun leanOf(offset: Float, half: Float): Float =
    if (half <= 0f) 0f else kotlin.math.tanh(offset / half) * press

  private fun plainLean(offset: Float): Float {
    if (pressGrow <= 0f || pressesShapes || pressesSolid || pressLean == 0f) return 0f
    return leanOf(offset, max(width, height) * 0.5f / density) * pressLean
  }

  private val leanX: Float
    get() = plainLean(glowFollowX - width * 0.5f / density)

  private val leanY: Float
    get() = plainLean(glowFollowY - height * 0.5f / density)

  // Plain pressable glass's press: [x, y] moved, [x, y] scaled about its centre.
  private val pressMove = FloatArray(4)

  private fun pressMove(): Boolean {
    val scale = currentScale
    val lx = leanX
    val ly = leanY
    val px = pullX
    val py = pullY
    if (scale == 1f && lx == 0f && ly == 0f && px == 0f && py == 0f) return false
    val pulled = pressPull
    val shift = pulled?.get(1) ?: PULL_SHIFT
    // Along the drag it grows and across it narrows as much: per point past the edge, or per its own length dragged.
    val pull =
      if (pulled != null) {
        val w = width / density
        val h = height / density
        pulled[0] * ((if (w > 0f) abs(px) / w else 0f) - (if (h > 0f) abs(py) / h else 0f))
      } else (if (heldDrag) HELD_STRETCH else PULL_STRETCH) * (abs(px) - abs(py))
    pressMove[0] = (lx * PRESS_LEAN + px * shift) * density
    pressMove[1] = (ly * PRESS_LEAN + py * shift) * density
    pressMove[2] = scale * (1f + PRESS_STRETCH * abs(lx) - PRESS_STRETCH * abs(ly)) * (1f + pull)
    pressMove[3] = scale * (1f + PRESS_STRETCH * abs(ly) - PRESS_STRETCH * abs(lx)) * (1f - pull)
    return true
  }

  protected fun applyPress(canvas: Canvas) {
    if (!pressMove()) return
    canvas.translate(pressMove[0], pressMove[1])
    canvas.scale(pressMove[2], pressMove[3], width * 0.5f, height * 0.5f)
  }

  protected fun applyPress(matrix: Matrix) {
    if (!pressMove()) return
    matrix.preTranslate(pressMove[0], pressMove[1])
    matrix.preScale(pressMove[2], pressMove[3], width * 0.5f, height * 0.5f)
  }
}
