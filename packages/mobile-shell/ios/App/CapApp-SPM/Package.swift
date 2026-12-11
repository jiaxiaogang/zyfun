// swift-tools-version: 5.9
import PackageDescription

// DO NOT MODIFY THIS FILE - managed by Capacitor CLI commands
let package = Package(
    name: "CapApp-SPM",
    platforms: [.iOS(.v15)],
    products: [
        .library(
            name: "CapApp-SPM",
            targets: ["CapApp-SPM"])
    ],
    dependencies: [
        .package(url: "https://github.com/ionic-team/capacitor-swift-pm.git", exact: "8.6.3"),
        .package(name: "CapacitorScreenOrientation", path: "../../../../../node_modules/.pnpm/@capacitor+screen-orientation@8.0.2_@capacitor+core@8.6.3/node_modules/@capacitor/screen-orientation")
    ],
    targets: [
        .target(
            name: "CapApp-SPM",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-swift-pm"),
                .product(name: "Cordova", package: "capacitor-swift-pm"),
                .product(name: "CapacitorScreenOrientation", package: "CapacitorScreenOrientation"),
                // [zyfun patch] digidem nodejs-mobile runtime (v24, full flavor)
                .target(name: "NodeMobile")
            ]
        ),
        // [zyfun patch] binary target materialized by scripts/patch-runtime.mjs
        .binaryTarget(name: "NodeMobile", path: "NodeMobile.xcframework")
    ]
)
