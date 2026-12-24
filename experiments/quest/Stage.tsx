import { useEffect, useRef, useState } from "react";
import { image, scenery, terrain } from "../../src/editor/art";
import { cell, fresh } from "../../src/editor/model";
import { Sandbox } from "../../src/python/sandbox";
import { issue, keys, places, type Rule, triggers } from "./rules";

const art = fresh(false);
const map = art.levels[0]!;
for (let x = 0; x < 384; x += 16)
  for (let y = 176; y < 216; y += 16) map.ground[cell(x, y)] = "Grass";
type Item = [string, number, number, number, number, number, string];
type Frame = {
  items: Item[];
  note: string;
  log: string[];
  hp: number;
  restart: boolean;
  done: boolean;
  error?: string;
};
const sprites: Record<string, string> = {
  Guard: "SecurityBot",
  Sword: "FrostBlade",
  Keypad: "Terminal",
};
function paint(canvas: HTMLCanvasElement, place: number, items: Item[], two: boolean) {
  const g = canvas.getContext("2d")!;
  g.imageSmoothingEnabled = false;
  scenery(g, place ? "Twilight" : "Village", 0);
  terrain(g, art, map, 0);
  for (const [kind, x, y, swing, open, enter, name] of items) {
    const def = art.objects[sprites[kind] ?? kind]!;
    g.save();
    g.translate(Math.round(x), Math.round(y));
    if (kind === "Door") {
      g.fillStyle = "#201935";
      g.fillRect(-16, -40, 32, 40);
      g.drawImage(image(def), -19, -42, Math.max(1, 38 - open * 1.9), 42);
    } else {
      if (swing) {
        g.translate(-18, -13);
        g.rotate((15 - swing) * 0.14 - 0.65);
        g.translate(12, 3);
      }
      if (enter) g.globalAlpha = Math.max(0, 1 - Math.max(0, enter - 28) / 17);
      g.drawImage(image(def), -14, -28, 28, 28);
      if (two && kind === "Cat") {
        g.fillStyle = "#302956";
        g.fillRect(-7, -43, 14, 13);
        g.fillStyle = "white";
        g.font = "bold 11px sans-serif";
        g.fillText(name.slice(-1), -3, -33);
      }
    }
    g.restore();
  }
}
export function Stage({
  place,
  two,
  rules,
  active,
  play,
  next,
}: {
  place: number;
  two: boolean;
  rules: Rule[];
  active: boolean;
  play: (on: boolean) => void;
  next: (place: number) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const input = useRef({ move: 0, keys: [] as string[], pin: "" });
  const [status, set] = useState({ note: "", hp: 3, log: [] as string[] });
  const [error, fail] = useState("");
  const [pin, type] = useState("");
  const [won, win] = useState(false);
  useEffect(() => {
    const preview: Item[] = [];
    for (const [kind, x] of [
      ["Door", 348],
      ["Key", 90],
      ["Guard", 185],
      ["Cat", 28],
      ...(two ? [["Cat", 58]] : []),
      ...(place ? [["Keypad", 274]] : []),
    ] as [string, number][])
      preview.push([kind, x, 176, 0, 0, 0, kind + "_" + (x === 58 ? 2 : 1)]);
    paint(canvas.current!, place, preview, two);
    if (!active) return;
    fail("");
    win(false);
    type("");
    set({ note: "Loading…", hp: 3, log: [] });
    let timer = 0,
      dead = false,
      previous = "";
    input.current = { move: 0, keys: [], pin: "" };
    function problem(message: string) {
      if (!dead) {
        fail(message);
        play(false);
      }
    }
    const invalid = rules.findIndex((r) => issue(r));
    if (invalid >= 0) {
      problem("Event " + (invalid + 1) + " · " + issue(rules[invalid]!));
      return;
    }
    const box = new Sandbox(problem);
    function tick(first = false) {
      const before = performance.now();
      const controls = input.current;
      const init = first
        ? { place, two, rules: rules.map((r) => ({ ...r, fn: triggers[r.when][1] })) }
        : {};
      box.send({ ...init, ...controls }, (raw) => {
        if (dead) return;
        try {
          const f: Frame = JSON.parse(raw);
          if (typeof f === "string" || f.error) return problem(f.error ?? String(f));
          paint(canvas.current!, place, f.items, two);
          const info = { note: f.note, hp: f.hp, log: f.log };
          if (previous !== JSON.stringify(info)) {
            previous = JSON.stringify(info);
            set(info);
          }
          if (f.done) {
            if (place === 0) next(1);
            else {
              win(true);
              play(false);
            }
            return;
          }
          timer = window.setTimeout(
            () => tick(f.restart),
            Math.max(0, 33 - (performance.now() - before)),
          );
        } catch (e) {
          problem(String(e));
        }
      });
      controls.keys = [];
      controls.pin = "";
    }
    box.launch(() => tick(true)).catch((e) => problem(String(e)));
    function key(e: KeyboardEvent) {
      if ((e.target as HTMLElement)?.closest("input,select,.cm-editor") || e.metaKey || e.ctrlKey)
        return;
      const down = e.type === "keydown";
      const action = ({ Space: "Jump", KeyX: "Attack", KeyD: "Drop" } as Record<string, string>)[
        e.code
      ];
      if (action) {
        if (down && !e.repeat) input.current.keys.push(action);
      } else if (["ArrowRight", "ArrowLeft"].includes(e.code))
        input.current.move = down ? (e.code === "ArrowRight" ? 1 : -1) : 0;
      else return;
      e.preventDefault();
    }
    function release() {
      input.current.move = 0;
    }
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", key);
    window.addEventListener("blur", release);
    return () => {
      dead = true;
      box.stop();
      clearTimeout(timer);
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
      window.removeEventListener("blur", release);
    };
  }, [place, active, rules, two, play, next]);
  return (
    <div className="questStage">
      <div className="line">
        <strong>{places[place]}</strong>
        <span className="badge">Cat 1 · {active ? status.hp : 3} HP</span>
        <button type="button" className={active ? "stop" : "play"} onClick={() => play(!active)}>
          {active ? "Stop" : "Play"}
        </button>
      </div>
      <canvas ref={canvas} width={384} height={216} aria-label="Key Quest adventure" />
      <p className="clue">
        {won
          ? "Both gates cleared!"
          : active && status.note
            ? status.note
            : place
              ? "Carry the key and enter 314 to unlock the gate."
              : "Pick up the key. Swing early or jump over the guard."}
      </p>
      <div className="buttons">
        {[-1, 1].map((n) => (
          <button
            key={n}
            type="button"
            disabled={!active}
            aria-label={n === 1 ? "Right" : "Left"}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              input.current.move = n;
            }}
            onPointerUp={() => {
              input.current.move = 0;
            }}
            onLostPointerCapture={() => {
              input.current.move = 0;
            }}
          >
            {n === 1 ? "→" : "←"}
          </button>
        ))}
        {keys.map((k, i) => (
          <button
            key={k}
            type="button"
            disabled={!active}
            onClick={() => input.current.keys.push(k)}
          >
            {k}
            <small>{["Space", "X", "D"][i]}</small>
          </button>
        ))}
      </div>
      {!!place && (
        <form
          className="line"
          onSubmit={(e) => {
            e.preventDefault();
            input.current.pin = pin;
            type("");
            e.currentTarget.querySelector("input")?.blur();
          }}
        >
          <input
            disabled={!active}
            aria-label="Gate code"
            placeholder="Gate code"
            inputMode="numeric"
            maxLength={6}
            value={pin}
            onChange={(e) => type(e.target.value)}
          />
          <button type="submit" disabled={!active || !pin}>
            Enter code
          </button>
        </form>
      )}
      {error && <pre role="alert">{error}</pre>}
      {active ? (
        <>
          <h3>What happened</h3>
          <ol>
            {status.log.map((s, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: fixed history slots can contain identical messages
              <li key={s + i}>{s}</li>
            ))}
          </ol>
        </>
      ) : (
        <p className="fine">
          Arrows move Cat 1. Try targeting both Cats with Jump. Press Play to test your changes.
        </p>
      )}
    </div>
  );
}
