import { ArrowLeft, ArrowRight, ArrowUp, Pause, Play, RotateCcw, X } from "lucide-react";
import {
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { dimensions, image, paintItem, scenery, terrain } from "../../src/editor/art";
import type { Definition, Game, Item, Theme } from "../../src/editor/model";
import { Soundtrack } from "../../src/runtime/audio";
import { physics, Session } from "../../src/runtime/session";
import { useLab } from "./editor";

const urls = new WeakMap<HTMLCanvasElement, string>();
export function Sprite({ def }: { def: Definition }) {
  const art = image(def);
  if (!urls.has(art)) urls.set(art, art.toDataURL());
  return <img draggable={false} alt="" className="sprite" src={urls.get(art)} />;
}
export function Landscape({ theme }: { theme: Theme }) {
  const el = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    scenery(el.current!.getContext("2d")!, theme, 0);
  }, [theme]);
  return <canvas width={384} height={216} ref={el} />;
}

function render(canvas: HTMLCanvasElement, game: Game, drag?: Item) {
  const level = game.levels[0]!;
  const g = canvas.getContext("2d")!;
  g.imageSmoothingEnabled = false;
  scenery(g, level.theme, 0);
  terrain(g, game, level, 0);
  for (const item of level.items)
    paintItem(g, item.id === drag?.id ? drag : item, game.objects[item.object]!, 0);
}
type Point = { x: number; y: number };
function locate(e: PointerEvent<HTMLCanvasElement>) {
  const box = e.currentTarget.getBoundingClientRect();
  return {
    x: Math.round(((e.clientX - box.left) * 384) / box.width),
    y: Math.round(((e.clientY - box.top) * 216) / box.height),
  };
}
function snap({ x, y }: Point) {
  const height = [128, 80, 176].find((h) => Math.abs(h - y) < 9);
  return { x: Math.max(14, Math.min(370, x)), y: height ?? Math.max(22, Math.min(176, y)) };
}
function near(game: Game, p: Point, width: number, items = game.levels[0]!.items) {
  let chosen: Item | undefined;
  let best = Infinity;
  for (const i of items) {
    const { w, h } = dimensions(game.objects[i.object]!, i);
    const x = Math.abs(i.x - p.x),
      y = Math.abs(i.y - h / 2 - p.y);
    const min = (22 * 384) / width;
    const distance = x * x + y * y;
    if (x <= Math.max(w / 2 + 2, min) && y <= Math.max(h / 2 + 2, min) && distance <= best) {
      chosen = i;
      best = distance;
    }
  }
  return chosen;
}
export function Board({ children, hideTag = false }: { children?: ReactNode; hideTag?: boolean }) {
  const { game, def, item, placement, choose, place, position, change, expand } = useLab();
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ id: number; start: Point; src?: Item; moved?: Item }>(undefined);
  useLayoutEffect(() => {
    render(canvas.current!, game);
  }, [game]);
  function down(e: PointerEvent<HTMLCanvasElement>) {
    if (!e.isPrimary || e.button !== 0) return;
    const start = locate(e);
    const src = placement
      ? undefined
      : near(game, start, e.currentTarget.getBoundingClientRect().width);
    drag.current = { id: e.pointerId, start, src };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent<HTMLCanvasElement>) {
    const active = drag.current;
    if (!active?.src || active.id !== e.pointerId) return;
    const pos = locate(e),
      dx = pos.x - active.start.x,
      dy = pos.y - active.start.y;
    if (Math.hypot(dx, dy) < 3 && !active.moved) return;
    const src = active.src;
    active.moved = { ...src, ...snap({ x: src.x + dx, y: src.y + dy }) };
    render(e.currentTarget, game, active.moved);
  }
  function end(e: PointerEvent<HTMLCanvasElement>) {
    const active = drag.current;
    if (!active || active.id !== e.pointerId) return;
    drag.current = undefined;
    if (e.type === "pointercancel") {
      render(e.currentTarget, game);
      return;
    }
    const next = active.moved;
    if (placement) {
      const { x, y } = snap(locate(e));
      position(x, y);
    } else if (next) {
      change((_, g) => {
        const i = g.levels[0]!.items.find((x) => x.id === next.id)!;
        i.x = next.x;
        i.y = next.y;
        return i.id;
      });
      expand(false);
    } else if (active.src) choose(active.src.id);
    else expand(false);
  }
  const { h } = dimensions(def, item);
  const vars = {
    "--x": `${(item.x / 384) * 100}%`,
    "--y": `${((item.y - h / 2) / 216) * 100}%`,
  } as CSSProperties;
  return (
    <div className="stage">
      <div className="board" style={vars}>
        <canvas
          ref={canvas}
          width={384}
          height={216}
          aria-label="Island Run map"
          onPointerDown={down}
          onPointerMove={move}
          onPointerCancel={end}
          onPointerUp={end}
        />
        {!placement && (
          <div className="target">
            {!hideTag && <span className={item.y < 54 ? "below" : ""}>{def.name}</span>}
          </div>
        )}
        {!placement && children}
      </div>
      {placement && (
        <button type="button" className="placing" onClick={() => place(undefined)}>
          Tap to {"art" in placement ? `place ${placement.art}` : `move ${def.name}`}
          <X size={17} />
        </button>
      )}
    </div>
  );
}

