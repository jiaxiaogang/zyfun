package com.github.zyfun

import android.content.pm.ApplicationInfo
import android.content.res.Resources
import android.graphics.Color
import android.os.Bundle
import android.util.Base64
import android.util.Log
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.graphics.Insets
import androidx.core.view.ViewCompat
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

    // Payload of the save in flight — SAF hands back only the uri, so the
    // bytes wait here between the JS call and the launcher result. Touched
    // on the UI thread only.
    private var pendingSaveBytes: ByteArray? = null

    // Immersive state shared with the insets listener installed in
    // [setupNativeBridge]. UI-thread only (set from setImmersive's
    // runOnUiThread, read on inset dispatches).
    private var immersive = false

    /**
     * SAF "save as" for data export: the WebView cannot offer a save
     * location picker (no Electron dialog, no File System Access API), so
     * the renderer hands the payload to the [setupNativeBridge] bridge and
     * the system create-document flow picks the destination. The result —
     * or a cancelled dialog — is delivered back through the fixed
     * window.__zyfunSaveDone JS callback.
     */
    private val saveFileLauncher =
        registerForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { uri ->
            val bytes = pendingSaveBytes
            pendingSaveBytes = null

            if (uri == null || bytes == null) {
                notifySaveResult(false)
                return@registerForActivityResult
            }

            val ok = try {
                contentResolver.openOutputStream(uri)?.use { it.write(bytes) } != null
            } catch (error: Exception) {
                Log.e(TAG, "failed to write the exported file", error)
                false
            }
            notifySaveResult(ok)
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Debug builds only: expose the WebView for chrome://inspect so the
        // mobile DOM can be inspected over adb.
        if (applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0) {
            WebView.setWebContentsDebuggingEnabled(true)
        }
        // Mobile boots dark; the renderer flips this once it resolves the
        // user's persisted theme choice (installMobileBridge runs pre-mount).
        applySystemBarTheme(isDark = true)
        startEmbeddedNode()
        setupBackNavigation()
        setupNativeBridge()
    }

    /**
     * Paint the window strips behind the status and navigation bars to match
     * the app chrome and tint their icons for contrast. The WebView's
     * theme-mode attribute cannot reach the native window, so the renderer
     * forwards its resolved theme through the [setupNativeBridge] bridge.
     *
     * On Android 15+ (edge-to-edge enforcement) the bar color setters are
     * ignored — the decor background and the appearance flags still apply,
     * so set both to cover every API level.
     */
    private fun applySystemBarTheme(isDark: Boolean) {
        val barColor = Color.parseColor(if (isDark) "#181818" else "#EEEEEE")
        window.statusBarColor = barColor
        window.navigationBarColor = barColor
        window.navigationBarDividerColor = barColor
        window.decorView.setBackgroundColor(barColor)

        val controller = WindowInsetsControllerCompat(window, window.decorView)
        controller.isAppearanceLightStatusBars = !isDark
        controller.isAppearanceLightNavigationBars = !isDark
    }

    /**
     * Tiny JS-accessible bridge for player chrome the WebView cannot reach:
     * the HTML5 fullscreen API only spans the WebView viewport, so hiding
     * the system bars (real fullscreen) must happen on the native side.
     * Called from the renderer when the player enters/exits fullscreen.
     */
    private fun setupNativeBridge() {
        val controller = WindowInsetsControllerCompat(window, window.decorView)

        // Take the decor insets listener over from Capacitor's SystemBars
        // plugin: its no-native-padding passthrough is gated on WebView >=
        // 140, and devices stuck below that (this app targets them) keep the
        // WebView padded by status-bar/cutout insets — after hiding the bars
        // the cutout inset survives and leaves a themed-background strip
        // above fullscreen video. Normal mode below copies the plugin's
        // padding verbatim so the regular UI is pixel-identical; immersive
        // mode drops all padding so the picture spans the whole screen.
        // Installed after super.onCreate, which is where the plugin loads
        // and registers its own listener — ours replaces it (one listener
        // per view), and the plugin never reinstalls it.
        ViewCompat.setOnApplyWindowInsetsListener(window.decorView) { v, insets ->
            if (immersive) {
                v.setPadding(0, 0, 0, 0)
            } else {
                val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
                val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
                val adjustNothing =
                    (window.attributes.softInputMode and WindowManager.LayoutParams.SOFT_INPUT_MASK_ADJUST) ==
                        WindowManager.LayoutParams.SOFT_INPUT_ADJUST_NOTHING
                val keyboardVisible = !adjustNothing && insets.isVisible(WindowInsetsCompat.Type.ime())
                v.setPadding(bars.left, bars.top, bars.right, if (keyboardVisible) ime.bottom else bars.bottom)
            }
            // Always hand the WebView zeroed systemBars/cutout insets: the
            // padding above already clears them, and Chromium that receives
            // real insets would shrink its viewport for them too
            // (double-avoidance).
            WindowInsetsCompat.Builder(insets)
                .setInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout(), Insets.NONE)
                .build()
        }

        val nativeBridge = object : Any() {
            // Day/night counterpart of the player chrome: keep the system
            // bars in sync with the WebView's resolved theme.
            @JavascriptInterface
            fun setThemeMode(isDark: Boolean) {
                runOnUiThread { applySystemBarTheme(isDark) }
            }

            @JavascriptInterface
            fun setImmersive(enable: Boolean) {
                runOnUiThread {
                    // Set the flag before (un)hiding: the bar animation
                    // re-dispatches insets, and the listener above must
                    // already see the new mode when that lands.
                    immersive = enable
                    if (enable) {
                        controller.hide(WindowInsetsCompat.Type.systemBars())
                        controller.systemBarsBehavior =
                            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
                    } else {
                        controller.show(WindowInsetsCompat.Type.systemBars())
                    }
                }
            }

            // Data export counterpart of setImmersive's player chrome: the
            // Electron save dialog behind FILE_SELECT_FILE_WRITE does not
            // exist on Android, so the export flow ships the JSON payload
            // here and SAF's create-document picker chooses the target.
            @JavascriptInterface
            fun saveFile(name: String, base64: String) {
                runOnUiThread {
                    val bytes = try {
                        Base64.decode(base64, Base64.DEFAULT)
                    } catch (error: IllegalArgumentException) {
                        Log.e(TAG, "invalid base64 payload for saveFile", error)
                        notifySaveResult(false)
                        return@runOnUiThread
                    }

                    pendingSaveBytes = bytes
                    try {
                        saveFileLauncher.launch(name)
                    } catch (error: Exception) {
                        Log.e(TAG, "failed to launch the save dialog", error)
                        pendingSaveBytes = null
                        notifySaveResult(false)
                    }
                }
            }
        }

        this.bridge.webView.addJavascriptInterface(nativeBridge, "zyfunNative")
    }

    private fun notifySaveResult(ok: Boolean) {
        runOnUiThread {
            bridge.webView.evaluateJavascript("window.__zyfunSaveDone && window.__zyfunSaveDone($ok)", null)
        }
    }

    /**
     * The gesture back button first leaves HTML5 fullscreen (the player's
     * standard Fullscreen API span), then walks the WebView history: the SPA
     * keeps its pages in that history, and the renderer preserves their state
     * via keep-alive, so back means "previous page". Only at the first entry
     * (nothing left to go back to) does it leave the app.
     *
     * The router runs in hash mode and navigates with pushState — same-
     * document entries that WebView.canGoBack() does not see, so ask the
     * SPA's history state instead (vue-router records a numeric position).
     * The probe returns a number (evaluateJavascript hands numbers back as
     * bare JSON): 1 = exited fullscreen, 2 = went back in history, 0 = exit.
     */
    private fun setupBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                val webView = bridge.webView
                webView.evaluateJavascript(
                    "(function(){var d=document;" +
                        "var fe=d.fullscreenElement||d.webkitFullscreenElement;" +
                        "if(fe){var exit=d.exitFullscreen||d.webkitExitFullscreen;" +
                        "if(exit){try{exit.call(d);}catch(e){}}return 1;}" +
                        "var s=window.history.state;" +
                        "return (s&&typeof s.position==='number'&&s.position>0)?2:0;})()",
                ) { result ->
                    when (result) {
                        "1" -> Unit // ArtPlayer's fullscreen event restores bars/orientation.
                        "2" -> webView.evaluateJavascript("window.history.back()", null)
                        else -> finish()
                    }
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
