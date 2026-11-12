package expo.modules.lucent

import java.lang.ref.WeakReference

internal object GlassRegistry {
  const val DEFAULT_GROUP = "default"

  private val backdrops = HashMap<String, WeakReference<GlassBackdropView>>()

  fun register(group: String, view: GlassBackdropView) {
    backdrops[group] = WeakReference(view)
  }

  fun unregister(group: String, view: GlassBackdropView) {
    if (backdrops[group]?.get() === view) {
      backdrops.remove(group)
    }
  }

  fun backdrop(group: String): GlassBackdropView? = backdrops[group]?.get()

  // Where each backdrop's raised layers draw, when somewhere other than in it (GlassLayerView).
  private val layers = HashMap<String, WeakReference<GlassLayerView>>()

  fun registerLayer(group: String, view: GlassLayerView) {
    layers[group] = WeakReference(view)
  }

  fun unregisterLayer(group: String, view: GlassLayerView) {
    if (layers[group]?.get() === view) layers.remove(group)
  }

  fun layer(group: String): GlassLayerView? = layers[group]?.get()?.takeIf { it.isAttachedToWindow }
}
