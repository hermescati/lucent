package expo.modules.lucent

import android.graphics.Canvas
import android.graphics.ColorFilter
import android.graphics.Paint
import android.graphics.PixelFormat
import android.graphics.RectF
import android.graphics.drawable.Drawable
import android.os.SystemClock
import android.view.Choreographer
import android.view.MotionEvent
import android.view.VelocityTracker
import android.view.View
import android.view.ViewTreeObserver
import android.widget.EditText
import com.facebook.react.uimanager.events.NativeGestureUtil
import expo.modules.lucent.ScrollPhysicsView.Companion.BAND
import expo.modules.lucent.ScrollPhysicsView.Companion.INDICATOR_FADE_MS
import expo.modules.lucent.ScrollPhysicsView.Companion.INDICATOR_HOLD_MS
import expo.modules.lucent.ScrollPhysicsView.Companion.INDICATOR_INSET
import expo.modules.lucent.ScrollPhysicsView.Companion.INDICATOR_MIN
import expo.modules.lucent.ScrollPhysicsView.Companion.INDICATOR_STRETCHED_MIN
import expo.modules.lucent.ScrollPhysicsView.Companion.INDICATOR_WIDTH
import expo.modules.lucent.ScrollPhysicsView.Companion.MIN_FLING_PT_S
import expo.modules.lucent.ScrollPhysicsView.Companion.NORMAL_RATE
import expo.modules.lucent.ScrollPhysicsView.Companion.SLOP_PT
import expo.modules.lucent.ScrollPhysicsView.Companion.SPRING_OMEGA
import expo.modules.lucent.ScrollPhysicsView.Companion.STOP_PT_S
import java.util.WeakHashMap
import kotlin.math.abs
import kotlin.math.exp
import kotlin.math.ln
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow

/**
 * A text editor's own scrolling with the scroll view's physics (ScrollPhysicsView), as UITextView scrolls on iOS 27.2:
 *
 * - past 10pt, a drag the editor can scroll is the editor's: 1:1, through the rubber band past either end, a fling on
 *   UIKit's deceleration (measured 0.998 per ms in a TextEditor) and the bounce's spring;
 * - a drag starting at an end and pulling outward is the page's: the editor lets its parents take it, and the page
 *   scrolls or stretches (iOS hands it to the scroll view around it the same way);
 * - a drag the editor took stays the editor's when it reaches an end mid-way: the editor stretches, the page stays;
 * - a touch during a fling or a bounce stops it, and the tap goes no further;
 * - iOS's scroll indicator, drawn here (Android's scroll bar can't shrink as the text stretches).
 *
 * Android's own drag (TextView's) never runs: the editor's moves come here first.
 */
