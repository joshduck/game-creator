# Sunny Meadow performance experiment

This scene tests the cost of a large level separately from the number of things moving on screen. The cat, stars, landscape and butterflies are original pixel artwork drawn in src/scene.ts. A 384 × 216 Canvas 2D surface draws cached parallax layers. Rust runs fixed 60 Hz steps with up to five catch-up steps. One typed array carries a header and the visible draw list per rendered frame.

The ordered index is specific to a horizontal level. Binary searches narrow collection, collision and rendering to a local window. The 100k setting has 100,000 resident placements across 2.4 million logical pixels. These are static ledges, flowers and collectible stars. The butterflies add 400 moving sprites to the camera window. Neither test measures 100,000 active scripts or physics bodies. These presets are experiments, not editor limits.

## Compare devices

- Record the build, device, OS, browser, power mode and orientation. Open the preview in landscape. Check the cat responds to simultaneous movement and jump.
- Select 100, let the level settle, hold right and note the frame rate and p95 after ten seconds. Repeat at 100k. Drag the position slider to the far right to inspect the map boundary. Switch on butterflies and repeat. Changing a preset restarts the experiment.
- Repeat several times and note stalls, resets, input delay and heat. The panel shows requestAnimationFrame intervals across the most recent 120 samples and updates five times a second. Its plot covers roughly eight seconds. A lower p95 is better. A 60 Hz display has about 16.7 ms between frames. This timing includes browser scheduling and does not measure the cost of the simulation alone.
- Objects drawn counts the submitted placements including a small overscan margin plus butterflies, excluding the player and cached backgrounds. Pausing freezes the canvas. Restart clears the score and camera while keeping test settings.

Keep the tablet results separate from desktop and simulated touch runs. Before committing to an engine architecture, also measure Python event throughput, restart cost, real asset memory and a dense level with collisions.

## Python message dispatch

Run `node scripts/bench-python.mjs` on a quiet machine. An optional file argument selects a different version of events.py for comparison. The benchmark exercises the same 4 MiB MicroPython WebAssembly heap as the player with 400 scripted objects, four or 400 empty listeners, one broadcast per step and 120 measured steps after 15 warmups. Times include parsing and serializing the event packet. Browser scheduling, worker transfers, user script work and rendering are separate costs.

On a shared AMD EPYC 9V74 cloud machine running Node 24.22.3, three alternating runs against the code before indexing listeners and the revised code gave the following median of each run’s p95 values.

| Listening objects | Before  | Indexed and batched |
| ----------------- | ------- | ------------------- |
| 4                 | 2.76 ms | 0.66 ms             |
| 400               | 5.79 ms | 4.06 ms             |

Individual runs varied, including a 4.88 ms p95 for four listeners after indexing. Repeat on the intended iPad before making frame budget assumptions.

### Display rate and simulation steps

The player draws once per browser animation frame. Movement, timers, held keys and Python updates share a 60 Hz simulation. When two steps are due and the first needs Python, the bridge resumes the remaining step on its reply. Replies never add time. At most five steps can accumulate. Hiding the page clears input and pending time. A device that cannot finish the work in time can still slow down.

For a timing check, choose Player - Platform at speed 120 and move right on an empty floor. Expect about 120 pixels in one second on either a 30 or 60 Hz display. Compare a built-in player and one converted to Python. Repeat with Low Power Mode on the target iPad. The automated test provides simulated frame times and cannot confirm physical display policy.
