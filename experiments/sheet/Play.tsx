import { useCallback, useEffect, useRef, useState } from "react";
import { Bridge } from "../../src/python/bridge";
import { physics, Session } from "../../src/runtime/session";
import { SceneArt } from "../python/stageArt";
import { build, inspect, type Project, pieces } from "./model";

export function Play({
  project,
  pick,
}: {
  project: Project;
  pick?: (p: (typeof pieces)[number]) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef<Session | null>(null);
  const [run, start] = useState<{ mode: "play" | "auto" }>();
  const [error, fail] = useState("");
  const [info, update] = useState({
    health: 3,
    coins: 0,
    text: "",
    history: [] as { id: number; text: string }[],
    end: false,
  });
  const press = useCallback((key: string, down: boolean) => {
    const g = live.current;
    if (g && !g.end) {
      if (key === "jump" && down) g.jump = true;
      g.key(key, down);
    }
  }, []);
  useEffect(() => {
    const { game, sourceMap } = build(project);
    const ctx = canvas.current!.getContext("2d")!;
    const art = new SceneArt();
    ctx.imageSmoothingEnabled = false;
    art.draw(ctx, game, game.levels[0]!);
    if (!run) return;
    let stopped = false,
      frame = 0;
    function stop() {
      stopped = true;
      cancelAnimationFrame(frame);
      live.current?.scripts?.stop();
      live.current = null;
    }
    function problem(msg: string) {
      if (stopped) return;
      stop();
      const at = Array.from(msg.matchAll(/File "([^"]+)", line (\d+)/g))
        .reverse()
        .map((m) => sourceMap[m[1]!]?.[Number(m[2])])
        .find(Boolean);
      fail((at ? at + " · " : "") + msg.trim().split("\n").at(-1));
      start(undefined);
    }
    function keyboard(e: KeyboardEvent) {
      if (
        e.repeat ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        (e.type === "keydown" && (e.target as HTMLElement)?.closest(".cm-editor,select,input"))
      )
        return;
      const key = (
        { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "jump", Space: "jump" } as Record<
          string,
          string
        >
      )[e.code];
      if (key) {
        e.preventDefault();
        press(key, e.type === "keydown");
      }
    }
    function clear() {
      press("left", false);
      press("right", false);
    }
    window.addEventListener("keydown", keyboard);
    window.addEventListener("keyup", keyboard);
    window.addEventListener("blur", clear);
    physics()
      .then((body) => {
        if (stopped) return;
        const g = new Session(game, game.entry, body, {
          enabled: false,
          unlock() {},
          play() {},
          dispose() {},
        });
        live.current = g;
        g.scripts = new Bridge(g, problem);
        if (run?.mode === "auto") press("right", true);
        let last = 0,
          elapsed = 0,
          signature = "";
        function draw(now: number) {
          if (stopped) return;
          try {
            elapsed = Math.min(68, elapsed + now - last);
            last = now;
            while (elapsed >= 1000 / 60 && !g.end) {
              g.tick();
              elapsed -= 1000 / 60;
              if (run?.mode === "auto" && g.player && g.player.x >= 355) press("right", false);
            }
            art.draw(ctx, g.game, g.level, g);
            const { message, end } = g.status;
            const next = message + "|" + end + "|" + g.trace.at(-1)?.id;
            if (signature !== next) {
              signature = next;
              const history = g.trace
                .flatMap((e) => {
                  const match = e.text.match(/logged “(.*)”/);
                  return match ? [{ id: e.id, text: match[1]! }] : [];
                })
                .slice(-4);
              update({
                health: Number(g.player?.props.health),
                coins: Number(g.game.props.coins),
                text: message,
                history,
                end: !!end,
              });
            }
            if (g.end) stop();
            else frame = requestAnimationFrame(draw);
          } catch (e) {
            problem(String(e));
          }
        }
        draw(0);
      })
      .catch((e) => problem(String(e)));
    return () => {
      stop();
      window.removeEventListener("keydown", keyboard);
      window.removeEventListener("keyup", keyboard);
      window.removeEventListener("blur", clear);
    };
  }, [run, project, press]);
  const playing = run && !info.end;
  // Keep the focus tools from collapsing and moving Play between press and release.
  function keepPosition(e: React.MouseEvent) {
    if (document.activeElement?.closest(".cm-editor")) e.preventDefault();
  }
  function begin(mode?: "play" | "auto") {
    if (
      document.activeElement instanceof HTMLElement &&
      document.activeElement.closest(".cm-editor")
    )
      document.activeElement.blur();
    if (mode) {
      for (const [i, r] of project.rows.entries()) {
        if (r.off || (r.when === "level" && r.target && r.target !== project.place)) continue;
        const { problem } = inspect(r);
        if (problem) {
          fail("Event " + (i + 1) + " · " + problem);
          return;
        }
      }
    }
    fail("");
    start(mode ? { mode } : undefined);
    update({ health: 3, coins: 0, text: "", history: [], end: false });
  }
  return (
    <div className="window">
      <div className="stageTop">
        <strong>{project.place}</strong>
        <b className="badge">Coins {info.coins}</b>
        <b className="badge">Health {info.health}</b>
      </div>
      <div className="game">
        {!run &&
          pieces
            .filter((p) => p.type === "Coin")
            .map((p) => (
              <small className="tag" key={p.id} style={{ left: (p.x / 384) * 100 + "%" }}>
                {p.id.slice(-1)}
              </small>
            ))}
        <canvas
          width={384}
          height={216}
          ref={canvas}
          aria-label={project.place}
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            const x = ((e.clientX - r.left) * 384) / r.width,
              y = ((e.clientY - r.top) * 216) / r.height;
            if (playing) live.current?.tap(x, y);
            else if (y > 128 && y < 191)
              pick?.(pieces.reduce((a, b) => (Math.abs(a.x - x) < Math.abs(b.x - x) ? a : b)));
          }}
        />
        {info.text && <strong className="bubble">{info.text}</strong>}
      </div>
      <div className="controls">
        <button
          type="button"
          className={playing ? "stop" : "play"}
          onMouseDown={keepPosition}
          onClick={() => begin(playing ? undefined : "play")}
        >
          {playing ? "Stop" : "Play"}
        </button>
        <button
          type="button"
          className="trial"
          disabled={!!playing}
          onMouseDown={keepPosition}
          onClick={() => begin("auto")}
        >
          Auto run
        </button>
        <div className="pad">
          {["left", "right", "jump"].map((name, i) => (
            <button
              type="button"
              key={name}
              aria-label={name}
              disabled={!playing}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                press(name, true);
              }}
              onLostPointerCapture={() => press(name, false)}
              onClick={(e) => {
                if (e.detail === 0) {
                  press(name, true);
                  press(name, false);
                }
              }}
            >
              {["←", "→", "↑"][i]}
            </button>
          ))}
        </div>
      </div>
      {error ? (
        <p role="alert" className="fault">
          {error}
        </p>
      ) : run ? (
        <ol>
          {info.history.map((e) => (
            <li key={e.id}>{e.text}</li>
          ))}
        </ol>
      ) : (
        <p className="hint">
          Auto run heads for the door. Or play with the arrows and tap the spring.
        </p>
      )}
    </div>
  );
}
