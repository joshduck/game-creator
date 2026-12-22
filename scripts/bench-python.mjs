import { readFileSync } from "node:fs";
import { loadMicroPython } from "@micropython/micropython-webassembly-pyscript";

const mp = await loadMicroPython({ heapsize: 4194304 });
mp.runPython(readFileSync(process.argv[2] ?? "src/python/events.py", "utf8"));
const run = mp.globals.get("run_frame");
for (const [objects, listening] of [
  [400, 4],
  [400, 400],
]) {
  const rows = [
    ["g", "Game", { score: 1 }, 'def on_update():\n    level.broadcast("pulse", 4)', "Game"],
    ["l", "Level", {}, "", "Level"],
  ];
  const packet = { game: "g", level: "l", player: "", records: rows, events: [] };
  const script = "def on_pulse(value):\n    pass";
  const first = JSON.parse(
    run(
      JSON.stringify({
        ...packet,
        init: true,
        records: [
          ...rows,
          ...Array.from({ length: objects }, (_, i) => [
            String(i),
            "Cat",
            {},
            i < listening ? script : "def on_tap():\n    pass",
            "Still",
          ]),
        ],
      }),
    ),
  );
  if (typeof first === "string") throw Error(first);
  const tick = JSON.stringify({ ...packet, tick: true });
  const times = [];
  for (let i = 0; i < 135; i++) {
    const start = performance.now();
    const result = JSON.parse(run(tick));
    if (typeof result === "string" || result[2] !== listening)
      throw Error(JSON.stringify(result).slice(0, 200));
    if (i >= 15) times.push(performance.now() - start);
  }
  times.sort((a, b) => a - b);
  console.log({ objects, listening, medianMs: times[59], p95Ms: times[113] });
}