// Built-in behaviours only. Python runs only after an explicit Play.
export function Simulator({ freezeMode = false }: { freezeMode?: boolean }) {
  const ctx = useLab();
  const { game, mini, choose, freeze, frozen, placement, dialog } = ctx;
  const view = useRef<HTMLCanvasElement>(null);
  const sim = useRef<Session | null>(null);
  const [turn, restart] = useState(0);
  const [end, setEnd] = useState("");
  const [ready, started] = useState(false);
  const [stats, setStats] = useState("");
  const paused = freeze || !!dialog;
  const stopped = useRef(paused);
  stopped.current = paused;
  // biome-ignore lint/correctness/useExhaustiveDependencies: Restart creates a fresh session with the same game.
  useEffect(() => {
    if (mini || placement) return;
    const el = view.current!;
    const sound = new Soundtrack();
    const g = el.getContext("2d")!;
    let last = 0,
      carry = 0,
      frame = 0,
      alive = true,
      text = "";
    setEnd("");
    started(false);
    render(el, game);
    physics()
      .then((engine) => {
        if (!alive) return;
        const runtime = new Session(game, game.entry, engine, sound);
        sim.current = runtime;
        started(true);
        function update(now: number) {
          if (!alive) return;
          if (!stopped.current) {
            carry += Math.min(80, last ? now - last : 0);
            while (carry >= 1000 / 60) {
              runtime.tick();
              carry -= 1000 / 60;
            }
            runtime.draw(g);
            const info = runtime.status.shownProperties.map((s) => s.value).join("    ");
            if (text !== info) {
              text = info;
              setStats(text);
            }
            if (runtime.end) {
              setEnd(String(runtime.end));
              return;
            }
          }
          last = now;
          frame = requestAnimationFrame(update);
        }
        frame = requestAnimationFrame(update);
      })
      .catch(() => {
        if (alive) setEnd("Couldn’t start. Try again.");
      });
    return () => {
      alive = false;
      sim.current = null;
      cancelAnimationFrame(frame);
      sound.dispose();
    };
  }, [game, mini, turn, placement]);
  useEffect(() => {
    if (mini) return;
    const key = (e: KeyboardEvent) => {
      const name = (
        { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "jump", Space: "jump" } as Record<
          string,
          string
        >
      )[e.code];
      if (!name || stopped.current || !sim.current || e.target instanceof HTMLInputElement) return;
      e.preventDefault();
      sim.current.key(name, e.type === "keydown");
      if (name === "jump" && e.type === "keydown" && !e.repeat) sim.current.jump = true;
    };
    const release = () => {
      for (const input of sim.current?.input ?? []) sim.current?.key(input, false);
    };
    if (paused) release();
    window.addEventListener("blur", release);
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", key);
    return () => {
      release();
      window.removeEventListener("blur", release);
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
    };
  }, [mini, paused]);
  function button(key: string, icon: ReactNode) {
    return (
      <button
        type="button"
        disabled={!mini && (!ready || paused || !!end)}
        aria-label={`Simulator ${key}`}
        onPointerDown={(e) => {
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          sim.current?.key(key, true);
          if (key === "jump" && sim.current) sim.current.jump = true;
        }}
        onLostPointerCapture={() => sim.current?.key(key, false)}
      >
        {icon}
      </button>
    );
  }
  return (
    <div className="console">
      <div className="readout">
        <b>
          <i /> {freeze ? "Paused" : end ? "Finished" : "Simulator"}
        </b>
        <span>{stats || "★ 0    Shields 3"}</span>
      </div>
      {mini || placement ? (
        <Board hideTag />
      ) : (
        <div className="stage">
          <div className="board">
            <canvas
              ref={view}
              width={384}
              height={216}
              aria-label="Live game"
              onPointerUp={(e) => {
                const current = sim.current;
                if (!current) return;
                const hit = near(
                  game,
                  locate(e),
                  e.currentTarget.getBoundingClientRect().width,
                  current.level.items.filter((i) => !current.hidden.has(i.id)),
                );
                if (hit) choose(hit.id);
                if (freezeMode) frozen(true);
              }}
            />
            {end && (
              <button type="button" className="again" onClick={() => restart(turn + 1)}>
                {end} · Retry
              </button>
            )}
          </div>
        </div>
      )}
      <div className="consoleKeys">
        {button("left", <ArrowLeft />)}
        {button("right", <ArrowRight />)}
        <button
          type="button"
          onClick={() => frozen(!freeze)}
          aria-label={freeze ? "Resume simulator" : "Pause simulator"}
        >
          {freeze ? <Play /> : <Pause />}
          <span>{freeze ? "Resume" : "Freeze"}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            restart(turn + 1);
            frozen(false);
          }}
          aria-label="Restart simulator"
        >
          <RotateCcw />
        </button>
        {button(
          "jump",
          <>
            <ArrowUp />
            Jump
          </>,
        )}
      </div>
    </div>
  );
}
