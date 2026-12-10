package com.github.zyfun

import android.content.pm.ApplicationInfo
import android.content.res.Resources
import android.os.Bundle
import android.util.Log
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.OnBackPressedCallback
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.getcapacitor.BridgeActivity
import java.lang.reflect.Method

/**
 * Starts the embedded Node.js backend before/independently of the WebView.
 *
 * The capacitor-nodejs plugin keeps its engine handle (`implementation`)
 * private and its start API is only exposed through a JS plugin call, so
 * the shell reaches it via reflection against the pinned plugin version
 * (v1.0.0-beta.10). Native startup keeps the backend alive even when the
 * WebView misbehaves, and lets Kotlin inject the launch env the backend
 * shims expect (ZYFUN_FILES_DIR / ZYFUN_LOCALE) — plugin `startMode` stays
 * `manual` so the plugin never auto-starts a second, env-less engine.
 */
class MainActivity : BridgeActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Debug builds only: expose the WebView for chrome://inspect so the
        // mobile DOM can be inspected over adb.
        if (applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0) {
            WebView.setWebContentsDebuggingEnabled(true)
        }
        startEmbeddedNode()
        setupBackNavigation()
        setupNativeBridge()
    }

    /**
     * Tiny JS-accessible bridge for player chrome the WebView cannot reach:
     * the HTML5 fullscreen API only spans the WebView viewport, so hiding
     * the system bars (real fullscreen) must happen on the native side.
     * Called from the renderer when the player enters/exits fullscreen.
     */
    private fun setupNativeBridge() {
        val controller = WindowInsetsControllerCompat(window, window.decorView)

        val nativeBridge = object : Any() {
            @JavascriptInterface
            fun setImmersive(enable: Boolean) {
                runOnUiThread {
                    if (enable) {
                        controller.hide(WindowInsetsCompat.Type.systemBars())
                        controller.systemBarsBehavior =
                            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
                    } else {
                        controller.show(WindowInsetsCompat.Type.systemBars())
                    }
                }
            }
        }

        this.bridge.webView.addJavascriptInterface(nativeBridge, "zyfunNative")
    }

    /**
     * The gesture back button walks the WebView history first: the SPA keeps
     * its pages in that history, and the renderer preserves their state via
     * keep-alive, so back means "previous page". Only at the first entry
     * (nothing left to go back to) does it leave the app.
     */
    private fun setupBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                val webView = bridge.webView
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    finish()
                }
            }
        })
    }

    private fun startEmbeddedNode() {
        // Process-level guard: on activity recreation (config change not
        // covered by the manifest `configChanges` list) the plugin instance
        // is rebuilt and would happily start a second engine.
        if (started) return
        started = true

        try {
            val plugin = bridge.getPlugin("CapacitorNodeJS").instance
            val implField = plugin.javaClass.getDeclaredField("implementation")
            implField.isAccessible = true
            val impl = implField.get(plugin)

            val startEngine: Method = impl.javaClass.getDeclaredMethod(
                "startEngine",
                com.getcapacitor.PluginCall::class.java,
                String::class.java,
                String::class.java,
                Array<String>::class.java,
                Map::class.java,
            )
            startEngine.isAccessible = true

            val env = mapOf(
                // Backend base dir (path shim) and device locale (AppLocale shim).
                "ZYFUN_FILES_DIR" to filesDir.absolutePath,
                "ZYFUN_LOCALE" to Resources.getSystem().configuration.locales[0].toLanguageTag(),
            )

            // call=null: the plugin only uses it to resolve/reject a JS
            // PluginCall and falls back to logcat logging.
            startEngine.invoke(impl, null, "nodejs", null, emptyArray<String>(), env)
            Log.i(TAG, "embedded Node engine start requested")
        } catch (error: Exception) {
            started = false
            Log.e(TAG, "failed to start the embedded Node engine", error)
        }
    }

    companion object {
        private const val TAG = "zyfun"
        private var started = false
    }
}
