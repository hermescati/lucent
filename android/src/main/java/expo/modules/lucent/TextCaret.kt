package expo.modules.lucent

import android.app.Activity
import android.graphics.Canvas
import android.graphics.ColorFilter
import android.graphics.Paint
import android.graphics.PixelFormat
import android.graphics.RectF
import android.graphics.drawable.Drawable
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.SystemClock
import android.text.Editable
import android.text.Layout
import android.text.TextWatcher
import android.view.Choreographer
import android.view.MotionEvent
import android.view.View
import android.view.Gravity
import android.view.ViewTreeObserver
import android.view.WindowManager
import android.widget.PopupWindow
import android.view.Window
import android.widget.EditText
import com.facebook.react.bridge.ReactContext
import java.lang.ref.WeakReference
import java.util.WeakHashMap

/**
 * iOS's text cursor and selection handles, drawn in an Android text field itself and placed from its own layout before
 * every frame, so they're never behind the text as ones placed from JavaScript are while typing fast.
 *
 * The cursor: 2 wide and a line tall, its left edge on the text's position, fading on UIKit's one-second cycle (iOS
 * 27.2: held 500ms, out over 150, gone 200, in over 150) and held solid from each key or move.
 *
 * A selection's handles (iOS 27.2): a 2-wide bar the line's height just outside each end, a 16 dot on it, the start's
 * centred 6.3 above its line and the end's 6 below. Dragging a dot moves that end, from wherever the finger took hold
 * of it; Android's own handles are emptied so they neither show nor catch touches (Android 10 and later).
 */
