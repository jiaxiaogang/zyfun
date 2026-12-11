import Foundation
import NodeMobile

/**
 * Embedded Node.js engine starter — the iOS counterpart of Android's
 * MainActivity.startEmbeddedNode(). The engine is started natively, never
 * via a plugin JS API call, so it survives WebView failures and can inject
 * environment before Node bootstrap (digidem nodejs-mobile EMBEDDING.md:
 * env vars are read once during process init — setting them from JS after
 * boot does nothing).
 *
 * Lives in CapApp-SPM because that target already depends on both Capacitor
 * and the NodeMobile binary target; the app target needs no pbxproj surgery.
 */
@objc(ZyfunNodeRunner)
public final class ZyfunNodeRunner: NSObject {
    /// The engine can only start once per process — the Capacitor bridge may
    /// rebuild its plugins (webView recreation), same guard as Android.
    private static var started = false

    /// Queue node_start runs on. The call blocks the calling thread forever
    /// (it IS the event loop), so it must never touch a UI queue.
    private static let engineQueue = DispatchQueue(label: "com.github.zyfun.node", qos: .userInitiated)

    /// @objc-exposed so the app target (AppDelegate) can reach this without a
    /// module import: NSClassFromString("ZyfunNodeRunner") + perform("start").
    @objc public static func start() {
        print("[NodeRunner] start requested, already started: \(started)")
        guard !started else {
            return
        }
        started = true

        engineQueue.async {
            let fm = FileManager.default

            // Application Support does not exist by default on iOS (digidem
            // EMBEDDING.md) — create the persistent root for ZYFUN_FILES_DIR.
            let appSupport = fm.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            let filesDir = appSupport.appendingPathComponent("zyfun", isDirectory: true)
            try? fm.createDirectory(at: filesDir, withIntermediateDirectories: true)

            // First run: unpack the node project from the bundle (cap sync
            // copies www/nodejs into bundle resources). An existing project
            // is kept as-is — scripts/push-node-ios.mjs overwrites it in
            // place for fast debug iteration, mirroring the Android
            // [zyfun patch] skip-if-present semantics.
            let projectDir = filesDir.appendingPathComponent("nodejs", isDirectory: true)
            if !fm.fileExists(atPath: projectDir.appendingPathComponent("package.json").path) {
                // cap sync copies www/ into the bundle's public/ folder
                // (Capacitor's asset root), so the project may live at either
                // App.app/public/nodejs or — for manually added resources —
                // App.app/nodejs.
                let resourceURL = Bundle.main.resourceURL
                let candidates = [
                    resourceURL?.appendingPathComponent("public/nodejs", isDirectory: true),
                    resourceURL?.appendingPathComponent("nodejs", isDirectory: true),
                ]
                let bundled = candidates
                    .compactMap { $0 }
                    .first { fm.fileExists(atPath: $0.path) }
                if let bundled {
                    do {
                        try? fm.removeItem(at: projectDir)
                        try fm.copyItem(at: bundled, to: projectDir)
                        print("[NodeRunner] node project copied to \(projectDir.path)")
                    } catch {
                        print("[NodeRunner] failed to copy node project: \(error)")
                    }
                } else {
                    print("[NodeRunner] no bundled nodejs project found in app bundle")
                }
            }

            // Environment the backend shims consume: FILES_DIR locates data
            // (src/shims/path.ts), LOCALE feeds i18n (src/shims/appLocale.ts),
            // ENTRY lets the matrix run target poc/main.mjs instead of the
            // production server (simctl launch passes SIMCTL_CHILD_* vars).
            setenv("ZYFUN_FILES_DIR", filesDir.path, 1)
            setenv("ZYFUN_LOCALE", Locale.preferredLanguages.first ?? "zh-CN", 1)
            let entry =
                ProcessInfo.processInfo.environment["ZYFUN_ENTRY"]
                ?? projectDir.appendingPathComponent("dist/main.mjs").path

            if fm.changeCurrentDirectoryPath(projectDir.path) == false {
                print("[NodeRunner] chdir \(projectDir.path) failed — continuing with bundle cwd")
            }

            // node_start(int argc, char* argv[]): argv[0] is the program
            // name, argv[1] the entry script. strdup'ed strings are kept for
            // the lifetime of the node process — never freed on purpose.
            let entryPath = entry
            var argv: [UnsafeMutablePointer<CChar>?] = [strdup("node"), strdup(entryPath), nil]
            print("[NodeRunner] starting embedded node, entry: \(entryPath)")
            _ = node_start(Int32(argv.count - 1), &argv)
            print("[NodeRunner] node_start returned — engine exited")
        }
    }
}
