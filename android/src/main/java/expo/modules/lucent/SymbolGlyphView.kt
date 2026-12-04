package expo.modules.lucent

import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Typeface
import com.facebook.react.common.assets.ReactFontManager
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView

/**
 * A Material Symbol drawn as a shape: the font's glyph for its name (a ligature), turned into a path and filled. Drawn
 * as text, Android's high-contrast text setting redraws it black or white on a box of its own, as it does all text,
 * where iOS leaves its SF Symbols alone; a path keeps its colour and no box. It's placed in its square as React Native
 * places the same text with a line as tall as the size, so it lands where the text did.
 */
class SymbolGlyphView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  var fontFamily: String = ""
    set(value) { if (field != value) { field = value; typeface = null; invalidatePath() } }
  var glyph: String = ""
    set(value) { if (field != value) { field = value; invalidatePath() } }
  var color: Int = 0xFF000000.toInt()
    set(value) { if (field != value) { field = value; fill.color = value; invalidate() } }

  private var typeface: Typeface? = null
  private val fill = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL; color = 0xFF000000.toInt() }
  private val shaper = Paint(Paint.ANTI_ALIAS_FLAG)
  private val path = Path()
  private var pathFor = -1

  init {
    setWillNotDraw(false)
  }

  private fun invalidatePath() {
    pathFor = -1
    invalidate()
  }

  override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
    super.onSizeChanged(w, h, oldw, oldh)
    invalidatePath()
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    val size = height
    if (size <= 0 || glyph.isEmpty() || fontFamily.isEmpty()) return
    if (pathFor != size) {
      val face = typeface ?: ReactFontManager.getInstance()
        .getTypeface(fontFamily, Typeface.NORMAL, context.assets)
        .also { typeface = it }
      shaper.typeface = face
      shaper.textSize = size.toFloat()
      val metrics = shaper.fontMetrics
      // The baseline React Native gives one line of this font in a line as tall as the size: the line's leading split
      // evenly above and below the font's ascent and descent.
      val baseline = (size - (metrics.descent - metrics.ascent)) / 2f - metrics.ascent
      path.reset()
      shaper.getTextPath(glyph, 0, glyph.length, 0f, baseline, path)
      pathFor = size
    }
    canvas.drawPath(path, fill)
  }
}