class EditorScroll private constructor(private val input: EditText) :
  Drawable(), View.OnTouchListener, View.OnAttachStateChangeListener {

  private val density = input.resources.displayMetrics.density
  private val slop = SLOP_PT * density

  // Where the text is drawn, in px of scroll: past 0 or the end while stretched.
  private var position = 0f
  private var downX = 0f
  private var downY = 0f
  private var velocity: VelocityTracker? = null
  private var dragging = false
  // The page took this touch at an end, or it went sideways: the editor stays out of it.
  private var letGo = false
  // This touch stopped a fling: it's the editor's, and taps nothing.
  private var caught = false
  private var dragStart = 0f
  private var dragStartPosition = 0f

  private enum class Motion { NONE, FLING, SPRING }
  private var motion = Motion.NONE
  private var motionFrom = 0f
  private var motionVelocity = 0f // px per ms
  private var motionStart = 0L
  private var springEdge = 0f

  private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
  private val bar = RectF()
  private var seenAt = Float.NaN
  private var movedAt = 0L
  var indicatorColor = 0x59000000

  // Text set as it mounts leaves Android scrolled to its end, where the selection is, once it's laid out; iOS shows an
  // editor's text from the top. Held there until it's first touched or focused.
  private var untouched = true
  private val atTop =
    ViewTreeObserver.OnPreDrawListener {
      if (untouched && input.isFocused) untouched = false
      if (untouched && input.scrollY != 0) {
        apply(0f)
      }
      true
    }

  init {
    input.setOnTouchListener(this)
    input.overlay.add(this)
    input.addOnAttachStateChangeListener(this)
    if (input.isAttachedToWindow) onViewAttachedToWindow(input)
  }

  override fun onViewAttachedToWindow(view: View) {
    view.viewTreeObserver.addOnPreDrawListener(atTop)
  }

  override fun onViewDetachedFromWindow(view: View) {
    view.viewTreeObserver.removeOnPreDrawListener(atTop)
    stop()
  }

  // The text's scroll range: its layout past what the editor shows between its paddings.
  private fun range(): Float {
    val layout = input.layout ?: return 0f
    val shown = input.height - input.extendedPaddingTop - input.extendedPaddingBottom
    return max(0f, (layout.height - shown).toFloat())
  }

  private fun extent(): Float = max(1f, input.height.toFloat())

  // UIKit's rubber band (ScrollPhysicsView): how far the text goes for a pull of `pull` past an end, and back.
  private fun stretch(pull: Float): Float {
    val d = extent()
    return (1f - 1f / (pull * BAND / d + 1f)) * d
  }

  private fun pullFor(band: Float): Float {
    val d = extent()
    val b = min(band, d * 0.999f)
    return d / BAND * (b / (d - b))
  }

  private fun bandSlope(band: Float): Float {
    val k = pullFor(band) * BAND / extent() + 1f
    return BAND / (k * k)
  }

  private fun positionFor(unstretched: Float): Float {
    val end = range()
    return when {
      unstretched < 0f -> -stretch(-unstretched)
      unstretched > end -> end + stretch(unstretched - end)
      else -> unstretched
    }
  }

  private fun unstretchedFor(drawn: Float): Float {
    val end = range()
    return when {
      drawn < 0f -> -pullFor(-drawn)
      drawn > end -> end + pullFor(drawn - end)
      else -> drawn
    }
  }

  private fun apply(drawn: Float) {
    position = drawn
    input.scrollTo(input.scrollX, Math.round(drawn))
    invalidateSelf()
  }

  override fun onTouch(view: View, event: MotionEvent): Boolean {
    // Text that fits doesn't scroll: React Native lets the page have the touch.
    if (range() <= 0f && motion == Motion.NONE && !dragging) return false
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        untouched = false
        downX = event.rawX
        downY = event.rawY
        dragging = false
        letGo = false
        caught = false
        velocity?.recycle()
        velocity = VelocityTracker.obtain().apply { addMovement(event) }
        position = input.scrollY.toFloat()
        if (motion != Motion.NONE) {
          // A touch on moving text stops it there, and taps nothing.
          stop()
          caught = true
          input.parent?.requestDisallowInterceptTouchEvent(true)
          // JS's touch goes too, so TextInput's own press doesn't focus the field.
          NativeGestureUtil.notifyNativeGestureStarted(input, event)
          return true
        }
        return false
      }
      MotionEvent.ACTION_MOVE -> {
        velocity?.addMovement(event)
        if (letGo) return true
        if (!dragging) {
          val dy = event.rawY - downY
          val dx = event.rawX - downX
          if (abs(dy) > slop && abs(dy) > abs(dx)) {
            // The finger going up moves the text forward.
            val forward = dy < 0f
            val can = if (forward) position < range() - 0.5f else position > 0.5f
            if (!can && !caught) {
              // At an end, pulling outward: the page's.
              letGo(event)
              return true
            }
            startDrag(event)
          } else if (abs(dx) > slop && abs(dx) > abs(dy) && !caught) {
            letGo(event)
            return true
          }
          // Under the slop, Android's own drag mustn't start either.
          return true
        }
        apply(positionFor(dragStartPosition - (event.rawY - dragStart)))
        return true
      }
      MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
        val tracker = velocity
        tracker?.computeCurrentVelocity(1)
        val v = if (event.actionMasked == MotionEvent.ACTION_UP) -(tracker?.yVelocity ?: 0f) else 0f
        tracker?.recycle()
        velocity = null
        if (dragging || caught) {
          NativeGestureUtil.notifyNativeGestureEnded(input, event)
          release(if (dragging) v else 0f)
          dragging = false
          caught = false
          return true
        }
        return false
      }
    }
    return dragging || caught
  }

  // The touch left to the page (or the swipe back): what TextView had of it goes (a long press waiting would select a
  // word), and the editor's parents may take it.
  private fun letGo(event: MotionEvent) {
    letGo = true
    cancelText(event)
    input.parent?.requestDisallowInterceptTouchEvent(false)
  }

  private fun cancelText(event: MotionEvent) {
    val cancel = MotionEvent.obtain(event).apply { action = MotionEvent.ACTION_CANCEL }
    input.onTouchEvent(cancel)
    cancel.recycle()
  }

  private fun startDrag(event: MotionEvent) {
    dragging = true
    dragStart = event.rawY
    dragStartPosition = unstretchedFor(position)
    input.parent?.requestDisallowInterceptTouchEvent(true)
    // What TextView had of the touch (a long press waiting) goes, and JS's (TextInput focuses itself on a press).
    if (!caught) {
      cancelText(event)
      NativeGestureUtil.notifyNativeGestureStarted(input, event)
    }
  }

  private fun release(v: Float) {
    val end = range()
    when {
      position < 0f -> spring(0f, v * bandSlope(-position))
      position > end -> spring(end, v * bandSlope(position - end))
      abs(v) * 1000f / density > MIN_FLING_PT_S -> fling(v)
      else -> motion = Motion.NONE
    }
  }

  private fun fling(v: Float) {
    motion = Motion.FLING
    motionFrom = position
    motionVelocity = v
    motionStart = System.nanoTime()
    Choreographer.getInstance().postFrameCallback(frame)
  }

  // Critically damped back to `edge`, from the velocity it has (ScrollPhysicsView's bounce).
  private fun spring(edge: Float, v: Float) {
    Choreographer.getInstance().removeFrameCallback(frame)
    motion = Motion.SPRING
    springEdge = edge
    motionFrom = position - edge
    motionVelocity = v - SPRING_OMEGA / 1000f * motionFrom
    motionStart = System.nanoTime()
    Choreographer.getInstance().postFrameCallback(frame)
  }

  private fun stop() {
    motion = Motion.NONE
    Choreographer.getInstance().removeFrameCallback(frame)
  }

  private val frame: Choreographer.FrameCallback =
    Choreographer.FrameCallback { frameTimeNanos ->
      val t = max(0f, (frameTimeNanos - motionStart) / 1_000_000f)
      when (motion) {
        Motion.FLING -> {
          val k = ln(NORMAL_RATE)
          val x = motionFrom + motionVelocity * (NORMAL_RATE.pow(t) - 1f) / k
          val v = motionVelocity * NORMAL_RATE.pow(t)
          val end = range()
          if (x < 0f || x > end) {
            apply(x.coerceIn(0f, end))
            spring(if (x < 0f) 0f else end, v)
            return@FrameCallback
          }
          apply(x)
          if (abs(v) * 1000f / density < STOP_PT_S) {
            stop()
            return@FrameCallback
          }
        }
        Motion.SPRING -> {
          val w = SPRING_OMEGA / 1000f
          val x0 = motionFrom
          val v0 = motionVelocity
          val decay = exp(-w * t)
          val x = (x0 + (v0 + w * x0) * t) * decay
          val v = (v0 - w * (v0 + w * x0) * t) * decay
          if (abs(x) < 0.5f && abs(v) * 1000f / density < STOP_PT_S) {
            apply(springEdge)
            stop()
            return@FrameCallback
          }
          apply(springEdge + x)
        }
        Motion.NONE -> return@FrameCallback
      }
      Choreographer.getInstance().postFrameCallback(frame)
    }

  // iOS's indicator (ScrollPhysicsView's): 3pt wide, 3pt in, along the editor's height, shrinking while stretched,
  // shown while the text moves and fading 1.08s after. Drawn in the overlay, which scrolls with the text.
  override fun draw(canvas: Canvas) {
    val end = range()
    if (end <= 0f) return
    val drawn = input.scrollY.toFloat()
    val now = SystemClock.uptimeMillis()
    if (drawn != seenAt) {
      if (!seenAt.isNaN()) movedAt = now
      seenAt = drawn
    }
    val still = now - movedAt
    if (movedAt == 0L || still >= INDICATOR_HOLD_MS + INDICATOR_FADE_MS) return
    val fade = if (still <= INDICATOR_HOLD_MS) 1f else 1f - (still - INDICATOR_HOLD_MS).toFloat() / INDICATOR_FADE_MS
    if (still <= INDICATOR_HOLD_MS) input.postInvalidateDelayed(INDICATOR_HOLD_MS - still + 1) else input.postInvalidateOnAnimation()

    val inset = INDICATOR_INSET * density
    val start = inset
    val track = input.height - inset * 2
    if (track <= 0f) return
    val whole = end + input.height
    val full = min(track, max(INDICATOR_MIN * density, track * input.height / whole))
    val stretched = if (drawn < 0f) -drawn else if (drawn > end) drawn - end else 0f
    val length = max(INDICATOR_STRETCHED_MIN * density, full - stretched)
    val from =
      when {
        drawn < 0f -> start
        drawn > end -> start + track - length
        else -> start + (track - full) * (drawn / end)
      }
    val width = INDICATOR_WIDTH * density
    val rtl = input.layoutDirection == View.LAYOUT_DIRECTION_RTL
    val left = if (rtl) inset else input.width - inset - width
    // The overlay's frame scrolls with the text: placed back on the editor's own.
    bar.set(left + input.scrollX, from + input.scrollY, left + width + input.scrollX, from + length + input.scrollY)
    val alpha = (indicatorColor ushr 24) * fade
    paint.color = (indicatorColor and 0x00FFFFFF) or (alpha.toInt().coerceIn(0, 255) shl 24)
    canvas.drawRoundRect(bar, width / 2f, width / 2f, paint)
  }

  override fun setAlpha(alpha: Int) = Unit
  override fun setColorFilter(colorFilter: ColorFilter?) = Unit
  @Deprecated("Deprecated in Drawable")
  override fun getOpacity() = PixelFormat.TRANSLUCENT

  companion object {
    private val editors = WeakHashMap<EditText, EditorScroll>()

    // Whether an editor holds the touch going on: its drag, or a touch that stopped its fling.
    fun holds(input: EditText): Boolean = editors[input]?.let { it.dragging || it.caught } ?: false

    // An editor's scrolling: on for a multiline field that scrolls (a TextEditor), off for one that grows with its text.
    fun set(input: EditText, scrolls: Boolean) {
      val existing = editors[input]
      if (!scrolls) {
        if (existing != null) {
          input.setOnTouchListener(null)
          input.overlay.remove(existing)
          existing.stop()
          editors.remove(input)
        }
        return
      }
      val scroll = existing ?: EditorScroll(input).also { editors[input] = it }
      // iOS's indicator is drawn here, in place of Android's scroll bar (which TextCaret styles for other fields).
      input.isVerticalScrollBarEnabled = false
      val dark = (input.resources.configuration.uiMode and android.content.res.Configuration.UI_MODE_NIGHT_MASK) ==
        android.content.res.Configuration.UI_MODE_NIGHT_YES
      // UIScrollView's default indicator (measured): black at 35%, white at 50% in dark mode.
      scroll.indicatorColor = if (dark) 0x80FFFFFF.toInt() else 0x59000000
    }
  }
}
