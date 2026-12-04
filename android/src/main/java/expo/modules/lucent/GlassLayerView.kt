package expo.modules.lucent

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Canvas
import android.graphics.Matrix
import android.graphics.RenderNode
import android.os.Build
import android.view.View
import android.view.ViewGroup
import expo.modules.kotlin.AppContext
import com.facebook.react.uimanager.PointerEvents
import com.facebook.react.uimanager.ReactPointerEventsView
import expo.modules.kotlin.views.ExpoView

/**
 * Draws a backdrop's raised layers (lifted glass with a `liftLayer` above 0, such as a sheet and its dimming) where it
 * sits in the tree instead of in the backdrop: laid over views drawn after the backdrop (the tab bar), it puts a sheet
 * over them, as iOS presents a sheet over everything. Touches pass through it.
 */
class GlassLayerView(context: Context, appContext: AppContext) :
  ExpoView(context, appContext), ReactPointerEventsView {
  // It only draws: touches go to the views under it (React's views read this; an Expo view doesn't on its own).
  override var pointerEvents: PointerEvents = PointerEvents.NONE

  private val toGlobal = Matrix()
  private val toSelf = Matrix()
  private val toBackdrop = Matrix()
  private val siblingMatrix = Matrix()
  // What's drawn between the backdrop and this view (the tab bar), for the raised glass to see under it. Glass refers
  // to it while the backdrop records, ahead of this view in the frame; it's recorded here, before the frame renders.
  private val below: RenderNode? =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) RenderNode("LucentGlassLayerBelow") else null

  init {
    setWillNotDraw(false)
    clipChildren = false
    clipToPadding = false
  }

  var group: String = GlassRegistry.DEFAULT_GROUP
    set(value) {
      if (value == field) return
      GlassRegistry.unregisterLayer(field, this)
      field = value
      if (isAttachedToWindow) GlassRegistry.registerLayer(value, this)
      GlassRegistry.backdrop(value)?.invalidate()
    }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    GlassRegistry.registerLayer(group, this)
    GlassRegistry.backdrop(group)?.invalidate()
  }

  override fun onDetachedFromWindow() {
    GlassRegistry.unregisterLayer(group, this)
    GlassRegistry.backdrop(group)?.invalidate()
    super.onDetachedFromWindow()
  }

  /** Draws what's between the backdrop and this view, in the backdrop's coordinates. */
  internal fun drawBelow(canvas: Canvas, backdrop: GlassBackdropView) {
    val node = below ?: return
    toBackdrop.reset()
    transformMatrixToGlobal(toBackdrop)
    toGlobal.reset()
    backdrop.transformMatrixToGlobal(toGlobal)
    toGlobal.invert(toGlobal)
    toBackdrop.postConcat(toGlobal)
    canvas.save()
    canvas.concat(toBackdrop)
    canvas.drawRenderNode(node)
    canvas.restore()
  }

  private fun recordBelow(backdrop: GlassBackdropView) {
    val node = below ?: return
    val parent = parent as? ViewGroup ?: return
    node.setPosition(0, 0, width, height)
    val out = node.beginRecording(width, height)
    try {
      if (!backdrop.hasLayers) return
      for (i in 0 until parent.indexOfChild(this)) {
        val sibling = parent.getChildAt(i)
        if (sibling.visibility != VISIBLE || sibling.alpha <= 0f || holds(sibling, backdrop)) continue
        out.save()
        out.translate((sibling.left - left).toFloat(), (sibling.top - top).toFloat())
        siblingMatrix.set(sibling.matrix)
        if (!siblingMatrix.isIdentity) out.concat(siblingMatrix)
        if (sibling.alpha < 1f) out.saveLayerAlpha(0f, 0f, sibling.width.toFloat(), sibling.height.toFloat(), (sibling.alpha * 255).toInt())
        sibling.draw(out)
        out.restore()
      }
    } finally {
      node.endRecording()
    }
  }

  // Whether `view` is the backdrop or holds it: that's drawn already.
  private fun holds(view: View, backdrop: View): Boolean {
    var at: View? = backdrop
    while (at != null) {
      if (at === view) return true
      at = at.parent as? View
    }
    return false
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    val backdrop = GlassRegistry.backdrop(group) ?: return
    recordBelow(backdrop)
    toGlobal.reset()
    backdrop.transformMatrixToGlobal(toGlobal)
    toSelf.reset()
    transformMatrixToGlobal(toSelf)
    toSelf.invert(toSelf)
    toSelf.preConcat(toGlobal)
    canvas.save()
    canvas.concat(toSelf)
    backdrop.drawLayers(canvas)
    canvas.restore()
  }

  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) = Unit

  @SuppressLint("MissingSuperCall")
  override fun requestLayout() = Unit
}
