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
import expo.modules.lucent.ScrollPhysicsView.Companion.SCROLL_TO_MS
import expo.modules.lucent.ScrollPhysicsView.Companion.SLOP_PT
import expo.modules.lucent.ScrollPhysicsView.Companion.FRAME_NS
import expo.modules.lucent.ScrollPhysicsView.Companion.RELEASE_OMEGA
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
 * - iOS's scroll indicator, drawn here (Android's scroll bar can't shrink as the text stretches);
 * - the text's inset (UIKit's textContainerInset, 8pt above and below) is room the text scrolls through, as a scroll
 *   view's contentInset, so scrolled text runs to the box's edges as on iOS: TextView clips its text to its padding
 *   while scrolled, so the editor has none and the inset lives here. TextView's own scrolls to the cursor (typing, the
 *   cursor moved) are re-aimed to keep the inset around the cursor's line, on UIKit's animated scroll.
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

  private enum class Motion { NONE, FLING, SPRING, EASE }
  private var motion = Motion.NONE
  private var motionFrom = 0f
  private var motionVelocity = 0f // px per ms
  private var motionStart = 0L
  private var springEdge = 0f
  private var springOmega = SPRING_OMEGA
  // When a release's motion starts: the finger's lift (ScrollPhysicsView's). Zero outside a release: from now.
  private var releaseAt = 0L

  private fun motionClock(): Long = if (releaseAt != 0L) releaseAt else System.nanoTime()

  // An eased scroll to the cursor: where to.
  private var easeTo = 0f

  // The text's inset above and below, in px (React Native gives the editor no vertical padding).
  var inset = 0f
  // Whether this view is scrolling the text, as opposed to TextView.
  private var applying = false

  private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
  private val bar = RectF()
  private var seenAt = Float.NaN
  private var movedAt = 0L
  // The hold that the pending redraw ends, by its start.
  private var fadeAt = -1L
  private val fadeRedraw = Runnable { input.invalidate() }
  var indicatorColor = 0x59000000

  // Text set as it mounts leaves Android scrolled to its end, where the selection is, once it's laid out; iOS shows an
  // editor's text from the top. Held there until it's first touched or focused.
  private var untouched = true
  private val atTop =
    ViewTreeObserver.OnPreDrawListener {
      if (untouched && input.isFocused) untouched = false
      if (untouched && input.scrollY != Math.round(top())) {
        apply(top())
      }
      true
    }

  // TextView's scrolls to the cursor. An animated one (it animates when it last scrolled a while ago) asks this
  // Scroller to run it, which hands it here instead; an instant one shows as a scroll this view didn't make.
  private val cursorScroller =
    object : android.widget.Scroller(input.context) {
      override fun startScroll(startX: Int, startY: Int, dx: Int, dy: Int, duration: Int) =
        textScrolled((startY + dy).toFloat(), animated = true)
      override fun startScroll(startX: Int, startY: Int, dx: Int, dy: Int) =
        textScrolled((startY + dy).toFloat(), animated = true)
      override fun computeScrollOffset() = false
    }

  private val scrollWatch =
    ViewTreeObserver.OnScrollChangedListener {
      val y = input.scrollY.toFloat()
      if (!applying && !dragging && motion == Motion.NONE && abs(y - position) >= 1f) textScrolled(y, animated = false)
    }

  init {
    input.setScroller(cursorScroller)
    input.setOnTouchListener(this)
    input.overlay.add(this)
    input.addOnAttachStateChangeListener(this)
    if (input.isAttachedToWindow) onViewAttachedToWindow(input)
  }

  override fun onViewAttachedToWindow(view: View) {
    view.viewTreeObserver.addOnPreDrawListener(atTop)
    view.viewTreeObserver.addOnScrollChangedListener(scrollWatch)
  }

  override fun onViewDetachedFromWindow(view: View) {
    view.viewTreeObserver.removeOnPreDrawListener(atTop)
    view.viewTreeObserver.removeOnScrollChangedListener(scrollWatch)
    stop()
  }

  // The top edge: the inset above the text.
  private fun top(): Float = -inset

  // TextView's own end: its layout past what the editor shows between its paddings.
  private fun textEnd(): Float {
    val layout = input.layout ?: return 0f
    val shown = input.height - input.extendedPaddingTop - input.extendedPaddingBottom
    return (layout.height - shown).toFloat()
  }

  // The far edge: TextView's end and the inset below the text; the top edge when the text fits.
  private fun range(): Float = max(top(), textEnd() + inset)

  // Whether the text scrolls at all.
  private fun scrolls(): Boolean = range() > top() + 0.5f

  // TextView scrolled the text to `target` (to the cursor, or its ends): there with the inset kept around the cursor's
  // line, as UITextView keeps its text container inset in view.
  private fun textScrolled(target: Float, animated: Boolean) {
    var to =
      when {
        target <= 0.5f -> top()
        target >= textEnd() - 0.5f -> range()
        else -> target
      }
    val layout = input.layout
    if (input.isFocused && layout != null) {
      val line = layout.getLineForOffset(max(0, input.selectionEnd))
      val lineTop = (layout.getLineTop(line) + input.extendedPaddingTop).toFloat()
      val lineBottom = (layout.getLineBottom(line) + input.extendedPaddingTop).toFloat()
      if (lineBottom > to + input.height - inset) to = lineBottom - input.height + inset
      if (lineTop < to + inset) to = lineTop - inset
    }
    to = to.coerceIn(top(), range())
    if (!animated || abs(to - position) < 1f) {
      stop()
      apply(to)
      return
    }
    ease(to)
  }

  // To `to` on UIKit's animated scroll (setContentOffset(animated:), ScrollPhysicsView's scrollTo).
  private fun ease(to: Float) {
    Choreographer.getInstance().removeFrameCallback(frame)
    motion = Motion.EASE
    motionFrom = position
    easeTo = to
    motionStart = System.nanoTime()
    Choreographer.getInstance().postFrameCallback(frame)
  }

  private val easing = android.view.animation.PathInterpolator(0.35f, 0.02f, 0.67f, 1f)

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
    val top = top()
    return when {
      unstretched < top -> top - stretch(top - unstretched)
      unstretched > end -> end + stretch(unstretched - end)
      else -> unstretched
    }
  }

  private fun unstretchedFor(drawn: Float): Float {
    val end = range()
    val top = top()
    return when {
      drawn < top -> top - pullFor(top - drawn)
      drawn > end -> end + pullFor(drawn - end)
      else -> drawn
    }
  }

  private fun apply(drawn: Float) {
    position = drawn
    applying = true
    input.scrollTo(input.scrollX, Math.round(drawn))
    applying = false
    invalidateSelf()
  }

  // The fingers' centre on screen, leaving out one lifting, as ScrollPhysicsView follows (UIScrollView's pan): a finger
  // put down or lifted mid-drag doesn't move the text.
  private fun centre(event: MotionEvent, x: Boolean): Float {
    val lifting = if (event.actionMasked == MotionEvent.ACTION_POINTER_UP) event.actionIndex else -1
    val shift = if (x) event.rawX - event.x else event.rawY - event.y
    var sum = 0f
    var count = 0
    for (i in 0 until event.pointerCount) {
      if (i == lifting) continue
      sum += if (x) event.getX(i) else event.getY(i)
      count++
    }
    return shift + if (count == 0) (if (x) event.x else event.y) else sum / count
  }

  override fun onTouch(view: View, event: MotionEvent): Boolean {
    // Text that fits doesn't scroll: React Native lets the page have the touch.
    if (!scrolls() && motion == Motion.NONE && !dragging) return false
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        untouched = false
        downX = centre(event, true)
        downY = centre(event, false)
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
          val dy = centre(event, false) - downY
          val dx = centre(event, true) - downX
          if (abs(dy) > slop && abs(dy) > abs(dx)) {
            // The finger going up moves the text forward.
            val forward = dy < 0f
            val can = if (forward) position < range() - 0.5f else position > top() + 0.5f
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
        apply(positionFor(dragStartPosition - (centre(event, false) - dragStart)))
        return true
      }
      MotionEvent.ACTION_POINTER_DOWN, MotionEvent.ACTION_POINTER_UP -> {
        velocity?.addMovement(event)
        if (dragging) {
          dragStart = centre(event, false)
          dragStartPosition = unstretchedFor(position)
        } else {
          downX = centre(event, true)
          downY = centre(event, false)
        }
        return dragging || caught
      }
      MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
        val tracker = velocity
        tracker?.computeCurrentVelocity(1)
        val v = if (event.actionMasked == MotionEvent.ACTION_UP) -(tracker?.getYVelocity(event.getPointerId(event.actionIndex)) ?: 0f) else 0f
        tracker?.recycle()
        velocity = null
        if (dragging || caught) {
          NativeGestureUtil.notifyNativeGestureEnded(input, event)
          val now = System.nanoTime()
          releaseAt = (event.eventTime * 1_000_000L).coerceIn(now - FRAME_NS, now)
          release(if (dragging) v else 0f)
          releaseAt = 0L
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
    dragStart = centre(event, false)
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
    val top = top()
    when {
      position < top -> spring(top, v * bandSlope(top - position), RELEASE_OMEGA)
      position > end -> spring(end, v * bandSlope(position - end), RELEASE_OMEGA)
      abs(v) * 1000f / density > MIN_FLING_PT_S -> fling(v)
      else -> motion = Motion.NONE
    }
  }

  private fun fling(v: Float) {
    motion = Motion.FLING
    motionFrom = position
    motionVelocity = v
    motionStart = motionClock()
    Choreographer.getInstance().postFrameCallback(frame)
  }

  // Critically damped back to `edge`, from the velocity it has, at `omega` (ScrollPhysicsView's bounce and release).
  private fun spring(edge: Float, v: Float, omega: Float = SPRING_OMEGA) {
    Choreographer.getInstance().removeFrameCallback(frame)
    springFrom(edge, v, omega, motionClock())
    Choreographer.getInstance().postFrameCallback(frame)
  }

  // The bounce's state, from `start`, without scheduling a frame.
  private fun springFrom(edge: Float, v: Float, omega: Float, start: Long) {
    motion = Motion.SPRING
    springEdge = edge
    springOmega = omega
    motionFrom = position - edge
    motionVelocity = v - omega / 1000f * motionFrom
    motionStart = start
  }

  // The spring at this frame: drawn, and whether it goes on.
  private fun springStep(frameTimeNanos: Long): Boolean {
    val t = max(0f, (frameTimeNanos - motionStart) / 1_000_000f)
    val w = springOmega / 1000f
    val x0 = motionFrom
    val v0 = motionVelocity
    val decay = exp(-w * t)
    val x = (x0 + (v0 + w * x0) * t) * decay
    val v = (v0 - w * (v0 + w * x0) * t) * decay
    if (abs(x) < 0.5f && abs(v) * 1000f / density < STOP_PT_S) {
      apply(springEdge)
      stop()
      return false
    }
    apply(springEdge + x)
    return true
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
          val top = top()
          if (x < top || x > end) {
            // From the edge, from the moment it got there, drawing this frame already (ScrollPhysicsView's).
            val edge = if (x < top) top else end
            val reach = 1f + k * (edge - motionFrom) / motionVelocity
            val tc = if (reach > 0f) min(t, ln(reach) / k) else t
            position = edge
            springFrom(edge, motionVelocity * NORMAL_RATE.pow(tc), SPRING_OMEGA, motionStart + (tc * 1_000_000f).toLong())
            if (springStep(frameTimeNanos)) Choreographer.getInstance().postFrameCallback(frame)
            return@FrameCallback
          }
          apply(x)
          if (abs(v) * 1000f / density < STOP_PT_S) {
            stop()
            return@FrameCallback
          }
        }
        Motion.SPRING -> if (!springStep(frameTimeNanos)) return@FrameCallback
        Motion.EASE -> {
          val f = min(1f, t / SCROLL_TO_MS)
          apply(motionFrom + (easeTo - motionFrom) * easing.getInterpolation(f))
          if (f >= 1f) {
            stop()
            return@FrameCallback
          }
        }
        Motion.NONE -> return@FrameCallback
      }
      Choreographer.getInstance().postFrameCallback(frame)
    }

  // iOS's indicator (ScrollPhysicsView's): 3pt wide, 3pt in, along the editor's height, shrinking while stretched,
  // shown while the text moves and fading 1.08s after. Drawn in the overlay, which scrolls with the text.
  override fun draw(canvas: Canvas) {
    val end = range()
    val lo = top()
    if (end <= lo + 0.5f) return
    val drawn = input.scrollY.toFloat()
    val now = SystemClock.uptimeMillis()
    if (drawn != seenAt) {
      if (!seenAt.isNaN()) movedAt = now
      seenAt = drawn
    }
    val still = now - movedAt
    if (movedAt == 0L || still >= INDICATOR_HOLD_MS + INDICATOR_FADE_MS) return
    val fade = if (still <= INDICATOR_HOLD_MS) 1f else 1f - (still - INDICATOR_HOLD_MS).toFloat() / INDICATOR_FADE_MS
    // Held: one redraw as the hold ends, moved on by each movement rather than queued again on every frame of it.
    if (still <= INDICATOR_HOLD_MS) {
      if (fadeAt != movedAt) {
        fadeAt = movedAt
        input.removeCallbacks(fadeRedraw)
        input.postDelayed(fadeRedraw, INDICATOR_HOLD_MS - still + 1)
      }
    } else input.postInvalidateOnAnimation()

    val inset = INDICATOR_INSET * density
    val start = inset
    val track = input.height - inset * 2
    if (track <= 0f) return
    val whole = end - lo + input.height
    val full = min(track, max(INDICATOR_MIN * density, track * input.height / whole))
    val stretched = if (drawn < lo) lo - drawn else if (drawn > end) drawn - end else 0f
    val length = max(INDICATOR_STRETCHED_MIN * density, full - stretched)
    val from =
      when {
        drawn < lo -> start
        drawn > end -> start + track - length
        else -> start + (track - full) * ((drawn - lo) / (end - lo))
      }
    val width = INDICATOR_WIDTH * density
    // At the right in a right-to-left layout too, as UIScrollView keeps it.
    val left = input.width - inset - width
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
    fun set(input: EditText, scrolls: Boolean, inset: Float) {
      val existing = editors[input]
      if (!scrolls) {
        if (existing != null) {
          input.setOnTouchListener(null)
          input.setScroller(null)
          input.overlay.remove(existing)
          input.removeCallbacks(existing.fadeRedraw)
          existing.stop()
          editors.remove(input)
        }
        return
      }
      val scroll = existing ?: EditorScroll(input).also { editors[input] = it }
      scroll.inset = inset
      // iOS's indicator is drawn here, in place of Android's scroll bar (which TextCaret styles for other fields).
      input.isVerticalScrollBarEnabled = false
      val dark = (input.resources.configuration.uiMode and android.content.res.Configuration.UI_MODE_NIGHT_MASK) ==
        android.content.res.Configuration.UI_MODE_NIGHT_YES
      // UIScrollView's default indicator (measured): black at 35%, white at 50% in dark mode.
      scroll.indicatorColor = if (dark) 0x80FFFFFF.toInt() else 0x59000000
    }
  }
}
