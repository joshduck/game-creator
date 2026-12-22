# Sunny Meadow performance experiment

This scene tests the cost of a large level separately from the number of things moving on screen. The cat, stars, landscape and butterflies are original pixel artwork drawn in src/scene.ts. A 384 × 216 Canvas 2D surface draws cached parallax layers. Rust runs fixed 60 Hz steps with up to five catch-up steps. One typed array carries a header and the visible draw list per rendered frame.

The ordered index is specific to a horizontal level. Binary searches narrow collection, collision and rendering to a local window. The 100k setting has 100,000 resident placements across 2.4 million logical pixels. These are static ledges, flowers and collectible stars. The butterflies add 400 moving sprites to the camera window. Neither test measures 100,000 active scripts or physics bodies. These presets are experiments, not editor limits.

## Compare devices

- Record the build, device, OS, browser, power mode and orientation. Open the preview in landscape. Check the cat responds to simultaneous movement and jump.
- Select 100, let the level settle, hold right and note the frame rate and p95 after ten seconds. Repeat at 100k. Drag the position slider to the far right to inspect the map boundary. Switch on butterflies and repeat. Changing a preset restarts the experiment.
- Repeat several times and note stalls, resets, input delay and heat. The panel shows requestAnimationFrame intervals across the most recent 120 samples and updates five times a second. Its plot covers roughly eight seconds. A lower p95 is better. A 60 Hz display has about 16.7 ms between frames. This timing includes browser scheduling and does not measure the cost of the simulation alone.
- Objects drawn counts the submitted placements including a small overscan margin plus butterflies, excluding the player and cached backgrounds. Pausing freezes the canvas. Restart clears the score and camera while keeping test settings.

Keep the tablet results separate from desktop and simulated touch runs. Before committing to an engine architecture, also measure Python event throughput, restart cost, real asset memory and a dense level with collisions.
