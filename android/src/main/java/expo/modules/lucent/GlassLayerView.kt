package expo.modules.lucent

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Canvas
import android.graphics.Matrix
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

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    val backdrop = GlassRegistry.backdrop(group) ?: return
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
