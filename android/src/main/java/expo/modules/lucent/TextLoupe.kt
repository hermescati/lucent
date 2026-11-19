package expo.modules.lucent

import android.app.Activity
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapShader
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Rect
import android.graphics.RectF
import android.graphics.RuntimeShader
import android.graphics.Shader
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.view.Choreographer
import android.view.Gravity
import android.view.PixelCopy
import android.view.View
import android.view.WindowManager
import android.widget.EditText
import android.widget.PopupWindow
import com.facebook.react.bridge.ReactContext
import kotlin.math.cos
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sin

/**
 * iOS's text loupe: while a selection handle is dragged, the text around it magnified in a Liquid Glass lens above the
 * line (iOS 27.2: 116.7 by 85.7, a capsule, 1.23 times, its centre 75.5 above the line's and over the finger). Drawn in
 * a window of its own above the app, from a copy of the app's window taken each frame, through Lucent's glass shader:
 * the edges refract and split colour as iOS's do. A plain magnifier in a capsule where the shader can't run.
 */
class TextLoupe(private val input: EditText) : Choreographer.FrameCallback {
  private val density = input.resources.displayMetrics.density
  private val lensWidth = 116.7f * density
  private val lensHeight = 85.7f * density
  // From the dragged bar's centre, which sits on Android's highlight, 1.5 below iOS's line.
  private val lift = 77f * density
  // Room around the lens for its shadow, for the edges to bend in what's beside them, and for it to stretch.
  private val pad = 32f * density
  private val layerWidth = (lensWidth + 2 * pad).roundToInt()
  private val layerHeight = (lensHeight + 2 * pad).roundToInt()

  private val view = LoupeView(input.context)
  private val window = PopupWindow(view, layerWidth, layerHeight).apply {
    // Above sub-panels (TYPE_APPLICATION_ABOVE_SUB_PANEL), as Android's selection toolbar; never touched.
    windowLayoutType = WindowManager.LayoutParams.FIRST_SUB_WINDOW + 5
    isFocusable = false
    isTouchable = false
    isClippingEnabled = false
    inputMethodMode = PopupWindow.INPUT_METHOD_NOT_NEEDED
    setBackgroundDrawable(null)
  }

  // Where the magnified text comes from and where the lens goes, in the window's frame.
  private var sourceX = 0f
  private var sourceY = 0f
  private var shown = false
  private var copying = false
  private val handler = Handler(Looper.getMainLooper())
  private var front = Bitmap.createBitmap(layerWidth, layerHeight, Bitmap.Config.ARGB_8888)
  private var back = Bitmap.createBitmap(layerWidth, layerHeight, Bitmap.Config.ARGB_8888)
  // Where the copy sits in the layer: the part of it past the window's edge isn't copied.
  private var ready = false
  private var frontAt = Rect()
  private var highContrast = false

  // The lens grows out of its bottom's centre and shrinks back into it (iOS 27.2 recordings): from 23% on a spring,
  // damping 0.76 at 19.4 rad/s (2.5% over at 250ms), and away in 55ms, accelerating. Either starts from where the other
  // has the lens.
  private var leaving = false
  private var since = 0L
  private var from = APPEAR_FROM
  private var scale = 0f

  // Liquid Glass motion, the tab bar's lens's (tab-bar tokens: springs.edgeLead/edgeTrail, jelly): each side of the lens
  // follows on a spring of its own, the leading one quick and the trailing one lagging, so it stretches the way it's
  // going and the back catches up when it stops; its speed rings a bouncy jelly on top; and it keeps its area, thinning
  // as it stretches, all far subtler than the tab bar's (iOS's text lens changes 3 to 5%). The glass's shape changes in
  // the shader; the magnified text keeps its size.
  private var targetX = 0f
  private var targetY = 0f
  private var left = 0f
  private var right = 0f
  private var leftV = 0f
  private var rightV = 0f
  private var centreY = 0f
  private var centreYV = 0f
  private var jelly = 0f
  private var jellyV = 0f
  private var speed = 0f
  private var lastX = 0f
  private var stepAt = 0L

