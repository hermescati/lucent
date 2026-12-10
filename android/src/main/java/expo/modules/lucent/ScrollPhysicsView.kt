package expo.modules.lucent

import android.animation.ValueAnimator
import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.RectF
import android.os.SystemClock
import android.view.Choreographer
import android.view.MotionEvent
import android.view.VelocityTracker
import android.view.View
import android.view.ViewGroup
import android.view.accessibility.AccessibilityEvent
import androidx.core.view.AccessibilityDelegateCompat
import androidx.core.view.ViewCompat
import androidx.core.view.accessibility.AccessibilityNodeInfoCompat
import androidx.core.view.accessibility.AccessibilityNodeInfoCompat.AccessibilityActionCompat
import androidx.core.view.accessibility.AccessibilityNodeProviderCompat
import android.view.animation.PathInterpolator
import com.facebook.react.bridge.ReactContext
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.events.NativeGestureUtil
import com.facebook.react.views.scroll.ReactHorizontalScrollView
import com.facebook.react.views.scroll.ReactScrollView
import com.facebook.react.views.scroll.ReactScrollViewHelper
import com.facebook.react.views.scroll.ScrollEvent
import com.facebook.react.views.scroll.ScrollEventType
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.ln
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * iOS's scroll physics on React Native's own Android scroll view, which it holds. React Native's view still lays out its
 * content, scrolls when told and sends its scroll events; this view takes the drag from it and moves it as UIScrollView
 * does (measured on the iOS 27.2 simulator):
 *
 * - the content follows the finger 1:1, once it has gone 10pt (the slop isn't made up);
 * - a flick carries on, its remaining distance shrinking by `decelerationRate` (0.998) each millisecond;
 * - past an edge the content stretches as UIKit's rubber band, (1 − 1/(x·0.55/d + 1))·d for a pull of x in a view d
 *   long, drawn by moving the content rather than the scroll offset, which React Native keeps in range;
 * - a flick that reaches an edge goes back on a critically damped spring of ω 11.55 rad/s, carrying the velocity it
 *   has; a stretch let go goes back slower, as a plain exponential at ω 9.47.
 *
 * - iOS's scroll indicator, drawn over the content: a 3pt capsule 3pt in, along a track inset by the bars, as long as the
 *   track times the view over the content (at least 36pt), shrinking by the stretch past an end (to 7pt), shown while the
 *   content moves and fading out over 190ms once it has been still for 1.08s.
 * - `pagingEnabled`: a release settles on the page nearest where a flick would coast to (the normal deceleration's
 *   projection), at most one page from where the drag began, on a spring of ω 15.8 rad/s, ζ 0.87;
 * - `snapToInterval` / `snapToOffsets`: React Native's iOS rules pick the snap point from where the flick would coast to,
 *   and the normal deceleration lands on it, as UIKit decelerates to a moved target offset.
 *
 * Along either axis: it holds a ReactScrollView, or a ReactHorizontalScrollView for `horizontal`.
 */
class ScrollPhysicsView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  var decelerationRate = NORMAL_RATE
  var bounces = true
  var alwaysBounce = true
  // The app's `scrollEnabled`: React Native's own is always off, as this view does the scrolling.
  var scrollEnabled = true

  // Pull to refresh, for a list that draws its own spinner: a pull from the top follows the finger 1:1 for `refreshLead`
  // points before the rubber band takes over, and while `refreshing` the top edge is `refreshRest` points down, so the
  // content rests there, as UIRefreshControl's inset holds it. Set back, the content goes up on the list's own spring.
  // The scroll indicator: shown at all, its colour (indicatorStyle for the scheme, from JS) and its track's insets, in
  // points: the bars' plus the app's scrollIndicatorInsets.
  var showsIndicator = true
  var indicatorColor = 0x80FFFFFF.toInt()
    set(value) {
      field = value
      invalidate()
    }
  var indicatorInsetTop = 0f
  var indicatorInsetBottom = 0f
  var indicatorInsetLeft = 0f
  var indicatorInsetRight = 0f

  // Paging and snapping, in points (React Native's props).
  var pagingEnabled = false
  var snapToInterval = 0f
  var snapToOffsets: List<Float> = emptyList()
  var disableIntervalMomentum = false
  var snapToAlignment = "start"
  var snapToStart = true
  var snapToEnd = true

  // UIScrollView's contentInset, in points: room before and after the content, reached by scrolling to either end.
  var contentInsetTop = 0f
  var contentInsetBottom = 0f
  var contentInsetLeft = 0f
  var contentInsetRight = 0f

  var refreshLead = 0f
  var refreshRest = 0f
  var refreshing = false

  // In a sheet: one drag shared with the sheet, as UIKit's sheet shares its content's pan. Going up, the sheet takes the
  // finger until its largest detent (`sheetRoom` dp above where it rests, when it expands on scroll), then the content
  // takes the rest of the same drag. Going down, the sheet takes it only if the content was at its top as the drag
  // began and has no pull to refresh: a drag that starts on scrolled content scrolls it back and rubber-bands, and the
  // sheet stays (iOS 27.2).
  // The sheet's share goes out as `onSheetDrag`, to the sheet's worklet.
  var sheetCoupled = false
  var sheetRoom = 0f
  private val onSheetDrag by EventDispatcher()
  // This drag: where the finger was, how far the content's share has taken it, how far the sheet has moved (px, down
  // positive), whether the sheet may take a downward drag, and who took the last move (for the release's velocity).
  private var sheetLast = 0f
  private var contentTravel = 0f
  private var sheetMoved = 0f
  private var sheetRoomPx = 0f
  private var sheetMayDrop = false
  private var sheetTookLast = false
  private var sheetBegan = false
    set(value) {
      if (field == value) return
      field = value
      if (!dragging && scrollView != null && (position < top() || (!value && position < -startInset()))) {
        settle(top(), REFRESH_OMEGA)
      }
    }

  private val density = resources.displayMetrics.density
  private val slop = SLOP_PT * density

  private var scrollView: ViewGroup? = null
  private val content: View?
    get() = scrollView?.getChildAt(0)
  private val horizontal: Boolean
    get() = scrollView is ReactHorizontalScrollView

  // Along the scroll: the offset React Native's view is at, its length and its content's, and the stretch drawn.
  private fun offset(): Int = scrollView?.let { if (horizontal) it.scrollX else it.scrollY } ?: 0

  private fun scrollAlong(to: Int) {
    val view = scrollView ?: return
    if (horizontal) view.scrollTo(to, view.scrollY) else view.scrollTo(view.scrollX, to)
  }

  private fun contentLength(): Int = content?.let { if (horizontal) it.width else it.height } ?: 0

  private fun viewLength(): Int = scrollView?.let { if (horizontal) it.width else it.height } ?: 0

  private fun shownStretch(): Float = content?.let { -(if (horizontal) it.translationX else it.translationY) } ?: 0f

  private fun setStretch(stretch: Float) {
    val content = content ?: return
    if (horizontal) content.translationX = -stretch else content.translationY = -stretch
  }

  // Where the fingers are: their centre, as UIScrollView's pan follows, leaving out the one lifting on a pointer up, so
  // a finger put down or lifted mid-drag doesn't move the content (a trackpad's scroll on the emulator is two fingers).
  private fun centre(event: MotionEvent, horizontalAxis: Boolean): Float {
    val lifting = if (event.actionMasked == MotionEvent.ACTION_POINTER_UP) event.actionIndex else -1
    var sum = 0f
    var count = 0
    for (i in 0 until event.pointerCount) {
      if (i == lifting) continue
      sum += if (horizontalAxis) event.getX(i) else event.getY(i)
      count++
    }
    return if (count == 0) (if (horizontalAxis) event.x else event.y) else sum / count
  }

  private fun along(event: MotionEvent): Float = centre(event, horizontal)

  // The fingers' centre on the screen, along the scroll: in a sheet this view moves with the sheet under the finger, so
  // its own coordinates would count the sheet's move as the finger's. Under gesture handler's native gesture the same
  // move comes twice, in different coordinates; on the screen both agree.
  private fun screenAlong(event: MotionEvent): Float {
    val lifting = if (event.actionMasked == MotionEvent.ACTION_POINTER_UP) event.actionIndex else -1
    var sum = 0f
    var count = 0
    for (i in 0 until event.pointerCount) {
      if (i == lifting) continue
      sum += if (horizontal) event.getRawX(i) else event.getRawY(i)
      count++
    }
    return if (count == 0) (if (horizontal) event.rawX else event.rawY) else sum / count
  }

  // React Native's helpers take either of its scroll views, by type.
  private fun emit(begin: Boolean = false, end: Boolean = false, momentum: Boolean = false, v: Float = 0f) {
    val vx = if (horizontal) v else 0f
    val vy = if (horizontal) 0f else v
    when (val view = scrollView) {
      is ReactScrollView ->
        when {
          begin && !momentum -> ReactScrollViewHelper.emitScrollBeginDragEvent(view)
          end && !momentum -> ReactScrollViewHelper.emitScrollEndDragEvent(view, vx, vy)
          begin -> ReactScrollViewHelper.emitScrollMomentumBeginEvent(view, Math.round(vx * 1000f), Math.round(vy * 1000f))
          end -> ReactScrollViewHelper.emitScrollMomentumEndEvent(view)
        }
      is ReactHorizontalScrollView ->
        when {
          begin && !momentum -> ReactScrollViewHelper.emitScrollBeginDragEvent(view)
          end && !momentum -> ReactScrollViewHelper.emitScrollEndDragEvent(view, vx, vy)
          begin -> ReactScrollViewHelper.emitScrollMomentumBeginEvent(view, Math.round(vx * 1000f), Math.round(vy * 1000f))
          end -> ReactScrollViewHelper.emitScrollMomentumEndEvent(view)
        }
    }
  }

  // The drag.
  private var downX = 0f
  private var downY = 0f
  private var dragging = false
  // A horizontal scroll view's claim on a sideways drag, made before its own slop so the stack's swipe back (10pt) never
  // starts: on iOS the scroll view takes it, rubber band included.
  private var claimed = false
  // Whether the drag has told JS it began: a touch that only catches a fling isn't a drag until it moves.
  private var dragReported = false
  private var dragStart = 0f
  private var dragStartPosition = 0f
  // Where the content was as the drag began: a page or a snap point moves on at most one from there.
  private var dragFrom = 0f
  // A fling retargeted to land on a snap point: where it ends exactly.
  private var flingTarget = Float.NaN
  private var velocity: VelocityTracker? = null

  // Where the content is, in pixels along the scroll: from 0 to range in bounds, below 0 or past range when stretched.
  // Past an edge this is the stretch drawn, not the finger's pull.
  private var position = 0f

  // The motion after a release.
  private enum class Motion { NONE, FLING, SPRING }
  private var motion = Motion.NONE
  private var motionStart = 0L
  private var motionFrom = 0f
  private var motionVelocity = 0f // px per ms
  private var springEdge = 0f
  private var springOmega = SPRING_OMEGA
  private var springDamping = 1f
  // When a release's motion starts: the finger's lift, so its first frame already moves on from there (frames are timed
  // by their vsync, which comes before the code that handles the lift). Zero outside a release: from now.
  private var releaseAt = 0L

  private fun motionClock(): Long = if (releaseAt != 0L) releaseAt else System.nanoTime()

  // Whether JS was told momentum began: a fling, or a release past an edge (UIKit decelerates back from one), but not a
  // refresh's rest coming or going.
  private var momentumReported = false

  override fun onViewAdded(child: View?) {
    super.onViewAdded(child)
    // React Native's own drag and fling would fight this one's: JS turns them off (`scrollEnabled={false}`).
    if (child is ReactScrollView || child is ReactHorizontalScrollView) {
      scrollView = child as ViewGroup
      wrapAccessibility()
      scrollAnimator()?.apply {
        // An animated scrollTo (JS's, a tab tapped again) on UIKit's setContentOffset(animated:) curve, which React
        // Native's scrollTo is on iOS: measured on 27.2 as 291ms on cubic-bezier(0.35, 0.02, 0.67, 1). React Native
        // sets its own duration as it starts the animator, so it's set again on its first frame. (An update listener:
        // React Native adds its own animator listeners only while the animator has none.)
        interpolator = PathInterpolator(0.35f, 0.02f, 0.67f, 1f)
        removeUpdateListener(scrollAnimatorTiming)
        addUpdateListener(scrollAnimatorTiming)
      }
    }
  }

  // React Native's animator for its animated scrollTo.
  private fun scrollAnimator(): ValueAnimator? =
    when (val view = scrollView) {
      is ReactScrollView -> view.getFlingAnimator()
      is ReactHorizontalScrollView -> view.getFlingAnimator()
      else -> null
    }

  private val scrollAnimatorTiming =
    ValueAnimator.AnimatorUpdateListener { animation ->
      if (animation.duration != SCROLL_TO_MS) animation.duration = SCROLL_TO_MS
    }

  // Any scroll, this view's or a programmatic one (`scrollTo`), redraws the indicator.
  private val scrollListener = android.view.ViewTreeObserver.OnScrollChangedListener { invalidate() }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    viewTreeObserver.addOnScrollChangedListener(scrollListener)
    wrapAccessibility()
  }

  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
    super.onLayout(changed, left, top, right, bottom)
    // React Native sets a new delegate when accessibility props change, which a layout follows.
    wrapAccessibility()
  }

  // The indicator: where the content was last drawn, and when it last moved.
  private val indicatorPaint = Paint(Paint.ANTI_ALIAS_FLAG)
  private val indicatorRect = RectF()
  private var indicatorSeenAt = Float.NaN
  private var indicatorMovedAt = 0L
  // The hold that the pending redraw ends, by its start.
  private var indicatorFadeAt = -1L
  private val indicatorFade = Runnable { invalidate() }

  override fun dispatchDraw(canvas: Canvas) {
    super.dispatchDraw(canvas)
    drawIndicator(canvas)
  }

  private fun drawIndicator(canvas: Canvas) {
    val view = scrollView ?: return
    val content = content ?: return
    if (!showsIndicator) return
    // Over the whole range, insets included: from -startInset to the far edge.
    val lo = -startInset()
    val bottom = bottom()
    if (bottom - lo <= 0f) return
    val drawn = offset() + shownStretch()
    val now = SystemClock.uptimeMillis()
    if (drawn != indicatorSeenAt) {
      // Moved since the last frame: shown, and held from now.
      if (!indicatorSeenAt.isNaN()) indicatorMovedAt = now
      indicatorSeenAt = drawn
    }
    val still = now - indicatorMovedAt
    if (indicatorMovedAt == 0L || still >= INDICATOR_HOLD_MS + INDICATOR_FADE_MS) return
    val fade = if (still <= INDICATOR_HOLD_MS) 1f else 1f - (still - INDICATOR_HOLD_MS).toFloat() / INDICATOR_FADE_MS
    // Held: one redraw as the hold ends, moved on by each movement rather than queued again on every frame of it.
    if (still <= INDICATOR_HOLD_MS) {
      if (indicatorFadeAt != indicatorMovedAt) {
        indicatorFadeAt = indicatorMovedAt
        removeCallbacks(indicatorFade)
        postDelayed(indicatorFade, INDICATOR_HOLD_MS - still + 1)
      }
    } else postInvalidateOnAnimation()

    // The track: between the bars, 3pt in from each end; along the bottom, above the bars, when horizontal.
    val start =
      if (horizontal) view.left + (indicatorInsetLeft + INDICATOR_INSET) * density
      else view.top + (indicatorInsetTop + INDICATOR_INSET) * density
    val end =
      if (horizontal) view.right - (indicatorInsetRight + INDICATOR_INSET) * density
      else view.bottom - (indicatorInsetBottom + INDICATOR_INSET) * density
    val track = end - start
    if (track <= 0f) return
    val whole = contentLength() + startInset() + endInset()
    val full = min(track, max(INDICATOR_MIN * density, track * viewLength() / whole))
    val stretch = if (drawn < lo) lo - drawn else if (drawn > bottom) drawn - bottom else 0f
    val length = max(INDICATOR_STRETCHED_MIN * density, full - stretch)
    val from =
      when {
        drawn < lo -> start
        drawn > bottom -> end - length
        else -> start + (track - full) * ((drawn - lo) / (bottom - lo))
      }
    val width = INDICATOR_WIDTH * density
    val edge = INDICATOR_INSET * density
    if (horizontal) {
      val top = view.bottom - (indicatorInsetBottom * density) - edge - width
      indicatorRect.set(from, top, from + length, top + width)
    } else {
      // At the right in a right-to-left layout too, as UIScrollView keeps it (iOS 27.2, the app in Arabic).
      val left = view.right - edge - width
      indicatorRect.set(left, from, left + width, from + length)
    }
    val alpha = (indicatorColor ushr 24) * fade
    indicatorPaint.color = (indicatorColor and 0x00FFFFFF) or (alpha.toInt().coerceIn(0, 255) shl 24)
    canvas.drawRoundRect(indicatorRect, width / 2f, width / 2f, indicatorPaint)
  }

  private fun range(): Float {
    if (scrollView == null || content == null) return 0f
    return max(0f, (contentLength() - viewLength()).toFloat())
  }

  // The content inset before the content and after it, along the scroll, in px.
  private fun startInset(): Float = (if (horizontal) contentInsetLeft else contentInsetTop) * density

  private fun endInset(): Float = (if (horizontal) contentInsetRight else contentInsetBottom) * density

  // The far edge: the end of the scroll range, plus the inset after the content.
  private fun bottom(): Float = max(-startInset(), range() + endInset())

  private fun extent(): Float = viewLength().toFloat()

  private fun canBounce(): Boolean = bounces && (alwaysBounce || bottom() + startInset() > 0f)

  // UIKit's rubber band: how far the content goes for a pull of `pull` past the edge.
  private fun stretch(pull: Float): Float {
    val d = extent()
    return (1f - 1f / (pull * BAND / d + 1f)) * d
  }

  // The pull that gives a stretch of `band`: where a finger landing on stretched content picks it up.
  private fun pullFor(band: Float): Float {
    val d = extent()
    val b = min(band, d * 0.999f)
    return d / BAND * (b / (d - b))
  }

  // The top edge: above the content by its inset, and by the refresh's rest while a refresh runs (UIKit adds the
  // refresh control's height to the inset).
  private fun top(): Float = -startInset() - if (refreshing) refreshRest * density else 0f

  // How far a pull from the top follows the finger 1:1 before the band: a refresh's lead, until it runs.
  private fun lead(): Float = if (refreshing) 0f else refreshLead * density

  private fun topStretch(pull: Float): Float {
    val lead = lead()
    return if (pull <= lead) pull else lead + stretch(pull - lead)
  }

  private fun topPull(band: Float): Float {
    val lead = lead()
    return if (band <= lead) band else lead + pullFor(band - lead)
  }

  // The content where the finger's travel puts it: 1:1 in bounds, through the rubber band past either edge.
  private fun positionFor(unstretched: Float): Float {
    val top = top()
    val bottom = bottom()
    return when {
      unstretched < top -> if (canBounce()) top - topStretch(top - unstretched) else top
      unstretched > bottom -> if (canBounce()) bottom + stretch(unstretched - bottom) else bottom
      else -> unstretched
    }
  }

  // The finger's travel that puts the content at `drawn`: the inverse of positionFor.
  private fun unstretchedFor(drawn: Float): Float {
    val top = top()
    val bottom = bottom()
    return when {
      drawn < top -> top - topPull(top - drawn)
      drawn > bottom -> bottom + pullFor(drawn - bottom)
      else -> drawn
    }
  }

  private var lastStretch = 0f

  private fun apply(drawn: Float) {
    if (scrollView == null) return
    position = drawn
    val bottom = range()
    val inBounds = drawn.coerceIn(0f, bottom)
    if (offset() != inBounds.toInt()) scrollAlong(Math.round(inBounds))
    val stretch = drawn - inBounds
    setStretch(stretch)
    // React Native's scroll events carry its offset, which stays in range: stretched, this view sends iOS's, below 0
    // past the top and past the end at the bottom, as UIScrollView's contentOffset is, so whatever follows the scroll
    // (the large title, pull to refresh) follows the stretch. The last one is sent at the edge.
    if (stretch != 0f || lastStretch != 0f) emitScroll(drawn)
    lastStretch = stretch
    invalidate()
  }

  private fun emitScroll(along: Float) {
    val view = scrollView ?: return
    val content = content ?: return
    val context = view.context as? ReactContext ?: return
    UIManagerHelper.getEventDispatcher(context)
      ?.dispatchEvent(
        ScrollEvent.obtain(
          UIManagerHelper.getSurfaceId(context),
          view.id,
          ScrollEventType.SCROLL,
          if (horizontal) along else view.scrollX.toFloat(),
          if (horizontal) view.scrollY.toFloat() else along,
          0f,
          0f,
          content.width,
          content.height,
          view.width,
          view.height,
        )
      )
  }

  override fun onInterceptTouchEvent(event: MotionEvent): Boolean {
    if (event.actionMasked == MotionEvent.ACTION_DOWN) flushCancel()
    return watch(event)
  }

  // Follows a touch until it becomes a drag: past the slop, more along the scroll than across. True once it has, or
  // when it caught a fling. Run both while a child holds the touch (from onInterceptTouchEvent) and when nothing under
  // the finger took it and this view did (from onTouchEvent), where Android no longer asks it to intercept.
  private fun watch(event: MotionEvent): Boolean {
    val view = scrollView ?: return false
    if (!scrollEnabled) return false
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        // The same touch again: gesture handler's native gesture around this view (a list's) asks it too. A touch that
        // caught a fling, a spring or a scroll holds the content until it lifts, as on iOS.
        if (dragging && event.downTime == gestureDown) return true
        // In a sheet, the sheet's own drag leaves a touch on the content to this view.
        if (sheetCoupled && event.downTime != gestureDown) onSheetDrag(mapOf("phase" to "touch"))
        gestureDown = event.downTime
        downX = centre(event, true)
        downY = centre(event, false)
        dragging = false
        claimed = false
        velocity?.recycle()
        velocity = VelocityTracker.obtain().apply { addMovement(event) }
        tracked = event.eventTime
        position = offset() + shownStretch()
        // A touch during a fling, a spring or an animated scrollTo stops it there, and the tap goes no further, as on iOS.
        val animator = scrollAnimator()
        if (animator?.isRunning == true) {
          animator.cancel()
          position = offset() + shownStretch()
          startDrag(event, report = false)
          return true
        }
        if (motion != Motion.NONE) {
          stop()
          startDrag(event, report = false)
          return true
        }
      }
      MotionEvent.ACTION_MOVE -> {
        track(event)
        val dy = centre(event, false) - downY
        val dx = centre(event, true) - downX
        val moved = if (horizontal) dx else dy
        val across = if (horizontal) dy else dx
        if (horizontal && !claimed && abs(dx) > CLAIM_PT * density && abs(dx) > abs(dy)) {
          claimed = true
          parent?.requestDisallowInterceptTouchEvent(true)
        }
        if (abs(moved) > slop && abs(moved) > abs(across)) {
          startDrag(event)
          return true
        }
      }
      // A finger put down or lifted before the drag: the centre moves, which isn't a drag.
      MotionEvent.ACTION_POINTER_DOWN, MotionEvent.ACTION_POINTER_UP -> {
        track(event)
        if (!dragging) {
          downX = centre(event, true)
          downY = centre(event, false)
        }
      }
      MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
        if (!dragging) {
          velocity?.recycle()
          velocity = null
        }
      }
    }
    return false
  }

  private fun startDrag(event: MotionEvent, report: Boolean = true) {
    val view = scrollView ?: return
    dragging = true
    dragReported = false
    dragStart = along(event)
    dragStartPosition = unstretchedFor(position)
    dragFrom = position
    if (sheetCoupled) {
      sheetLast = screenAlong(event)
      contentTravel = 0f
      sheetMoved = 0f
      sheetRoomPx = max(sheetRoom, 0f) * density
      // A list with pull to refresh keeps a pull from its top for the refresh, as iOS 27.2's sheet leaves it.
      sheetMayDrop = position <= top() + 0.5f && refreshLead <= 0f
      sheetTookLast = false
      sheetBegan = true
      onSheetDrag(mapOf("phase" to "begin"))
    }
    parent?.requestDisallowInterceptTouchEvent(true)
    NativeGestureUtil.notifyNativeGestureStarted(view, event)
    if (report) reportDrag()
  }

  private fun reportDrag() {
    val view = scrollView ?: return
    if (dragReported) return
    dragReported = true
    emit(begin = true)
  }

  override fun onTouchEvent(event: MotionEvent): Boolean {
    val view = scrollView ?: return false
    if (event.actionMasked == MotionEvent.ACTION_DOWN) flushCancel()
    // The gesture carried on after a cancel: gesture handler's, as its native gesture took the touch over.
    val held = heldCancel
    if (held != null && event.downTime == gestureDown) {
      removeCallbacks(held)
      heldCancel = null
    }
    if (!dragging) {
      // The touch came to this view itself: it becomes a drag here, or stays a touch on nothing.
      if (!watch(event)) return scrollEnabled
      if (event.actionMasked != MotionEvent.ACTION_MOVE) return true
    } else if (event.actionMasked != MotionEvent.ACTION_CANCEL) {
      // Not a cancel: the tracker forgets the gesture on one, and gesture handler's comes mid-drag.
      track(event)
    }
    when (event.actionMasked) {
      MotionEvent.ACTION_MOVE -> {
        if (along(event) != dragStart) reportDrag()
        if (sheetCoupled) shareWithSheet(screenAlong(event))
        else apply(positionFor(dragStartPosition - (along(event) - dragStart)))
      }
      // A finger put down or lifted mid-drag: the drag goes on from where the content is, about the new centre.
      MotionEvent.ACTION_POINTER_DOWN, MotionEvent.ACTION_POINTER_UP -> {
        dragStart = along(event)
        dragStartPosition = unstretchedFor(position)
        sheetLast = screenAlong(event)
        contentTravel = 0f
      }
      MotionEvent.ACTION_CANCEL -> {
        // Gesture handler cancels the touch as its native gesture around this view activates (a list's), then hands
        // this view the rest of the same gesture itself: its cancel (made up, at 0,0 with a down time of its own) is
        // held a while, and the drag goes on with its velocity if the gesture does, as React Native's ScrollView
        // carries on. Android's own cancel (a parent took the touch) ends the drag.
        val madeUp = event.downTime != gestureDown && event.x == 0f && event.y == 0f
        if (!madeUp) {
          flushCancel()
          endDrag(event, up = false)
        } else if (heldCancel == null) {
          val cancel = MotionEvent.obtain(event)
          val end = Runnable {
            heldCancel = null
            endDrag(cancel, up = false)
            cancel.recycle()
          }
          heldCancel = end
          postDelayed(end, HELD_CANCEL_MS)
        }
      }
      MotionEvent.ACTION_UP -> endDrag(event, up = true)
    }
    return true
  }

  // Each event once: under gesture handler's native gesture (a list's) the same move comes from it and from Android's
  // dispatch, and the tracker reads a repeat at the same time as no movement.
  private var tracked = -1L

  private fun track(event: MotionEvent) {
    if (event.actionMasked == MotionEvent.ACTION_MOVE && event.eventTime <= tracked) return
    tracked = event.eventTime
    velocity?.addMovement(event)
  }

  // The touch that started the drag, by its down time, which every later event of the same gesture carries.
  private var gestureDown = -1L
  private var heldCancel: Runnable? = null

  // A held cancel ends its drag before a new touch starts.
  private fun flushCancel() {
    val held = heldCancel ?: return
    removeCallbacks(held)
    held.run()
  }

  private fun endDrag(event: MotionEvent, up: Boolean) {
    val view = scrollView ?: return
    if (!dragging) return
    dragging = false
    val tracker = velocity
    tracker?.computeCurrentVelocity(1)
    // Content velocity in px per ms: the finger going up (or left) moves the content forward.
    // The last finger's: the tracker's own default is the first finger, which may have lifted.
    val id = event.getPointerId(event.actionIndex)
    val fingerV = if (horizontal) tracker?.getXVelocity(id) else tracker?.getYVelocity(id)
    val v = if (up) -(fingerV ?: 0f) else 0f
    tracker?.recycle()
    velocity = null
    NativeGestureUtil.notifyNativeGestureEnded(view, event)
    // In a sheet the release's speed goes to whichever took the last move; the other settles where it is.
    val toSheet = sheetCoupled && sheetTookLast
    if (sheetCoupled && sheetBegan) {
      sheetBegan = false
      onSheetDrag(
        mapOf("phase" to "end", "moved" to (sheetMoved != 0f), "velocity" to if (toSheet) -v * 1000f / density else 0f)
      )
    }
    val contentV = if (toSheet) 0f else v
    if (dragReported) emit(end = true, v = contentV)
    // From the lift (the same monotonic clock as the frames'), at most a frame back: a held cancel ends late.
    val now = System.nanoTime()
    releaseAt = if (up) (event.eventTime * 1_000_000L).coerceIn(now - FRAME_NS, now) else now
    release(if (dragReported) contentV else 0f)
    releaseAt = 0L
  }

  // One move of a drag shared with the sheet. `at` is the finger along the scroll; `d` the move, down positive.
  private fun shareWithSheet(at: Float) {
    var d = at - sheetLast
    sheetLast = at
    if (d == 0f) return
    var toSheet = 0f
    if (d < 0f) {
      // Up: the sheet rises first, back from any drop this drag made and up to its largest detent.
      val room = sheetMoved + sheetRoomPx
      if (room > 0f) {
        toSheet = max(d, -room)
        d -= toSheet
      }
    } else if (sheetMayDrop) {
      // Down, the drag having started at the content's top: the content scrolls back to its top first (it went up this
      // drag), then the sheet takes the rest.
      val toTop = max(unstretchedFor(position) - top(), 0f)
      val toContent = min(d, toTop)
      toSheet = d - toContent
      d = toContent
    }
    if (toSheet != 0f) {
      sheetMoved += toSheet
      sheetTookLast = true
      onSheetDrag(mapOf("phase" to "move", "dy" to toSheet / density))
    }
    if (d != 0f) {
      sheetTookLast = false
      contentTravel += d
      apply(positionFor(dragStartPosition - contentTravel))
    }
  }

  // How fast the stretched content moves for each pixel of the finger's pull past the edge: the band's slope.
  private fun bandSlope(band: Float): Float {
    val d = extent()
    val k = pullFor(band) * BAND / d + 1f
    return BAND / (k * k)
  }

  private fun release(v: Float) {
    val bottom = bottom()
    val top = top()
    val lead = lead()
    if (position < top || position > bottom) reportMomentum(v)
    when {
      // Past an edge the content moves slower than the finger, by the band's slope (1:1 within a refresh's lead).
      position < top -> spring(top, v * if (top - position <= lead) 1f else bandSlope(top - position - lead), RELEASE_OMEGA)
      position > bottom -> spring(bottom, v * bandSlope(position - bottom), RELEASE_OMEGA)
      pagingEnabled && viewLength() > 0 -> page(v)
      snapToInterval > 0f || snapToOffsets.isNotEmpty() -> snap(v)
      abs(v) * 1000f / density > MIN_FLING_PT_S -> fling(v)
      else -> motion = Motion.NONE
    }
  }

  // Where a flick released at `v` would coast to, as UIKit's target content offset.
  private fun projected(v: Float, rate: Float = NORMAL_RATE): Float = position - v / ln(rate)

  private fun page(v: Float) {
    val size = viewLength().toFloat()
    val from = Math.round(dragFrom / size)
    var to = Math.round(projected(v) / size).coerceIn(from - 1, from + 1)
    val last = Math.ceil((range() / size).toDouble()).toInt()
    to = to.coerceIn(0, last)
    reportMomentum(v)
    springTo(min(to * size, range()), v, PAGE_OMEGA, PAGE_DAMPING)
  }

  // React Native's iOS snapping (RCTEnhancedScrollView's scrollViewWillEndDragging), moving UIKit's landing point:
  // where the flick would coast to, then the snap point past it in the flick's direction (the nearest with no flick).
  private fun snap(v: Float) {
    val aim = projected(v, decelerationRate)
    val target: Float
    if (snapToOffsets.isNotEmpty()) {
      val offsets = snapToOffsets.map { it * density }
      val max = bottom()
      var smaller = 0f
      var larger = max
      for (o in offsets) {
        if (o <= aim && aim - o < aim - smaller) smaller = o
        if (o >= aim && o - aim < larger - aim) larger = o
      }
      val nearest = if (aim - smaller < larger - aim) smaller else larger
      val first = offsets.first()
      val last = offsets.last()
      var to =
        when {
          // Past the last (or before the first) point, without snapToEnd (snapToStart), it coasts freely.
          !snapToEnd && aim >= last -> if (position >= last) Float.NaN else last
          !snapToStart && aim <= first -> if (position <= first) Float.NaN else first
          v > 0f -> larger
          v < 0f -> smaller
          else -> nearest
        }
      if (to.isNaN()) {
        if (abs(v) * 1000f / density > MIN_FLING_PT_S) fling(v) else motion = Motion.NONE
        return
      }
      to = to.coerceIn(top(), max)
      target = to
    } else {
      val step = snapToInterval * density
      // With disableIntervalMomentum, from where the content is: one interval on at most.
      val from = if (disableIntervalMomentum) position else aim
      val size = viewLength().toFloat()
      val align =
        when (snapToAlignment) {
          "center" -> size * 0.5f + step * 0.5f
          "end" -> size
          else -> 0f
        }
      val index = (from + align) / step
      val snapped =
        when {
          v > 0f -> Math.ceil(index.toDouble())
          v < 0f -> Math.floor(index.toDouble())
          else -> Math.rint(index.toDouble())
        }
      target = snapped.toFloat() * step - align
    }
    decayTo(target)
  }

  // The deceleration from where the content is, with the velocity that makes it come to rest exactly at `target`.
  private fun decayTo(target: Float) {
    if (abs(target - position) < 0.5f) {
      apply(target)
      motion = Motion.NONE
      return
    }
    flingTarget = target
    fling((target - position) * -ln(decelerationRate))
  }

  private fun fling(v: Float) {
    motion = Motion.FLING
    motionFrom = position
    motionVelocity = v
    motionStart = motionClock()
    reportMomentum(v)
    Choreographer.getInstance().postFrameCallback(frame)
  }

  private fun reportMomentum(v: Float) {
    if (scrollView == null || momentumReported) return
    momentumReported = true
    emit(begin = true, momentum = true, v = v)
  }

  // Back to `edge` from where the content is, moving at `v`, at `omega`: SPRING_OMEGA for a flick's bounce,
  // RELEASE_OMEGA for a stretch let go. UIKit's spring starts toward the edge at ω times the stretch on top of the
  // velocity it has (measured: a held pull released goes back as a plain exponential at ω, a flick crossing an edge
  // leaves it at its own speed), so a stretched release doesn't creep before it goes.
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
    springDamping = 1f
    motionFrom = position - edge
    motionVelocity = v - omega / 1000f * motionFrom
    motionStart = start
  }

  // To `edge` on a spring of `omega` and `damping`, from the velocity it has: a page settling.
  private fun springTo(edge: Float, v: Float, omega: Float, damping: Float) {
    Choreographer.getInstance().removeFrameCallback(frame)
    motion = Motion.SPRING
    springEdge = edge
    springOmega = omega
    springDamping = damping
    motionFrom = position - edge
    motionVelocity = v
    motionStart = motionClock()
    Choreographer.getInstance().postFrameCallback(frame)
  }

  // To `edge` from rest on a critically damped spring of `omega`: a refresh's rest coming or going, as its inset animates.
  private fun settle(edge: Float, omega: Float) {
    Choreographer.getInstance().removeFrameCallback(frame)
    motion = Motion.SPRING
    springEdge = edge
    springOmega = omega
    springDamping = 1f
    motionFrom = position - edge
    motionVelocity = 0f
    motionStart = motionClock()
    Choreographer.getInstance().postFrameCallback(frame)
  }

  private fun stop() {
    if (motion == Motion.NONE) return
    motion = Motion.NONE
    flingTarget = Float.NaN
    Choreographer.getInstance().removeFrameCallback(frame)
    if (momentumReported) emit(end = true, momentum = true)
    momentumReported = false
  }

  private val frame: Choreographer.FrameCallback =
    Choreographer.FrameCallback { frameTimeNanos ->
      val t = max(0f, (frameTimeNanos - motionStart) / 1_000_000f)
      when (motion) {
        Motion.FLING -> {
          val rate = decelerationRate
          val k = ln(rate)
          // x(t) = x0 + v0·(rate^t − 1)/ln(rate); v(t) = v0·rate^t.
          val x = motionFrom + motionVelocity * (rate.pow(t) - 1f) / k
          val v = motionVelocity * rate.pow(t)
          val bottom = bottom()
          val top = top()
          if ((x < top || x > bottom) && canBounce()) {
            // Crossed an edge: the spring takes it from the edge, from the moment it got there, with the velocity it had
            // there, and draws this frame already: x(t꜀) = edge where rate^t꜀ = 1 + k·(edge − x0)/v0.
            val edge = if (x < top) top else bottom
            val reach = 1f + k * (edge - motionFrom) / motionVelocity
            val tc = if (reach > 0f) min(t, ln(reach) / k) else t
            val crossedAt = motionStart + (tc * 1_000_000f).toLong()
            position = edge
            springFrom(edge, motionVelocity * rate.pow(tc), SPRING_OMEGA, crossedAt)
            if (springStep(frameTimeNanos)) Choreographer.getInstance().postFrameCallback(frame)
            return@FrameCallback
          }
          if (!flingTarget.isNaN()) {
            // A snap coasts all the way and lands exactly on its point.
            if (abs(flingTarget - x) >= 1f) {
              apply(x)
              Choreographer.getInstance().postFrameCallback(frame)
              return@FrameCallback
            }
            apply(flingTarget)
            flingTarget = Float.NaN
            stop()
            return@FrameCallback
          }
          apply(x.coerceIn(top, bottom))
          if (abs(v) * 1000f / density < STOP_PT_S || (x <= top || x >= bottom)) {
            flingTarget = Float.NaN
            stop()
            return@FrameCallback
          }
        }
        Motion.SPRING -> if (!springStep(frameTimeNanos)) return@FrameCallback
        Motion.NONE -> return@FrameCallback
      }
      Choreographer.getInstance().postFrameCallback(frame)
    }

  // The spring at this frame: drawn, and whether it goes on.
  private fun springStep(frameTimeNanos: Long): Boolean {
    val t = max(0f, (frameTimeNanos - motionStart) / 1_000_000f)
    val w = springOmega / 1000f
    val x0 = motionFrom
    val v0 = motionVelocity
    val z = springDamping
    val x: Float
    val v: Float
    if (z >= 1f) {
      // Critically damped: x(t) = (x0 + (v0 + ω·x0)·t)·e^(−ωt).
      val decay = exp(-w * t)
      x = (x0 + (v0 + w * x0) * t) * decay
      v = (v0 - w * (v0 + w * x0) * t) * decay
    } else {
      // Underdamped: x(t) = e^(−ζωt)·(x0·cos(ωd·t) + (v0 + ζω·x0)/ωd·sin(ωd·t)), ωd = ω·√(1 − ζ²).
      val wd = w * sqrt(1f - z * z)
      val decay = exp(-z * w * t)
      val b = (v0 + z * w * x0) / wd
      val c = cos(wd * t)
      val sn = sin(wd * t)
      x = decay * (x0 * c + b * sn)
      v = decay * ((b * wd - z * w * x0) * c - (x0 * wd + z * w * b) * sn)
    }
    if (abs(x) < 0.5f && abs(v) * 1000f / density < STOP_PT_S) {
      apply(springEdge)
      stop()
      return false
    }
    apply(springEdge + x)
    return true
  }

  // React Native's own scroll view has its scrolling off (`scrollEnabled={false}`), which also tells TalkBack it doesn't
  // scroll: TalkBack then neither scrolls it a page (VoiceOver's three-finger swipe on iOS) nor scrolls on to the rows
  // past the screen. Its accessibility stays React Native's, but it says it scrolls, and a page scroll comes here, on
  // UIKit's animated scroll (React Native's scrollTo, see scrollAnimator). TalkBack takes the nearest scroll view above
  // the row it's on, so it has to be React Native's, not this container.
  private inner class InnerAccessibility(private val base: AccessibilityDelegateCompat?) : AccessibilityDelegateCompat() {
    override fun onInitializeAccessibilityNodeInfo(host: View, info: AccessibilityNodeInfoCompat) {
      if (base != null) base.onInitializeAccessibilityNodeInfo(host, info) else super.onInitializeAccessibilityNodeInfo(host, info)
      val end = range()
      if (!scrollEnabled || end <= 0f) return
      info.isScrollable = true
      val at = offset().toFloat()
      val back = if (horizontal) AccessibilityActionCompat.ACTION_SCROLL_LEFT else AccessibilityActionCompat.ACTION_SCROLL_UP
      val on = if (horizontal) AccessibilityActionCompat.ACTION_SCROLL_RIGHT else AccessibilityActionCompat.ACTION_SCROLL_DOWN
      if (at > 0f) {
        info.addAction(AccessibilityActionCompat.ACTION_SCROLL_BACKWARD)
        info.addAction(back)
      }
      if (at < end) {
        info.addAction(AccessibilityActionCompat.ACTION_SCROLL_FORWARD)
        info.addAction(on)
      }
    }

    override fun performAccessibilityAction(host: View, action: Int, args: android.os.Bundle?): Boolean {
      if (scrollEnabled) {
        when (action) {
          AccessibilityNodeInfoCompat.ACTION_SCROLL_FORWARD,
          android.R.id.accessibilityActionScrollDown,
          android.R.id.accessibilityActionScrollRight -> return scrollPage(true)
          AccessibilityNodeInfoCompat.ACTION_SCROLL_BACKWARD,
          android.R.id.accessibilityActionScrollUp,
          android.R.id.accessibilityActionScrollLeft -> return scrollPage(false)
        }
      }
      return base?.performAccessibilityAction(host, action, args) ?: super.performAccessibilityAction(host, action, args)
    }

    override fun onInitializeAccessibilityEvent(host: View, event: AccessibilityEvent) {
      if (base != null) base.onInitializeAccessibilityEvent(host, event) else super.onInitializeAccessibilityEvent(host, event)
      if (scrollEnabled && range() > 0f) event.isScrollable = true
    }

    override fun onPopulateAccessibilityEvent(host: View, event: AccessibilityEvent) =
      base?.onPopulateAccessibilityEvent(host, event) ?: super.onPopulateAccessibilityEvent(host, event)

    override fun dispatchPopulateAccessibilityEvent(host: View, event: AccessibilityEvent): Boolean =
      base?.dispatchPopulateAccessibilityEvent(host, event) ?: super.dispatchPopulateAccessibilityEvent(host, event)

    override fun sendAccessibilityEvent(host: View, eventType: Int) =
      base?.sendAccessibilityEvent(host, eventType) ?: super.sendAccessibilityEvent(host, eventType)

    override fun sendAccessibilityEventUnchecked(host: View, event: AccessibilityEvent) =
      base?.sendAccessibilityEventUnchecked(host, event) ?: super.sendAccessibilityEventUnchecked(host, event)

    override fun onRequestSendAccessibilityEvent(host: ViewGroup, child: View, event: AccessibilityEvent): Boolean =
      base?.onRequestSendAccessibilityEvent(host, child, event) ?: super.onRequestSendAccessibilityEvent(host, child, event)

    override fun getAccessibilityNodeProvider(host: View): AccessibilityNodeProviderCompat? =
      base?.getAccessibilityNodeProvider(host) ?: super.getAccessibilityNodeProvider(host)
  }

  // Wraps whatever delegate React Native gave its scroll view (it can set a new one as accessibility props change).
  private fun wrapAccessibility() {
    val view = scrollView ?: return
    val current = ViewCompat.getAccessibilityDelegate(view)
    if (current is InnerAccessibility) return
    ViewCompat.setAccessibilityDelegate(view, InnerAccessibility(current))
  }

  // A page: what shows between the bars.
  private fun scrollPage(forward: Boolean): Boolean {
    val bars = if (horizontal) 0f else (indicatorInsetTop + indicatorInsetBottom) * density
    val page = max(1f, viewLength() - bars)
    val from = offset().toFloat()
    val to = (from + if (forward) page else -page).coerceIn(0f, range())
    if (abs(to - from) < 1f) return false
    stop()
    position = from
    when (val view = scrollView) {
      is ReactScrollView -> view.reactSmoothScrollTo(view.scrollX, Math.round(to))
      is ReactHorizontalScrollView -> view.reactSmoothScrollTo(Math.round(to), view.scrollY)
    }
    return true
  }

  // A mouse wheel or a trackpad's two-finger scroll: the content moves by it, as React Native's scroll view would.
  override fun onGenericMotionEvent(event: MotionEvent): Boolean {
    if (
      scrollEnabled && scrollView != null && event.actionMasked == MotionEvent.ACTION_SCROLL &&
        event.isFromSource(android.view.InputDevice.SOURCE_CLASS_POINTER)
    ) {
      val config = android.view.ViewConfiguration.get(context)
      val delta =
        if (horizontal) {
          val h = event.getAxisValue(MotionEvent.AXIS_HSCROLL)
          (if (h != 0f) h else -event.getAxisValue(MotionEvent.AXIS_VSCROLL)) * config.scaledHorizontalScrollFactor
        } else {
          -event.getAxisValue(MotionEvent.AXIS_VSCROLL) * config.scaledVerticalScrollFactor
        }
      if (delta != 0f) {
        stop()
        scrollAnimator()?.cancel()
        val to = (offset() + delta).coerceIn(0f, range())
        apply(to)
        return true
      }
    }
    return super.onGenericMotionEvent(event)
  }

  override fun onDetachedFromWindow() {
    super.onDetachedFromWindow()
    viewTreeObserver.removeOnScrollChangedListener(scrollListener)
    Choreographer.getInstance().removeFrameCallback(frame)
    motion = Motion.NONE
    heldCancel?.let(::removeCallbacks)
    heldCancel = null
    removeCallbacks(indicatorFade)
    indicatorFadeAt = -1L
  }

  companion object {
    const val NORMAL_RATE = 0.998f
    const val FAST_RATE = 0.99f
    // Points the finger goes before a drag scrolls (measured: a 500pt drag moves the content 490).
    internal const val SLOP_PT = 10f
    // Points a sideways drag goes before a horizontal scroll view claims it from the swipe back (SidewaysTouchView's 4).
    private const val CLAIM_PT = 4f
    // UIKit's rubber band constant.
    internal const val BAND = 0.55f
    // The bounce: a critically damped spring, ω in rad/s (iOS 27.2: ω 11.48 ± 0.1, ζ 1.00–1.04 over five flicks
    // into the top, fit with a free crossing time; this value measures 11.48 on a release build).
    internal const val SPRING_OMEGA = 11.55f
    // A stretch let go: back as a plain exponential, slower than the bounce (iOS 27.2: ω 9.36 ± 0.1 over ten releases
    // from 71 to 226pt deep; this value measures 9.37 on a release build).
    internal const val RELEASE_OMEGA = 9.47f
    // A refresh's rest coming and going: the list's measured spring, 420ms with no bounce (ω = 2π / 0.42).
    private const val REFRESH_OMEGA = 14.96f
    // A page settling: a spring just under critical damping, ω in rad/s (iOS 27.2: ω 15.1–16.5, ζ 0.84–0.88).
    private const val PAGE_OMEGA = 15.8f
    private const val PAGE_DAMPING = 0.87f
    // An animated scrollTo's length, in ms (UIKit's setContentOffset(animated:), measured on 27.2 at 290 and 540pt).
    internal const val SCROLL_TO_MS = 291L
    // How long a drag cancelled by gesture handler waits for its gesture to carry on: the next event can come several
    // frames late on a busy main thread.
    private const val HELD_CANCEL_MS = 150L
    // A frame at 60Hz, in ns: how far back a release's motion may start.
    internal const val FRAME_NS = 16_666_667L
    // A release slower than this doesn't fling; a fling stops when it drops under STOP (points per second).
    internal const val MIN_FLING_PT_S = 50f
    internal const val STOP_PT_S = 10f
    // The scroll indicator (measured on iOS 27.2): points, and milliseconds still before it fades and fading.
    internal const val INDICATOR_WIDTH = 3f
    internal const val INDICATOR_INSET = 3f
    internal const val INDICATOR_MIN = 36f
    internal const val INDICATOR_STRETCHED_MIN = 7f
    internal const val INDICATOR_HOLD_MS = 1080L
    internal const val INDICATOR_FADE_MS = 190L
  }
}
