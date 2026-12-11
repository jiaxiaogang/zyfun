import Capacitor

/**
 * Engine-start hook. Capacitor instantiates plugins listed in
 * capacitor.config.json's packageClassList via NSClassFromString and calls
 * load() when the bridge initializes — the iOS counterpart of Android's
 * native MainActivity start (the config already carries
 * `CapacitorNodeJS: { startMode: 'manual' }` for the Android plugin, whose
 * JS API is never used on either platform).
 */
@objc(NodeJSPlugin)
public class NodeJSPlugin: CAPPlugin {
    override public func load() {
        print("[NodeJSPlugin] load() called by bridge")
        ZyfunNodeRunner.start()
    }
}