  /** Shows the lens over the window point `x` (the finger) for the line centred at `lineY`, or moves it there. */
  fun show(x: Float, lineY: Float) {
    sourceX = x
    sourceY = lineY
    // Kept 15 from the window's edges (iOS 27.2); what it shows still follows the finger.
    val decor = (input.rootView?.width ?: 0).toFloat()
    val margin = 15f * density
    targetX = if (decor > lensWidth + 2 * margin) x.coerceIn(margin + lensWidth / 2, decor - margin - lensWidth / 2) else x
    targetY = lineY - lift
    val left = (targetX - layerWidth / 2f).roundToInt()
    val top = (targetY - layerHeight / 2f).roundToInt()
    if (leaving || !shown) {
      fromX = if (leaving) scaleX else APPEAR_FROM_X
      from = if (leaving) scale else APPEAR_FROM
      leaving = false
      since = SystemClock.uptimeMillis()
      setScale(fromX, from)
    }
    if (!shown) {
      shown = true
      this.left = targetX - lensWidth / 2
      this.right = targetX + lensWidth / 2
      leftV = 0f
      rightV = 0f
      centreY = targetY
      centreYV = 0f
      jelly = 0f
      jellyV = 0f
      speed = 0f
      lastX = targetX
      stepAt = SystemClock.uptimeMillis()
      // Drawn once there's a copy of this drag's text, not the last one's.
      ready = false
      // Plain with high-contrast text, as Lucent's glass is drawn solid then; read as it appears.
      highContrast = android.provider.Settings.Secure.getInt(input.context.contentResolver, HIGH_TEXT_CONTRAST, 0) == 1
      view.pivotX = layerWidth / 2f
      view.pivotY = pad + lensHeight
      window.showAtLocation(input, Gravity.NO_GRAVITY, left, top)
      Choreographer.getInstance().postFrameCallback(this)
    }
  }

  // One spring step towards a target: its new value and speed, in `next` (no allocation each frame).
  private val next = FloatArray(2)
  private fun step(x: Float, v: Float, target: Float, period: Float, zeta: Float, dt: Float) {
    val omega = (2 * Math.PI / period).toFloat()
    val nextV = v + (omega * omega * (target - x) - 2 * zeta * omega * v) * dt
    next[0] = x + nextV * dt
    next[1] = nextV
  }

  // The sides, the height and the jelly a frame on, and the lens placed and shaped from them.
  private fun move() {
    val now = SystemClock.uptimeMillis()
    val elapsed = ((now - stepAt).coerceIn(1, 34)) / 1000f
    stepAt = now
    // In two halves: the quick springs stay steady at a dropped frame.
    val dt = elapsed / 2
    repeat(2) {
      // From where the lens goes, not the finger: held off the window's edge, it stands still and doesn't stretch.
      val instant = (targetX - lastX) / dt / density
      lastX = targetX
      speed += (instant - speed) * (1f - kotlin.math.exp(-dt * 30f))
      val heading = if (kotlin.math.abs(speed) > 20f) kotlin.math.sign(speed) else 0f
      // The side it's heading to leads (0.2s, no bounce), the other trails (0.32s, a little), both settle alike.
      val leftLeads = heading < 0
      val rightLeads = heading > 0
      val leftTrails = heading > 0
      val rightTrails = heading < 0
      step(left, leftV, targetX - lensWidth / 2, if (leftLeads) 0.2f else 0.32f, if (leftTrails) 0.85f else 1f, dt)
      left = next[0]; leftV = next[1]
      step(right, rightV, targetX + lensWidth / 2, if (rightLeads) 0.2f else 0.32f, if (rightTrails) 0.85f else 1f, dt)
      right = next[0]; rightV = next[1]
      step(centreY, centreYV, targetY, 0.32f, 1f, dt)
      centreY = next[0]; centreYV = next[1]
      val jellyTarget = (kotlin.math.abs(speed) / 700f).coerceAtMost(1f) * JELLY
      step(jelly, jellyV, jellyTarget, 0.42f, 0.2f, dt)
      jelly = next[0].coerceIn(-0.3f, 0.3f); jellyV = next[1]
    }
    // Subtler than the tab bar's lens: iOS's text lens changes 3 to 5% at a quick drag. The sides' lag counts a third,
    // and the whole stays within 5%.
    val change = (((right - left) / lensWidth - 1f) * LAG_SHARE + jelly).coerceIn(-MAX_CHANGE, MAX_CHANGE)
    val width = lensWidth * (1f + change)
    val height = lensHeight * kotlin.math.sqrt(lensWidth / width)
    view.shape(width.coerceAtMost(layerWidth - 2f), height.coerceAtMost(layerHeight - 2f))
    window.update(((left + right) / 2 - layerWidth / 2f).roundToInt(), (centreY - layerHeight / 2f).roundToInt(), layerWidth, layerHeight)
  }

  fun hide() {
    if (!shown || leaving) return
    leaving = true
    fromX = scaleX
    from = scale
    since = SystemClock.uptimeMillis()
  }

  // Width and height apart: on appearing, the width leads (iOS 27.2: 79% wide and 53% tall at 33ms, 102% and 82% at
  // 83ms), and moving widens it.
  private var fromX = APPEAR_FROM_X
  private var scaleX = 0f

