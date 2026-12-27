// swift-tools-version:5.9
import PackageDescription
let package = Package(
    name: "SGCore",
    targets: [
        .target(name: "SGCore"),
        .testTarget(name: "SGCoreTests", dependencies: ["SGCore"]),
    ]
)
