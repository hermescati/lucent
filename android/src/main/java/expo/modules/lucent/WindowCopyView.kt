package expo.modules.lucent

import android.app.Activity
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.os.Handler
import android.os.Looper
import android.view.PixelCopy
import com.facebook.react.bridge.ReactContext
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView

/**
 * A still copy of the app's window, drawn where the window is: what's behind a window of Lucent's own (an alert, in a
 * dialog window above the app), for its glass to see. The copy's taken once, as the view attaches; it draws nothing
 * until then, so the live app shows through meanwhile, and `onReady` says when it's there, with the copy's average
 * colour in a grid of cells (`cols` × `rows` over `width` × `height` dp, row by row, r g b 0–255): what a glass card
 * over part of it averages to, for colours iOS derives from the card (plus-darker and plus-lighter).
 */
class WindowCopyView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private val onReady by EventDispatcher()
  private var copy: Bitmap? = null
  // Where the app's window sits from this view, in px.
  private var offsetX = 0f
  private var offsetY = 0f
  private val paint = Paint(Paint.FILTER_BITMAP_FLAG)

  init {
    setWillNotDraw(false)
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    // After this frame's layout, so the view knows where it is.
    post { take() }
  }

  override fun onDetachedFromWindow() {
    super.onDetachedFromWindow()
    copy?.recycle()
    copy = null
  }

  private fun take() {
    if (!isAttachedToWindow || copy != null) return
    val activity = (context as? ReactContext)?.currentActivity ?: appContext.currentActivity ?: context as? Activity
    val window = activity?.window ?: return
    val decor = window.decorView
    if (decor.width <= 0 || decor.height <= 0) return
    val bitmap = Bitmap.createBitmap(decor.width, decor.height, Bitmap.Config.ARGB_8888)
    try {
      PixelCopy.request(window, bitmap, { result ->
        if (result != PixelCopy.SUCCESS || !isAttachedToWindow) {
          bitmap.recycle()
          return@request
        }
        val app = IntArray(2)
        val here = IntArray(2)
        decor.getLocationOnScreen(app)
        getLocationOnScreen(here)
        offsetX = (app[0] - here[0]).toFloat()
        offsetY = (app[1] - here[1]).toFloat()
        copy = bitmap
        invalidate()
        onReady(averages(bitmap))
      }, Handler(Looper.getMainLooper()))
    } catch (_: IllegalArgumentException) {
      bitmap.recycle()
    }
  }

  // Each cell's mean colour, from the copy shrunk to an eighth (filtered), then averaged cell by cell.
  private fun averages(bitmap: Bitmap): Map<String, Any> {
    val small = Bitmap.createScaledBitmap(bitmap, maxOf(1, bitmap.width / 8), maxOf(1, bitmap.height / 8), true)
    val w = small.width
    val h = small.height
    val pixels = IntArray(w * h)
    small.getPixels(pixels, 0, w, 0, 0, w, h)
    if (small !== bitmap) small.recycle()
    val grid = DoubleArray(GRID_COLS * GRID_ROWS * 3)
    for (row in 0 until GRID_ROWS) {
      for (col in 0 until GRID_COLS) {
        val x0 = col * w / GRID_COLS
        val x1 = maxOf(x0 + 1, (col + 1) * w / GRID_COLS)
        val y0 = row * h / GRID_ROWS
        val y1 = maxOf(y0 + 1, (row + 1) * h / GRID_ROWS)
        var r = 0L
        var g = 0L
        var b = 0L
        for (y in y0 until y1) {
          for (x in x0 until x1) {
            val p = pixels[y * w + x]
            r += (p shr 16) and 0xff
            g += (p shr 8) and 0xff
            b += p and 0xff
          }
        }
        val n = ((x1 - x0) * (y1 - y0)).toDouble()
        val at = (row * GRID_COLS + col) * 3
        grid[at] = r / n
        grid[at + 1] = g / n
        grid[at + 2] = b / n
      }
    }
    val density = resources.displayMetrics.density
    return mapOf(
      "cols" to GRID_COLS,
      "rows" to GRID_ROWS,
      "width" to bitmap.width / density,
      "height" to bitmap.height / density,
      // Where the app's window sits from this view, in dp.
      "x" to offsetX / density,
      "y" to offsetY / density,
      "grid" to grid.toList(),
    )
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    val bitmap = copy ?: return
    canvas.drawBitmap(bitmap, offsetX, offsetY, paint)
  }

  companion object {
    private const val GRID_COLS = 8
    private const val GRID_ROWS = 16
  }
}