  private fun setScale(x: Float, y: Float) {
    scaleX = x
    scale = y
    view.scaleX = x
    view.scaleY = y
  }

  private fun spring(from: Float, t: Float, zeta: Float, omega: Float): Float {
    val damped = omega * kotlin.math.sqrt(1f - zeta * zeta)
    val decay = kotlin.math.exp(-zeta * omega * t)
    return 1f - (1f - from) * decay * (cos(damped * t) + zeta * omega / damped * sin(damped * t))
  }

  // Where the lens's size is, from when it last started growing or shrinking.
  private fun animate(): Boolean {
    val t = (SystemClock.uptimeMillis() - since) / 1000f
    move()
    if (leaving) {
      val p = (t * 1000f / LEAVE_MS).coerceAtMost(1f)
      setScale(fromX * (1f - p * p), from * (1f - p * p))
      if (p >= 1f) {
        shown = false
        leaving = false
        window.dismiss()
        return false
      }
      return true
    }
    setScale(spring(fromX, t, 0.7f, 30f), spring(from, t, 0.76f, 19.4f))
    return true
  }

  // A copy of what's around the source each frame, one at a time.
  override fun doFrame(frameTimeNanos: Long) {
    if (!shown) return
    if (!animate()) return
    Choreographer.getInstance().postFrameCallback(this)
    if (copying || leaving) return
    val activity = (input.context as? ReactContext)?.currentActivity ?: input.context as? Activity ?: return
    val appWindow = activity.window ?: return
    val decor = appWindow.decorView
    val want = Rect(
      (sourceX - layerWidth / 2f).roundToInt(), (sourceY - layerHeight / 2f).roundToInt(),
      (sourceX + layerWidth / 2f).roundToInt(), (sourceY + layerHeight / 2f).roundToInt(),
    )
    val take = Rect(want)
    if (!take.intersect(0, 0, decor.width, decor.height) || take.isEmpty) return
    val at = Rect(take.left - want.left, take.top - want.top, take.right - want.left, take.bottom - want.top)
    if (back.width != take.width() || back.height != take.height()) {
      back = Bitmap.createBitmap(take.width(), take.height(), Bitmap.Config.ARGB_8888)
    }
    copying = true
    val target = back
    try {
      PixelCopy.request(appWindow, take, target, { result ->
        copying = false
        if (result != PixelCopy.SUCCESS || !shown || leaving) return@request
        back = front
        front = target
        frontAt = at
        ready = true
        view.invalidate()
      }, handler)
    } catch (_: IllegalArgumentException) {
      copying = false
    }
  }

  private companion object {
    const val APPEAR_FROM = 0.23f
    const val APPEAR_FROM_X = 0.45f
    const val LEAVE_MS = 55f
    const val JELLY = 0.04f
    const val LAG_SHARE = 0.33f
    const val MAX_CHANGE = 0.05f
  }

  private inner class LoupeView(context: Context) : View(context) {
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val plain = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
    private val rim = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      style = Paint.Style.STROKE
      strokeWidth = density
      color = Color.argb(40, 0, 0, 0)
    }
    private val shape = RectF(pad, pad, pad + lensWidth, pad + lensHeight)
    private val clip = Path().apply { addRoundRect(shape, lensHeight / 2, lensHeight / 2, Path.Direction.CW) }
    private val shapes = FloatArray(16)
    private val place = android.graphics.Matrix()
    private val contents = arrayOfNulls<BitmapShader>(2)
    private val contentOf = arrayOfNulls<Bitmap>(2)

    private fun contentFor(bitmap: Bitmap): BitmapShader {
      for (i in 0..1) if (contentOf[i] === bitmap) return contents[i]!!
      // A copy not seen yet: it takes the slot the other copy (`back`) isn't in.
      val slot = if (contentOf[0] !== back) 0 else 1
      val made = BitmapShader(bitmap, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP)
      // Smoothed when magnified, as iOS's loupe is.
      made.filterMode = BitmapShader.FILTER_MODE_LINEAR
      contents[slot] = made
      contentOf[slot] = bitmap
      return made
    }

