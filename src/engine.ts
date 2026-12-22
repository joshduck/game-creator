import binary from "../target/wasm32-unknown-unknown/release/studio_engine.wasm?url";
import { painter } from "./scene";

type Simulation = {
  memory: WebAssembly.Memory;
  reset(count: number, crowded: boolean): void;
  tick(direction: number, jump: boolean): void;
  seek(progress: number): void;
  frame(): number;
  length(): number;
};

export type Stats = { fps: number; p95: number; visible: number; stars: number; position: number };
export type Key = "left" | "right" | "jump";

export async function loadEngine() {
  const { instance } = await WebAssembly.instantiateStreaming(fetch(binary));
  return instance.exports as unknown as Simulation;
}

export function play(
  engine: Simulation,
  canvas: HTMLCanvasElement,
  report: (stats: Stats) => void,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("Canvas unavailable");
  const draw = painter(ctx);
  const keys = new Set<Key>();
  let jump = false;
  let paused = false;
  let id = 0;
  let last = 0;
  let elapsed = 0;
  const samples: number[] = [];
  const step = 1000 / 60;
  function clearInput() {
    keys.clear();
    jump = false;
    last = 0;
    elapsed = 0;
    samples.length = 0;
  }
  function input(key: Key, pressed: boolean) {
    if (pressed) {
      if (key === "jump" && !keys.has(key)) jump = true;
      keys.add(key);
    } else keys.delete(key);
  }
  function paint(update: boolean) {
    const ptr = engine.frame();
    const snapshot = new Int32Array(engine.memory.buffer, ptr, engine.length());
    draw(snapshot, keys.has("left") !== keys.has("right"));
    if (!update) return;
    const sorted = [...samples].sort((a, b) => a - b);
    const duration = samples.reduce((a, b) => a + b, 0);
    report({
      fps: duration ? Math.round((1000 * samples.length) / duration) : 0,
      p95: sorted[Math.ceil(sorted.length * 0.95) - 1] ?? 0,
      visible: (snapshot.length - 7) / 3,
      stars: snapshot[4] ?? 0,
      position: Math.max(
        0,
        Math.min(1, ((snapshot[0] ?? 0) + (snapshot[1] ?? 0) - 48) / ((snapshot[5] ?? 384) - 64)),
      ),
    });
  }
  function loop(time: number) {
    const dt = last ? time - last : 0;
    last = time;
    if (dt > 0) samples.push(dt);
    if (samples.length > 120) samples.shift();
    elapsed = Math.min(elapsed + dt, step * 5);
    while (elapsed >= step) {
      engine.tick(Number(keys.has("right")) - Number(keys.has("left")), jump);
      jump = false;
      elapsed -= step;
    }
    paint(Math.floor((time - dt) / 200) !== Math.floor(time / 200));
    id = requestAnimationFrame(loop);
  }
  function pause(value: boolean) {
    paused = value;
    cancelAnimationFrame(id);
    clearInput();
    if (!paused) id = requestAnimationFrame(loop);
  }
  function reset(count: number, crowded: boolean) {
    clearInput();
    engine.reset(count, crowded);
    paint(true);
    pause(false);
  }
  function seek(fraction: number) {
    engine.seek(fraction);
    paint(true);
  }
  function handle(event: KeyboardEvent) {
    const bindings: Record<string, Key> = {
      ArrowLeft: "left",
      ArrowRight: "right",
      Space: "jump",
      ArrowUp: "jump",
      KeyA: "left",
      KeyD: "right",
      KeyW: "jump",
    };
    const key = bindings[event.code];
    if (key && event.type === "keyup") {
      input(key, false);
      return;
    }
    if (
      !key ||
      (event.type === "keydown" && document.querySelector("dialog[open]")) ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      paused ||
      (event.target instanceof HTMLInputElement &&
        (event.target.type === "range" || event.code === "Space"))
    )
      return;
    if (event.code === "Space" && event.target instanceof HTMLButtonElement) return;
    event.preventDefault();
    input(key, true);
  }
  window.addEventListener("keydown", handle);
  window.addEventListener("keyup", handle);
  window.addEventListener("blur", clearInput);
  document.addEventListener("visibilitychange", clearInput);
  return {
    input,
    reset,
    pause,
    seek,
    dispose() {
      pause(true);
      window.removeEventListener("keydown", handle);
      window.removeEventListener("keyup", handle);
      window.removeEventListener("blur", clearInput);
      document.removeEventListener("visibilitychange", clearInput);
    },
  };
}
