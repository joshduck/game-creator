# Using the motion engine from iOS

The browser runs Rust through WebAssembly. A native host can link the same authored-level motion code as a C library. It handles stepping at 60 Hz, horizontal or free movement, platforms, walls, jump buffering and patrols. Rendering, project editing, object rules, messages and the Python host still live in the web application.

Run `npm run native` on Linux to link the C harness and test the ABI. Run `npm run ios` with rustup to cross-compile static archives for iOS devices and Apple silicon simulators. The build checks each archive for the exported movement function. With Xcode installed the same command also creates an XCFramework in target. The CI artifact contains the header, module map and archives.

| Target    | Archive                                                 |
| --------- | ------------------------------------------------------- |
| Device    | target/aarch64-apple-ios/release/libstudio_engine.a     |
| Simulator | target/aarch64-apple-ios-sim/release/libstudio_engine.a |

In Xcode, link the XCFramework without embedding it and import GameStudio. Use a single thread for one active scene. Spawn resets that thread's terrain and motion. For tall maps call studio_world_height after spawning. Pass column and row separately to studio_tile_at. The original studio_tile encoding is supported for one-screen-tall levels. The second argument makes a tile solid on all sides. Other tiles support landing from above.

```swift
import GameStudio

@MainActor
func beginLevel() {
    studio_spawn(40, 80, 384)
    studio_tile(2 * 16 + 10, false)
}

@MainActor
func step(right: Bool, jumpPressed: Bool) -> (Double, Double) {
    let state = studio_advance(right ? 1 : 0, 0, jumpPressed, 120, 330, false)!
    return (state[0], state[1])
}
```

Copy the five numbers before the next tick. The pointer belongs to Rust. Only pass a jump press on the first step of a gesture. Call once per fixed simulation step and interpolate drawing separately.

The Linux build produces libraries. Signing, packaging, simulator/device testing and publishing an iOS application require an Apple host and a separate app target. The supported iPad application today is the installable web editor.