    // The glass at a size, centred in the layer.
    fun shape(w: Float, h: Float) {
      shape.set((width0 - w) / 2, (height0 - h) / 2, (width0 + w) / 2, (height0 + h) / 2)
      clip.reset()
      clip.addRoundRect(shape, h / 2, h / 2, Path.Direction.CW)
      invalidate()
    }
    private val width0 = layerWidth.toFloat()
    private val height0 = layerHeight.toFloat()
    private val shader: RuntimeShader? =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        try {
          RuntimeShader(GLASS_SHADER).also { setUniforms(it) }
        } catch (_: Throwable) {
          null
        }
      } else null

    // The tab bar's lens material (theme/tokens.ts) at iOS's loupe size and zoom.
    private fun setUniforms(s: RuntimeShader) {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return
      val w = layerWidth.toFloat()
      val h = layerHeight.toFloat()
      val side = min(lensWidth, lensHeight)
      s.setFloatUniform("size", w, h)
      s.setFloatUniform("shapes", floatArrayOf(pad, pad, pad + lensWidth, pad + lensHeight) + FloatArray(12))
      s.setFloatUniform("shapeCount", 1f)
      s.setFloatUniform("radius", lensHeight / 2)
      s.setFloatUniform("continuous", 1f)
      s.setFloatUniform("bezel", min(10f * density, side * 0.5f))
      s.setFloatUniform("refraction", min(7f * density, side * 1.2f))
      s.setFloatUniform("direction", -1f)
      s.setFloatUniform("directionY", -1f)
      s.setFloatUniform("dispersion", 0.95f)
      s.setFloatUniform("magnify", 0.23f)
      s.setFloatUniform("magnifyY", -999f)
      s.setFloatUniform("saturation", 1f)
      val angle = Math.toRadians(30.0)
      s.setFloatUniform("light", cos(angle).toFloat(), sin(angle).toFloat())
      s.setFloatUniform("specular", 0.22f)
      s.setFloatUniform("highlightWidth", 2f * density)
      s.setFloatUniform("sharpWidth", 1f * density)
      s.setFloatUniform("shadowRadius", 8f * density)
      s.setFloatUniform("shadowOffset", 4f * density)
      s.setFloatUniform("bump", 0f, 1f * density, 0f, 1f)
      s.setFloatUniform("insetSide", 0f, 1f * density)
      s.setFloatUniform("rimWidth", 1.25f)
      s.setFloatUniform("rimSide", 3f)
      s.setFloatUniform("pinchWidth", 11f * density)
      s.setFloatUniform("wall", 0f, 1f, 1f)
      s.setFloatUniform("clipScale", 1f, 1f)
      s.setFloatUniform("topBend", 1f)
      s.setFloatUniform("topDepth", 1f)
      s.setFloatUniform("chroma", 1f)
      s.setFloatUniform("edgeY", 0f, 1f * density)
      s.setFloatUniform("edgeTop", 0f, 1f * density)
      s.setFloatUniform("rimOut", 14f * density, 10f * density)
      s.setFloatUniform("rimPull", 0f, 1f * density)
      s.setFloatUniform("tone", 0f, 1f, 1f, 0f)
      s.setFloatUniform("frostTone", 0f, 1f, 1f, 1f)
      s.setColorUniform("tint", Color.TRANSPARENT)
      s.setColorUniform("rim", Color.argb(40, 0, 0, 0))
      s.setColorUniform("shadow", Color.argb(46, 0, 0, 0))
      s.setColorUniform("colorTint", Color.TRANSPARENT)
      s.setFloatUniform("sampleClip", -100000f, -100000f, 100000f, 100000f)
      s.setFloatUniform("pressPull", -1f, 1f, 1f)
    }

    override fun onDraw(canvas: Canvas) {
      if (!ready) return
      val source = front
      val glass = shader
      if (glass != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && canvas.isHardwareAccelerated &&
        GlassSupport.refracts && !highContrast
      ) {
        // The copy placed where it was taken from in the layer, as the shader's content: one shader per copy, the two
        // copies taking turns, made again only when one is.
        val content = contentFor(source)
        place.setTranslate(frontAt.left.toFloat(), frontAt.top.toFloat())
        content.setLocalMatrix(place)
        glass.setInputShader("content", content)
        shapes[0] = shape.left
        shapes[1] = shape.top
        shapes[2] = shape.right
        shapes[3] = shape.bottom
        glass.setFloatUniform("shapes", shapes)
        glass.setFloatUniform("radius", shape.height() / 2)
        paint.shader = glass
        canvas.drawRect(0f, 0f, width.toFloat(), height.toFloat(), paint)
        return
      }
      // A plain magnifier: the copy at iOS's zoom in the capsule, a hairline round it.
      canvas.save()
      canvas.clipPath(clip)
      canvas.drawColor(Color.WHITE)
      val zoom = 1.23f
      canvas.translate(width / 2f, height / 2f)
      canvas.scale(zoom, zoom)
      canvas.translate(-width / 2f + frontAt.left, -height / 2f + frontAt.top)
      canvas.drawBitmap(source, 0f, 0f, plain)
      canvas.restore()
      canvas.drawPath(clip, rim)
    }
  }
}