class TextCaret private constructor(val input: EditText) :
  Drawable(), ViewTreeObserver.OnPreDrawListener, View.OnAttachStateChangeListener, TextWatcher,
  Choreographer.FrameCallback {

  var color = 0
  var handleColor = 0
  var enabled = true
  // How far the field's drawn from where its line is, in px: the cursor stays on the line as iOS's.
  var shiftY = 0f
  // The text's line height in px: an empty field's line is the font's own height, shorter than the text's.
  var lineHeight = 0f
  // A multiline field that grows a line at a time with its text, as iOS's does in one frame. Its new height comes back
  // through React Native's layout a moment after Android has wrapped the text, and Android scrolls to the new line in
  // the meantime, jumping the first line out of sight; such a field never scrolls, so the new line shows as it grows.
  var grows = false

  private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
  private val density = input.resources.displayMetrics.density
  private val width = 2f * density
  private val dot = 16f * density
  private val startLift = 6.3f * density
  private val endDrop = 6f * density
  // A finger's reach around a dot: Apple's 44pt touch target.
  private val reach = 22f * density

  // Everything's placed in the overlay's frame, which scrolls with the text: the field's padding plus the layout's.
  private val caret = RectF()
  private val startBar = RectF()
  private val endBar = RectF()
  private var startDot = Pair(0f, 0f)
  private var endDot = Pair(0f, 0f)
  private var caretShown = false
  private var startShown = false
  private var endShown = false

  private var restart = SystemClock.uptimeMillis()
  private var lastStart = -1
  private var lastEnd = -1
  private var ticking = false
  private var level = 1f

  // A handle being dragged: which, and how far from its bar and line the finger took hold.
  private var dragging = NONE
  private var grabX = 0f
  private var grabY = 0f

  init {
    input.overlay.add(this)
    input.addOnAttachStateChangeListener(this)
    input.addTextChangedListener(this)
    input.setOnScrollChangeListener { _, _, y, _, _ -> if (grows && y != 0) input.scrollTo(input.scrollX, 0) }
    if (input.isAttachedToWindow) onViewAttachedToWindow(input)
  }

  override fun onViewAttachedToWindow(view: View) {
    view.viewTreeObserver.addOnPreDrawListener(this)
    watchTouches(view)
  }

  override fun onViewDetachedFromWindow(view: View) {
    view.viewTreeObserver.removeOnPreDrawListener(this)
    stop()
    grips.forEach { it.place(null) }
  }

  override fun beforeTextChanged(text: CharSequence?, start: Int, count: Int, after: Int) = Unit
  override fun onTextChanged(text: CharSequence?, start: Int, before: Int, count: Int) = Unit
  override fun afterTextChanged(text: Editable?) {
    restart = SystemClock.uptimeMillis()
  }


  // A line's top and bottom: the cursor's on iOS's line (`shift`), a selection's handles on the highlight Android draws.
  private fun lineTop(layout: Layout, line: Int, shift: Float = 0f) =
    input.extendedPaddingTop + layout.getLineTop(line) + shift
  private fun lineBottom(layout: Layout, line: Int, shift: Float = 0f) =
    if (lineHeight > 0f) lineTop(layout, line, shift) + lineHeight
    else lineTop(layout, line, shift) + layout.getLineBottom(line) - layout.getLineTop(line)
  private fun along(layout: Layout, offset: Int) = input.compoundPaddingLeft + layout.getPrimaryHorizontal(offset)

  // Whether a point of the overlay's frame is in the part of the text the field shows.
  private fun inView(x: Float, top: Float, bottom: Float): Boolean {
    val left = input.scrollX + input.compoundPaddingLeft - 1f
    val right = input.scrollX + input.width - input.compoundPaddingRight + 1f
    val upper = input.scrollY + input.extendedPaddingTop - 1f
    val lower = input.scrollY + input.height - input.extendedPaddingBottom + 1f
    return x in left..right && bottom > upper && top < lower
  }

  // Widens a selection inside one word to the whole of it; true when it changed.
  private fun wholeWord(first: Int, last: Int): Boolean {
    val text = input.text?.toString() ?: return false
    if (text.substring(first, last).any { !Character.isLetterOrDigit(it) }) return false
    val words = java.text.BreakIterator.getWordInstance(input.textLocale)
    words.setText(text)
    val from = words.preceding(first + 1).takeIf { it != java.text.BreakIterator.DONE } ?: 0
    val to = words.following(last - 1).takeIf { it != java.text.BreakIterator.DONE } ?: text.length
    if (from >= first && to <= last) return false
    input.setSelection(minOf(from, first), maxOf(to, last))
    return true
  }

  // Where the cursor and handles go, from the field as it's about to draw.
  override fun onPreDraw(): Boolean {
    val layout = input.layout
    val start = input.selectionStart
    val end = input.selectionEnd
    if (start != lastStart || end != lastEnd) {
      // A selection Android makes (a double tap, a long press, its smart selection a moment later) is a whole word, as
      // iOS's is: Android's looks only 50 characters either side of the tap, so a longer word was cut short. One the
      // handles were dragged to is left as it is.
      if (start != end && dragging == NONE && wholeWord(minOf(start, end), maxOf(start, end))) {
        return true
      }
      lastStart = start
      lastEnd = end
      restart = SystemClock.uptimeMillis()
    }
    val live = input.isFocused && layout != null && start >= 0
    val showCaret = live && enabled && start == end
    var showStart = false
    var showEnd = false
    if (showCaret) {
      val line = layout!!.getLineForOffset(end)
      val room = (input.width - input.compoundPaddingLeft - input.compoundPaddingRight).toFloat()
      // Kept inside the field at the end of a full line.
      val x = input.compoundPaddingLeft + input.scrollX +
        (layout.getPrimaryHorizontal(end) - input.scrollX).coerceIn(0f, maxOf(0f, room - width))
      caret.set(x, lineTop(layout, line, shiftY), x + width, lineBottom(layout, line, shiftY))
      start()
      // Dragged, the cursor floats under the finger; let go, it glides to the letter it's nearest in about 150ms.
      if (dragging == CURSOR) {
        restart = SystemClock.uptimeMillis()
      } else if (floating) {
        val now = SystemClock.uptimeMillis()
        val dt = ((now - floatAt).coerceIn(1, 34)) / 1000f
        floatAt = now
        val k = 1f - kotlin.math.exp(-dt * 30f)
        floatLeft += (caret.left - floatLeft) * k
        floatTop += (caret.top - floatTop) * k
        restart = now
        if (kotlin.math.abs(caret.left - floatLeft) < 0.5f && kotlin.math.abs(caret.top - floatTop) < 0.5f) floating = false
        else input.postInvalidateOnAnimation()
      }
    } else {
      stop()
    }
    if (live && start != end && handlesDrawn) {
      val first = minOf(start, end)
      val last = maxOf(start, end)
      val startLine = layout!!.getLineForOffset(first)
      val sx = along(layout, first)
      val sTop = lineTop(layout, startLine)
      val sBottom = lineBottom(layout, startLine)
      startBar.set(sx - width, sTop, sx, sBottom)
      startDot = Pair(sx - width / 2, sTop - startLift)
      showStart = inView(sx, sTop, sBottom)
      // An end at a line's start sits at the end of the line before, as iOS's does.
      val endLine = layout.getLineForOffset(last).let { if (it > startLine && layout.getLineStart(it) == last) it - 1 else it }
      val ex = if (endLine != layout.getLineForOffset(last)) input.compoundPaddingLeft + layout.getLineRight(endLine)
        else along(layout, last)
      val eTop = lineTop(layout, endLine)
      val eBottom = lineBottom(layout, endLine)
      endBar.set(ex, eTop, ex + width, eBottom)
      endDot = Pair(ex + width / 2, eBottom + endDrop)
      showEnd = inView(ex, eTop, eBottom)
    }
    caretShown = showCaret
    restartBlink()
    if (dragging != NONE) showLoupe()
    grips[0].place(if (showStart) startDot else null)
    grips[1].place(if (showEnd) endDot else null)
    startShown = showStart
    endShown = showEnd
    focused = if (showCaret || dragging == CURSOR) WeakReference(this) else focused?.takeIf { it.get() != this }
    active = if (showStart || showEnd) WeakReference(this) else active?.takeIf { it.get() != this }
    // Invalidating covers everything drawn, the dots past the field's edges too.
    setBounds(-input.width, -input.height, input.width * 2 + input.scrollX, input.height * 2 + input.scrollY)
    invalidateSelf()
    return true
  }

  override fun doFrame(frameTimeNanos: Long) {
    if (!ticking) return
    val since = SystemClock.uptimeMillis() - restart
    val next = levelAt(since)
    if (next != level) {
      level = next
      invalidateSelf()
    }
    // Every frame only through the fades: held solid or gone, the next wake is at the next change, a frame early.
    val hold = holdLeft(since)
    if (hold > FRAME_MS) Choreographer.getInstance().postFrameCallbackDelayed(this, hold - FRAME_MS)
    else Choreographer.getInstance().postFrameCallback(this)
  }

  // A key or a move restarts the cycle, held solid: shown at once, not at the end of a hold already waited on.
  private var heldFrom = restart
  private fun restartBlink() {
    if (restart == heldFrom) return
    heldFrom = restart
    if (!ticking) return
    level = levelAt(SystemClock.uptimeMillis() - restart)
    Choreographer.getInstance().removeFrameCallback(this)
    Choreographer.getInstance().postFrameCallback(this)
  }

  private fun start() {
    if (ticking) return
    ticking = true
    Choreographer.getInstance().postFrameCallback(this)
  }

  private fun stop() {
    if (!ticking) return
    ticking = false
    Choreographer.getInstance().removeFrameCallback(this)
  }

  // A word too long for its line splits with a hyphen at the line's end, as UIKit's does (iOS 27.2); Android splits it
  // bare, and its hyphenation only knows dictionary words. Drawn over the text, which is unchanged.
  private val hyphenPaint = Paint(Paint.ANTI_ALIAS_FLAG)

  private fun drawHyphens(canvas: Canvas) {
    val layout = input.layout ?: return
    val text = input.text ?: return
    if (layout.lineCount < 2 || input.transformationMethod != null) return
    hyphenPaint.set(input.paint)
    hyphenPaint.color = input.currentTextColor
    // Only where the text shows: the field's own frame, scrolled with it. The overlay reaches past it for the handles.
    canvas.save()
    canvas.clipRect(input.scrollX, input.scrollY, input.scrollX + input.width, input.scrollY + input.height)
    for (line in 0 until layout.lineCount - 1) {
      val end = layout.getLineEnd(line)
      if (end <= 0 || end >= text.length) continue
      if (Character.isWhitespace(text[end - 1]) || Character.isWhitespace(text[end])) continue
      if (!Character.isLetterOrDigit(text[end - 1]) || !Character.isLetterOrDigit(text[end])) continue
      val x = input.compoundPaddingLeft + layout.getLineRight(line)
      val y = input.extendedPaddingTop + layout.getLineBaseline(line).toFloat()
      canvas.drawText("-", x, y, hyphenPaint)
    }
    canvas.restore()
  }

  override fun draw(canvas: Canvas) {
    drawHyphens(canvas)
    // The cursor stays with its letter as the text scrolls, and goes out of sight with it at the field's edges.
    canvas.save()
    canvas.clipRect(input.scrollX, input.scrollY, input.scrollX + input.width, input.scrollY + input.height)
    if (caretShown && (floating || dragging == CURSOR)) {
      paint.color = color
      floatRect.set(floatLeft, floatTop, floatLeft + width, floatTop + caret.height())
      canvas.drawRoundRect(floatRect, width / 2, width / 2, paint)
    } else if (caretShown) {
      paint.color = color
      paint.alpha = (level * android.graphics.Color.alpha(color)).toInt()
      canvas.drawRoundRect(caret, width / 2, width / 2, paint)
    }
    canvas.restore()
    paint.color = handleColor
    if (startShown) {
      canvas.drawRect(startBar, paint)
      canvas.drawCircle(startDot.first, startDot.second, dot / 2, paint)
    }
    if (endShown) {
      canvas.drawRect(endBar, paint)
      canvas.drawCircle(endDot.first, endDot.second, dot / 2, paint)
    }
  }

  // A touch anywhere in the window, in this field's own frame (before scrolling): true when it's this field's to take.
  private fun touch(event: MotionEvent, take: Int = NONE): Boolean {
    val at = IntArray(2)
    input.getLocationOnScreen(at)
    // The overlay's frame: the field's, scrolled with the text.
    val x = event.rawX - at[0] + input.scrollX
    val y = event.rawY - at[1] + input.scrollY
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        // Within reach of the dot or anywhere along its bar: Android's selection menu can cover a start dot, and its bar
        // in the line stays reachable.
        val near = { dotAt: Pair<Float, Float>, bar: RectF ->
          val alongY = y.coerceIn(minOf(dotAt.second, bar.top), maxOf(dotAt.second, bar.bottom))
          Math.hypot((x - dotAt.first).toDouble(), (y - alongY).toDouble()) <= reach
        }
        dragging = when {
          take != NONE -> take
          endShown && near(endDot, endBar) -> END
          startShown && near(startDot, startBar) -> START
          else -> NONE
        }
        if (dragging == NONE) return false
        val bar = if (dragging == START) startBar else endBar
        grabX = x - bar.centerX()
        grabY = y - bar.centerY()
        fingerX = windowX(event)
        input.parent?.requestDisallowInterceptTouchEvent(true)
        // iOS hides its menu while a handle's dragged and shows the loupe.
        menu?.hide(MENU_HIDDEN)
        showLoupe()
        return true
      }
      MotionEvent.ACTION_MOVE -> {
        if (dragging == NONE) return false
        fingerX = windowX(event)
        val layout = input.layout ?: return true
        if (dragging == CURSOR) {
          floatTo(x, y)
          // The text cursor at the letter nearest the floating one, on the line it's over.
          val line = layout.getLineForVertical((floatTop + caret.height() / 2 - input.extendedPaddingTop - shiftY).toInt().coerceAtLeast(0))
          val offset = layout.getOffsetForHorizontal(line, floatLeft - input.compoundPaddingLeft)
          if (offset != input.selectionStart || offset != input.selectionEnd) input.setSelection(offset)
          input.invalidate()
          return true
        }
        val first = minOf(input.selectionStart, input.selectionEnd)
        val last = maxOf(input.selectionStart, input.selectionEnd)
        // Where the bar would be under the finger, in the layout's frame.
        val lx = x - grabX - input.compoundPaddingLeft
        val ly = (y - grabY - input.extendedPaddingTop).toInt()
        val line = layout.getLineForVertical(ly.coerceAtLeast(0))
        val offset = layout.getOffsetForHorizontal(line, lx)
        // The ends never cross: a selection keeps at least a character, as iOS's does.
        if (dragging == START) {
          val next = offset.coerceAtMost(last - 1).coerceAtLeast(0)
          if (next != first) input.setSelection(next, last)
        } else {
          val next = offset.coerceAtLeast(first + 1).coerceAtMost(input.length())
          if (next != last) input.setSelection(first, next)
        }
        return true
      }
      MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
        if (dragging == NONE) return false
        if (dragging == CURSOR) {
          floating = true
          floatAt = SystemClock.uptimeMillis()
          input.invalidate()
        }
        dragging = NONE
        loupe.hide()
        menu?.hide(0)
        return true
      }
    }
    return dragging != NONE
  }

  // The finger's x in the window's frame, which the loupe follows.
  private var fingerX = 0f
  private fun windowX(event: MotionEvent): Float {
    val screen = IntArray(2)
    val inWindow = IntArray(2)
    input.getLocationOnScreen(screen)
    input.getLocationInWindow(inWindow)
    return event.rawX - (screen[0] - inWindow[0])
  }

  private val loupe by lazy { TextLoupe(input) }

  // The loupe over the finger, on the dragged handle's line.
  // The floating cursor (the overlay's frame): under the finger, kept in the field's text area, any way it goes.
  private var floatLeft = 0f
  private var floatTop = 0f
  private var floating = false
  private var floatAt = 0L
  private val floatRect = RectF()

  private fun floatTo(x: Float, y: Float) {
    val h = caret.height().takeIf { it > 0f } ?: lineHeight
    val left = (input.scrollX + input.compoundPaddingLeft).toFloat()
    val right = (input.scrollX + input.width - input.compoundPaddingRight).toFloat() - width
    val top = (input.scrollY + input.extendedPaddingTop).toFloat() + shiftY
    val bottom = (input.scrollY + input.height - input.extendedPaddingBottom).toFloat() + shiftY - h
    floatLeft = x.coerceIn(left, maxOf(left, right))
    floatTop = (y - h / 2).coerceIn(top, maxOf(top, bottom))
  }

  // Whether a touch is on this field.
  fun contains(event: MotionEvent): Boolean {
    val at = IntArray(2)
    input.getLocationOnScreen(at)
    return event.rawX >= at[0] && event.rawX <= at[0] + input.width && event.rawY >= at[1] &&
      event.rawY <= at[1] + input.height
  }

  // A long press on a focused field's text takes the cursor, as iOS's does: it moves under the finger with the loupe
  // until the finger lifts.
  fun beginCursor(event: MotionEvent) {
    dragging = CURSOR
    fingerX = windowX(event)
    input.parent?.requestDisallowInterceptTouchEvent(true)
    menu?.hide(MENU_HIDDEN)
    floating = false
    val move = MotionEvent.obtain(event).apply { action = MotionEvent.ACTION_MOVE }
    touch(move)
    move.recycle()
    showLoupe()
  }

  private fun showLoupe() {
    val bar = when (dragging) {
      START -> startBar
      END -> endBar
      CURSOR -> floatRect.apply { set(floatLeft, floatTop, floatLeft + width, floatTop + caret.height()) }
      else -> return
    }
    val at = IntArray(2)
    input.getLocationInWindow(at)
    // Dragging the cursor, the lens follows the floating cursor, held in the field as it is.
    val x = if (dragging == CURSOR) at[0] + bar.centerX() - input.scrollX else fingerX
    loupe.show(x, at[1] + bar.centerY() - input.scrollY)
  }

  // The selection's menu, which a drag hides as iOS's does: Android's floating toolbar, through the callback that
  // creates it.
  private var menu: android.view.ActionMode? = null

  private inner class MenuWatch(private val base: android.view.ActionMode.Callback?) : android.view.ActionMode.Callback {
    override fun onCreateActionMode(mode: android.view.ActionMode, m: android.view.Menu): Boolean {
      menu = mode
      return base?.onCreateActionMode(mode, m) ?: true
    }
    override fun onPrepareActionMode(mode: android.view.ActionMode, m: android.view.Menu) =
      base?.onPrepareActionMode(mode, m) ?: false
    override fun onActionItemClicked(mode: android.view.ActionMode, item: android.view.MenuItem) =
      base?.onActionItemClicked(mode, item) ?: false
    override fun onDestroyActionMode(mode: android.view.ActionMode) {
      if (menu == mode) menu = null
      base?.onDestroyActionMode(mode)
    }
  }

  fun watchMenu() {
    val current = input.customSelectionActionModeCallback
    if (current !is MenuWatch) input.customSelectionActionModeCallback = MenuWatch(current)
  }

  // A small window over each dot that takes its touches. Android keeps its emptied handles in windows of their own over
  // a selection's ends (they keep a minimum touch size), which would take the end dot's; a window above sub-panels is
  // stacked over them.
  private inner class Grip(private val which: Int) {
    private val size = (2 * reach).toInt()
    private val window = PopupWindow(View(input.context).apply {
      setOnTouchListener { _, event -> touch(event, which) }
    }, size, size).apply {
      // TYPE_APPLICATION_ABOVE_SUB_PANEL, as Android's own selection toolbar: hidden from the SDK, its value public.
      windowLayoutType = WindowManager.LayoutParams.FIRST_SUB_WINDOW + 5
      isFocusable = false
      isTouchable = true
      isClippingEnabled = false
      inputMethodMode = PopupWindow.INPUT_METHOD_NOT_NEEDED
      setBackgroundDrawable(null)
    }
    private var x = Int.MIN_VALUE
    private var y = Int.MIN_VALUE

    // Over a dot (the overlay's frame), or gone.
    fun place(dotAt: Pair<Float, Float>?) {
      if (dotAt == null || !input.isAttachedToWindow) {
        if (window.isShowing && dragging != which) window.dismiss()
        return
      }
      val at = IntArray(2)
      input.getLocationInWindow(at)
      val left = (at[0] + dotAt.first - input.scrollX - size / 2f).toInt()
      val top = (at[1] + dotAt.second - input.scrollY - size / 2f).toInt()
      if (!window.isShowing) {
        window.showAtLocation(input, Gravity.NO_GRAVITY, left, top)
      } else if (left != x || top != y) {
        window.update(left, top, size, size)
      }
      x = left
      y = top
    }
  }

  private val grips by lazy { arrayOf(Grip(START), Grip(END)) }

  private fun watchTouches(view: View) {
    val activity = (view.context as? ReactContext)?.currentActivity ?: view.context as? Activity ?: return
    val window = activity.window ?: return
    val base = window.callback ?: return
    if (base is HandleTouches) return
    window.callback = HandleTouches(base)
  }

  // Sees every touch in the window first, so a dot above or below its field can be taken hold of.
  private class HandleTouches(private val base: Window.Callback) : Window.Callback by base {
    private var taken: TextCaret? = null
    // A press on a focused field's text that becomes a cursor drag if it's held still.
    private var pressing: TextCaret? = null
    private var last: MotionEvent? = null
    // A press on a field that moved: it scrolls the text and, lifted, leaves the cursor where it was and an unfocused
    // field unfocused, as iOS does. Android places the cursor at the lift, scroll or not, and focuses the field, so the
    // field sees the lift as a cancel.
    private var downOn: TextCaret? = null
    private var downX = 0f
    private var downY = 0f
    private var swiping = false
    private val handler = android.os.Handler(android.os.Looper.getMainLooper())
    private val held = Runnable {
      val caret = pressing ?: return@Runnable
      val event = last ?: return@Runnable
      pressing = null
      // What the app had of the touch is cancelled: Android's own long press would select a word.
      val cancel = MotionEvent.obtain(event).apply { action = MotionEvent.ACTION_CANCEL }
      base.dispatchTouchEvent(cancel)
      cancel.recycle()
      taken = caret
      caret.beginCursor(event)
    }

    override fun dispatchTouchEvent(event: MotionEvent): Boolean {
      val action = event.actionMasked
      if (action == MotionEvent.ACTION_DOWN) {
        endPress()
        swiping = false
        downX = event.rawX
        downY = event.rawY
        downOn = carets.values.firstOrNull { it.input.isShown && it.contains(event) }
        val handles = active?.get()
        taken = handles?.takeIf { it.touch(event) }
        if (taken == null) {
          focused?.get()?.takeIf { it.contains(event) }?.let {
            pressing = it
            last = MotionEvent.obtain(event)
            handler.postDelayed(held, CURSOR_PRESS_MS)
          }
        }
      } else if (taken != null) {
        taken?.touch(event)
        if (action == MotionEvent.ACTION_UP || action == MotionEvent.ACTION_CANCEL) taken = null
        return true
      } else if (pressing != null) {
        val start = last
        val slop = android.view.ViewConfiguration.get(pressing!!.input.context).scaledTouchSlop
        if (action == MotionEvent.ACTION_UP || action == MotionEvent.ACTION_CANCEL || action == MotionEvent.ACTION_POINTER_DOWN ||
          start != null && Math.hypot((event.rawX - start.rawX).toDouble(), (event.rawY - start.rawY).toDouble()) > slop
        ) {
          endPress()
        }
      }
      val on = downOn
      if (on != null && !swiping && action == MotionEvent.ACTION_MOVE) {
        val slop = android.view.ViewConfiguration.get(on.input.context).scaledTouchSlop
        swiping = Math.hypot((event.rawX - downX).toDouble(), (event.rawY - downY).toDouble()) > slop
      }
      if (action == MotionEvent.ACTION_UP || action == MotionEvent.ACTION_CANCEL) downOn = null
      // An editor scrolling with its own drag (EditorScroll) takes the lift itself, keeping it from the text.
      if (swiping && action == MotionEvent.ACTION_UP && on != null && !EditorScroll.holds(on.input)) {
        swiping = false
        val cancel = MotionEvent.obtain(event).apply { this.action = MotionEvent.ACTION_CANCEL }
        val handled = base.dispatchTouchEvent(cancel)
        cancel.recycle()
        return handled
      }
      return if (taken != null) true else base.dispatchTouchEvent(event)
    }

    private fun endPress() {
      handler.removeCallbacks(held)
      pressing = null
      last?.recycle()
      last = null
    }
  }

  override fun setAlpha(alpha: Int) = Unit
  override fun setColorFilter(colorFilter: ColorFilter?) = Unit
  @Deprecated("Deprecated in Drawable")
  override fun getOpacity() = PixelFormat.TRANSLUCENT

  companion object {
    private const val ON = 500L
    private const val OUT = 150L
    private const val OFF = 200L
    private const val IN = 150L
    private const val CYCLE = ON + OUT + OFF + IN
    private const val NONE = 0
    private const val START = 1
    private const val END = 2
    private const val CURSOR = 3
    // Held this long, a press takes the cursor: just before Android's own long press (400ms) would select a word.
    private const val CURSOR_PRESS_MS = 350L
    // Long enough to outlast any drag; shown again when the finger lifts.
    private const val MENU_HIDDEN = 60_000L

    // Lucent draws the handles where Android's can be emptied.
    private val handlesDrawn = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q

    // The focused field showing its cursor, which a long press on goes to.
    private var focused: WeakReference<TextCaret>? = null

    // The field showing handles, which a touch on one goes to.
    private var active: WeakReference<TextCaret>? = null

    private const val FRAME_MS = 8L

    // How long the cursor stays as it is from here: the rest of a hold, 0 in a fade.
    private fun holdLeft(since: Long): Long {
      val t = since % CYCLE
      return when {
        t < ON -> ON - t
        t >= ON + OUT && t < ON + OUT + OFF -> ON + OUT + OFF - t
        else -> 0L
      }
    }

    // Held, out, gone, back in.
    private fun levelAt(since: Long): Float {
      val t = since % CYCLE
      return when {
        t < ON -> 1f
        t < ON + OUT -> 1f - (t - ON).toFloat() / OUT
        t < ON + OUT + OFF -> 0f
        else -> (t - ON - OUT - OFF).toFloat() / IN
      }
    }

    private val carets = WeakHashMap<EditText, TextCaret>()

    // A field that scrolls shows iOS's scroll indicator while it does (iOS 27.2): a 3pt rounded bar, 3pt in from the
    // field's right edge, black at 35% (white in dark mode), held 1.1s after the text stops and fading over 0.2s. A field
    // that grows with its text never scrolls, so it has none.
    private fun scrollIndicator(input: EditText, grows: Boolean) {
      val multiline = (input.inputType and android.text.InputType.TYPE_TEXT_FLAG_MULTI_LINE) != 0 && !grows
      input.isVerticalScrollBarEnabled = multiline
      if (!multiline || android.os.Build.VERSION.SDK_INT < android.os.Build.VERSION_CODES.Q) return
      val density = input.resources.displayMetrics.density
      val dark = (input.resources.configuration.uiMode and android.content.res.Configuration.UI_MODE_NIGHT_MASK) ==
        android.content.res.Configuration.UI_MODE_NIGHT_YES
      val bar = GradientDrawable().apply {
        setColor(if (dark) 0x59FFFFFF else 0x59000000)
        cornerRadius = 1.5f * density
      }
      val inset = (3 * density).toInt()
      input.scrollBarStyle = android.view.View.SCROLLBARS_INSIDE_OVERLAY
      input.scrollBarSize = inset * 2
      input.verticalScrollbarThumbDrawable = android.graphics.drawable.InsetDrawable(bar, 0, inset, inset, inset)
      input.verticalScrollbarTrackDrawable = null
      input.isScrollbarFadingEnabled = true
      input.scrollBarDefaultDelayBeforeFade = 1100
      input.scrollBarFadeDuration = 200
    }

    fun set(
      input: EditText,
      color: Int,
      handleColor: Int,
      enabled: Boolean,
      shiftY: Float,
      lineHeight: Float,
      grows: Boolean,
      scrollInset: Float = 0f,
    ) {
      val caret = carets.getOrPut(input) { TextCaret(input) }
      caret.enabled = enabled
      caret.grows = grows
      if (grows && input.scrollY != 0) input.scrollTo(input.scrollX, 0)
      caret.shiftY = shiftY
      caret.lineHeight = lineHeight
      caret.color = color
      caret.handleColor = handleColor
      // Android's own cursor off: Lucent draws iOS's, and a field without one has no cursor handle, whose touch area
      // (still there when emptied) dragged the cursor with Android's own magnifier.
      input.isCursorVisible = false
      // Android's handles emptied: iOS draws none after a tap, and Lucent draws a selection's. React Native tints
      // whatever drawable is there, so an empty one stays empty.
      if (handlesDrawn) {
        val empty = { GradientDrawable().apply { setSize(0, 0) } }
        input.setTextSelectHandle(empty())
        input.setTextSelectHandleLeft(empty())
        input.setTextSelectHandleRight(empty())
      }
      caret.watchMenu()
      scrollIndicator(input, grows)
      // A multiline field that scrolls (a TextEditor) scrolls with iOS's physics and draws iOS's indicator.
      val multiline = (input.inputType and android.text.InputType.TYPE_TEXT_FLAG_MULTI_LINE) != 0
      EditorScroll.set(input, multiline && !grows, scrollInset)
      input.invalidate()
    }
  }
}
