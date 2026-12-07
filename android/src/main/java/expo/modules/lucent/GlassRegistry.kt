package expo.modules.lucent

import java.lang.ref.WeakReference

internal object GlassRegistry {
  const val DEFAULT_GROUP = "default"

  // Every backdrop attached in a group, latest last: glass drawn outside a backdrop (a tab bar beside its screens) sees
  // the latest, and the one before it again once that's gone (a GlassBackdrop in a screen, then the navigator's).
  private val backdrops = HashMap<String, ArrayList<WeakReference<GlassBackdropView>>>()

  fun register(group: String, view: GlassBackdropView) {
    val list = backdrops.getOrPut(group) { ArrayList() }
    list.removeAll { it.get() == null || it.get() === view }
    list.add(WeakReference(view))
  }

  fun unregister(group: String, view: GlassBackdropView) {
    val list = backdrops[group] ?: return
    list.removeAll { it.get() == null || it.get() === view }
    if (list.isEmpty()) backdrops.remove(group)
  }

  fun backdrop(group: String): GlassBackdropView? = backdrops[group]?.lastOrNull { it.get() != null }?.get()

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
