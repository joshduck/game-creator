import { useCallback, useEffect, useRef, useState } from "react";
import { image, scenery, terrain } from "../../src/editor/art";
import { cell, fresh } from "../../src/editor/model";
import { Sandbox } from "../../src/python/sandbox";
import { events, issue, keys, places, type Rule } from "./rules";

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
  playerName: string;
  state?: Record<string, unknown>;
  finished?: boolean;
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
      if (two && (kind === "Cat" || kind === "Bunny")) {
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
  roles,
}: {
  roles?: { actors: string[]; types: string[]; names: string[] };
  place: number;
  two: boolean;
  rules: Rule[];
  active: boolean;
  play: (on: boolean) => void;
  next: (place: number) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const progress = useRef<Record<string, unknown> | undefined>(undefined);
  const input = useRef({
    move: 0,
    keys: [] as string[],
    released: [] as string[],
    taps: [] as number[][],
    pin: "",
  });
  const held = useRef(new Map<string, string>());
  const press = useCallback((source: string, key: string) => {
    if (held.current.has(source)) return;
    const down = [...held.current.values()].includes(key);
    held.current.set(source, key);
    if (down) return;
    input.current.keys.push(key);
    if (key === "Left" || key === "Right") input.current.move = key === "Left" ? -1 : 1;
  }, []);
  const releaseKey = useCallback((source: string) => {
    const key = held.current.get(source);
    if (!key) return;
    held.current.delete(source);
    if (![...held.current.values()].includes(key)) input.current.released.push(key);
    input.current.move = 0;
    for (const k of held.current.values())
      if (k === "Left" || k === "Right") input.current.move = k === "Left" ? -1 : 1;
  }, []);
  const [status, set] = useState({ note: "", playerName: "", hp: 3, log: [] as string[] });
  const [error, fail] = useState("");
  const [pin, type] = useState("");
  const [won, win] = useState("");
  const playerName = roles && active ? status.playerName : roles?.names[0];
  const last = useRef({ place, roles });
  useEffect(() => {
    if (last.current.place !== place || last.current.roles !== roles) {
      last.current = { place, roles };
      win("");
      fail("");
      type("");
    }
    const preview: Item[] = [];
    for (const [kind, x] of [
      ["Door", 348],
      ["Key", 90],
      ["Guard", 185],
      ...(roles
        ? roles.actors.map((name, i) => [name, 28 + i * 29])
        : two
          ? [
              ["Cat", 28],
              ["Cat", 58],
            ]
          : [["Cat", 28]]),
      ...(place ? [["Keypad", 274]] : []),
    ] as [string, number][])
      preview.push([
        kind,
        x,
        176,
        0,
        0,
        0,
        kind + "_" + (1 + preview.filter((a) => a[0] === kind).length),
      ]);
    paint(canvas.current!, place, preview, two);
    if (!active) {
      progress.current = undefined;
      return;
    }
    if (roles && roles.names.length > 1) {
      play(false);
      return;
    }
    fail("");
    win("");
    type("");
    set({ note: "Loading…", playerName: roles?.names[0] ?? "", hp: 3, log: [] });
    let timer = 0,
      dead = false,
      previous = "";
    held.current.clear();
    input.current = { move: 0, keys: [], released: [], taps: [], pin: "" };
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
        ? {
            place,
            two,
            roles,
            state: progress.current,
            rules: rules.map((r) => ({ ...r, fn: events[r.when][1] })),
          }
        : {};
      box.send({ ...init, ...controls, down: [...new Set(held.current.values())] }, (raw) => {
        if (dead) return;
        try {
          const f: Frame = JSON.parse(raw);
          if (typeof f === "string" || f.error) return problem(f.error ?? String(f));
          paint(canvas.current!, place, f.items, two);
          const info = { note: f.note, playerName: f.playerName, hp: f.hp, log: f.log };
          if (previous !== JSON.stringify(info)) {
            previous = JSON.stringify(info);
            set(info);
          }
          if (f.done) {
            if (place === 0 && !f.finished) {
              progress.current = f.state;
              next(1);
            } else {
              win(f.finished ? "Game finished!" : "Both gates cleared!");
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
      controls.released = [];
      controls.taps = [];
      controls.pin = "";
    }
    box.launch(() => tick(true)).catch((e) => problem(String(e)));
    function key(e: KeyboardEvent) {
      const name = e.code.startsWith("Arrow")
        ? e.code.slice(5)
        : e.code === "KeyA"
          ? "A"
          : e.code === "KeyB"
            ? "B"
            : "";
      if (!keys.includes(name)) return;
      if (e.type === "keyup") {
        releaseKey(e.code);
        return;
      }
      if (
        (e.target as HTMLElement)?.closest("input,select,.cm-editor") ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey
      )
        return;
      if (!e.repeat) press(e.code, name);
      e.preventDefault();
    }
    function release() {
      for (const id of held.current.keys()) releaseKey(id);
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
  }, [place, active, rules, two, play, next, press, releaseKey, roles]);
  return (
    <div className="questStage">
      <div className="line">
        <strong>{places[place]}</strong>
        <span className="badge">
          {roles && (!playerName || roles.names.length > 1) ? (
            roles.names.length > 1 ? (
              "Player conflict"
            ) : (
              "No player"
            )
          ) : (
            <>
              {playerName ?? "Cat 1"} · {active ? status.hp : 3} HP
            </>
          )}
        </span>
        <button
          type="button"
          disabled={!active && !!roles && roles.names.length > 1}
          className={active ? "stop" : "play"}
          onClick={() => play(!active)}
        >
          {active ? "Stop" : "Play"}
        </button>
      </div>
      <canvas
        ref={canvas}
        width={384}
        height={216}
        aria-label="Key Quest adventure"
        onPointerDown={(e) => {
          if (!active || !roles) return;
          const b = e.currentTarget.getBoundingClientRect();
          input.current.taps.push([
            ((e.clientX - b.left) * 384) / b.width,
            ((e.clientY - b.top) * 216) / b.height,
          ]);
        }}
      />
      <p className="clue">
        {won
          ? won
          : active && status.note
            ? status.note
            : roles && !roles.names.length
              ? "No player. Try a timer or tap an object."
              : place
                ? "Carry the key and enter 314 to unlock the gate."
                : "Pick up the key. Swing early or jump over the guard."}
      </p>
      <div className="buttons">
        {keys.map((k, i) => (
          <button
            type="button"
            key={k}
            aria-label={k}
            disabled={!active}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              press(String(e.pointerId), k);
            }}
            onLostPointerCapture={(e) => releaseKey(String(e.pointerId))}
            onPointerUp={(e) => releaseKey(String(e.pointerId))}
            onPointerCancel={(e) => releaseKey(String(e.pointerId))}
            onClick={(e) => {
              if (e.detail === 0) input.current.keys.push(k);
            }}
          >
            {["←", "→", "↑", "↓", "A", "B"][i]}
          </button>
        ))}
      </div>
      <p className="fine">
        {roles
          ? "Move with ← →. A jumps, B swings the sword and ↓ drops the key."
          : "Left and Right move Cat 1. In the starter game, A jumps, B swings the sword and Down drops the key."}
      </p>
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
        <p className="fine">Press Play to see which objects run your code.</p>
      )}
    </div>
  );
}
