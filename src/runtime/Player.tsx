import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Game, Item } from "../editor/model";
import { Bridge } from "../python/bridge";
import { Soundtrack } from "./audio";
import { groupsOf, Replay } from "./replay";
import { type Controls, physics, Session, type Status } from "./session";
import { TraceRow } from "./TraceRow";
import "./player.css";

// Match Session.load without mutating the saved script. A disabled copy
// must not change the controls or cause Python to start.
function instanceScript(game: Game, item: Item) {
  return game.objects[item.object]?.instanceCode === false ? undefined : item.script;
}

export type Report = {
  level: string;
  end: string;
  error: string;
  fault?: { id: string; line: number };
  replay?: Replay;
};
export function Player({
  game,
  start,
  close,
  source,
  fix,
  classic = false,
}: {
  classic?: boolean;
  game: Game;
  start: string;
  close?: (report: Report, log: boolean) => void;
  source?: string;
  fix?: (id: string, line: number) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const sim = useRef<Session | null>(null);
  const record = !!fix;
  // Standalone games have no editor to return to. The classic editor still
  // uses its original pause panel for inspection.
  const directReplay = record && !classic;
  const [paused, pause] = useState(false);
  const [big, expand] = useState(false);
  const [muted, mute] = useState(false);
  const [status, report] = useState<Status>();
  const [error, setError] = useState("");
  const [fault, setFault] = useState<{ id: string; line: number }>();
  const [inputs] = useState(() => {
    const scripts = [game.code];
    for (const level of game.levels) {
      scripts.push(level.code);
      for (const item of level.items) {
        const code = instanceScript(game, item);
        if (code) scripts.push(code);
      }
    }
    for (const d of Object.values(game.objects)) {
      scripts.push(d.code);
      if (
        d.helpers?.Shoot ||
        d.helpers?.Jump ||
        d.helpers?.Carry ||
        (d.pythonRules && d.behavior === "Player")
      )
        scripts.push('on_key_down "a" "b"');
    }
    return scripts.filter((c) => /on_key_|is_pressed|is_key_down/.test(c)).join("\n");
  });
  const actions = inputs.length > 0;
  const useExtra = /["']extra["']/.test(inputs);
  const useAction = /["']action["']/.test(inputs);
  const buttons = actions && ((!useExtra && !useAction) || /["'][ab]["']/.test(inputs));
  const [restart, reboot] = useState(0);
  const [sound] = useState(() => new Soundtrack());
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
    canvas.current?.focus();
    return () => {
      sim.current?.scripts?.stop();
      sound.dispose();
    };
  }, [sound]);
  useEffect(() => {
    const generation = restart;
    const g = canvas.current?.getContext("2d");
    if (!g) return;
    let active = true;
    let animation = 0;
    let last = 0,
      remainder = 0;
    let summary = String(generation);
    const dt = 1000 / 60;
    // Two simulation steps may share a single display frame. If the first
    // needs Python, wait for its reply before spending the second step.
    // Only draw() adds time or requests another frame.
    function advance() {
      const run = sim.current;
      if (!active || paused || !run || document.hidden) return;
      while (remainder >= dt && !run.end && !run.scripts?.waiting) {
        remainder -= dt;
        run.tick();
      }
    }
    function draw(time: number) {
      const run = sim.current;
      if (!run) return;
      remainder = Math.min(5 * dt, remainder + (last ? time - last : 0));
      last = time;
      if (run.scripts) run.scripts.onReply = advance;
      advance();
      if (g) run.draw(g);
      const status = run.status;
      const key = JSON.stringify(status);
      if (summary !== key) {
        summary = key;
        report(status);
      }
      if (!paused && !run.end) animation = requestAnimationFrame(draw);
    }
    if (sim.current) draw(0);
    else
      physics(source)
        .then((body) => {
          if (!active) return;
          sim.current = new Session(
            game,
            start,
            body,
            sound,
            record ? new Replay(game) : undefined,
          );
          if (
            [
              sim.current.game,
              ...sim.current.game.levels,
              ...Object.values(sim.current.game.objects),
            ].some((s) => s.code.trim()) ||
            game.levels.some((l) => l.items.some((i) => instanceScript(game, i)?.trim()))
          ) {
            const session = sim.current;
            session.scripts = new Bridge(session, (msg) => {
              session.scripts?.stop();
              session.end = "Python paused";
              const entries = [
                game,
                ...game.levels,
                ...Object.values(game.objects),
                ...session.level.items
                  .filter((i) => i.script)
                  .map((i) => ({
                    id: i.id,
                    name: "instance-" + i.id,
                    code: i.script!,
                    label: session.name(i),
                  })),
              ];
              const frame = Array.from(msg.matchAll(/File "([^"]+)", line (\d+)/g))
                .reverse()
                .find((m) => entries.some((o) => o.name === m[1]));
              const target = entries.find((o) => o.name === frame?.[1]);
              const expanded = target && session.game.objects[target.id]?.code;
              const offset =
                expanded && target && expanded.endsWith(target.code)
                  ? expanded.split("\n").length - target.code.split("\n").length
                  : 0;
              const line = Number(frame?.[2]) - offset;
              if (target && frame && line > 0) setFault({ id: target.id, line });
              session.log("Python paused · " + msg.split("\n").filter(Boolean).at(-1));
              const source =
                target && frame
                  ? ("label" in target ? target.label : target.name) +
                    (line > 0 ? " · line " + line : " · Behaviour") +
                    " · "
                  : "";
              setError(source + explain(msg));
            });
          }
          draw(0);
        })
        .catch(() => setError("Game could not load. Reopen the project and try again."));
    const keys: Record<string, string> = {
      ArrowLeft: "left",
      KeyA: buttons ? "a" : "left",
      ArrowRight: "right",
      KeyD: "right",
      Space: "jump",
      ArrowUp: "up",
      ArrowDown: "down",
      KeyW: "up",
      KeyS: "down",
      KeyZ: buttons ? "a" : "action",
      KeyX: buttons ? "b" : "extra",
    };
    function key(e: KeyboardEvent) {
      if (!sim.current || paused || sim.current.end) return;
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      const action =
        keys[e.code] ?? (e.key.length === 1 || e.key === "Enter" ? e.key.toLowerCase() : "");
      if (!action) return;
      if (
        e.code === "Space" &&
        e.target instanceof HTMLButtonElement &&
        e.target.matches(":focus-visible")
      )
        return;
      e.preventDefault();
      if (e.type === "keyup") sim.current.key(action, false);
      else {
        sound.unlock();
        sim.current.key(action, true);
        if (!e.repeat && (action === "jump" || action === "up")) sim.current.jump = true;
      }
    }
    function clear() {
      if (sim.current) for (const held of sim.current.input) sim.current.key(held, false);
      last = 0;
      remainder = 0;
    }
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", key);
    window.addEventListener("blur", clear);
    document.addEventListener("visibilitychange", clear);
    return () => {
      active = false;
      if (sim.current?.scripts?.onReply === advance) sim.current.scripts.onReply = undefined;
      cancelAnimationFrame(animation);
      clear();
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
      window.removeEventListener("blur", clear);
      document.removeEventListener("visibilitychange", clear);
    };
  }, [buttons, paused, game, start, source, sound, restart, record]);
  function pad(action: Controls | "a" | "b" | "action" | "extra", Icon?: typeof ArrowLeft) {
    return (
      <button
        type="button"
        key={action}
        aria-label={action === "a" || action === "b" ? action.toUpperCase() : action}
        disabled={paused || !!status?.end || !!error || !status}
        className={"key " + action}
        onPointerDown={(e) => {
          e.preventDefault();
          if (!sim.current || sim.current.end || paused) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          sim.current?.key(action, true);
          if ((action === "jump" || action === "up") && sim.current) sim.current.jump = true;
        }}
        onLostPointerCapture={() => sim.current?.key(action, false)}
        onContextMenu={(e) => e.preventDefault()}
      >
        {Icon ? (
          <Icon />
        ) : action === "action" ? (
          "Z"
        ) : action === "extra" ? (
          "X"
        ) : (
          action.toUpperCase()
        )}
        {action === "jump" ? "Jump" : ""}
      </button>
    );
  }
  const overlayTitle = error || (status?.end === true ? status.message : status?.end || "Paused");
  function stop(log = false) {
    const session = sim.current;
    close?.(
      {
        level: session?.level.name ?? "Playtest",
        end: session?.end === true ? "Finished" : (session?.end ?? ""),
        error,
        fault,
        replay: session?.replay,
      },
      log,
    );
  }
  function reset() {
    if (error) {
      setError("");
      setFault(undefined);
      sim.current = null;
    }
    sim.current?.restart();
    pause(false);
    reboot(restart + 1);
  }
  return (
    <dialog
      ref={dialog}
      className={big ? "player theatre" : "player"}
      onCancel={(e) => {
        e.preventDefault();
        stop();
      }}
      onPointerDown={(event) => {
        // Closing a playtest must not start a new audio session.
        if (event.target instanceof Element && event.target.closest("[data-exit]")) return;
        sound.unlock();
      }}
    >
      <div className="playerBar">
        <strong>{status?.name ?? "Starting…"}</strong>
        {!directReplay && (
          <button type="button" aria-label="Restart level" onClick={reset}>
            <RotateCcw />
          </button>
        )}
        <button
          type="button"
          aria-label={muted ? "Turn on sound" : "Mute"}
          onClick={() => {
            sound.enabled = muted;
            mute(!muted);
          }}
        >
          {muted ? <VolumeX /> : <Volume2 />}
        </button>
        <button
          type="button"
          aria-label={big ? "Window" : "Full screen"}
          onClick={() => expand(!big)}
        >
          {big ? <Minimize2 /> : <Maximize2 />}
        </button>
        {!directReplay && (
          <button
            type="button"
            disabled={!!error || !!status?.end}
            aria-label={paused ? "Resume" : "Pause"}
            onClick={() => pause(!paused)}
          >
            {paused ? <Play /> : <Pause />}
          </button>
        )}
        {record && (
          <button
            type="button"
            className="historyButton"
            data-exit={directReplay ? "" : undefined}
            disabled={directReplay && !status && !error}
            onClick={() => (directReplay ? stop(true) : pause(true))}
          >
            Replay
          </button>
        )}
        {close && (
          <button type="button" className="stop" data-exit onClick={() => stop()}>
            <Square fill="currentColor" size={16} />
            Stop
          </button>
        )}
      </div>
      <div className="view">
        <canvas
          ref={canvas}
          width="384"
          height="216"
          tabIndex={-1}
          aria-label="Game preview"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            if (!paused && !sim.current?.end)
              sim.current?.tap(
                ((e.clientX - r.left) * 384) / r.width,
                ((e.clientY - r.top) * 216) / r.height,
              );
          }}
        />
        {status && (status.mode !== "screen" || status.shownProperties.length > 0) && (
          <div className="hud">
            {status.shownProperties.map(({ name, value }, i) => (
              <span className={i ? "hudScore" : ""} key={name}>
                {value}
              </span>
            ))}
          </div>
        )}
        {status?.message && !paused && !status.end && !error && (
          <div role="status" className="gameMessage">
            {status.message}
          </div>
        )}
        {(paused || status?.end || error) && (
          <div className="overlay">
            <div>
              {overlayTitle && <h2>{overlayTitle}</h2>}
              {directReplay && !overlayTitle && <strong>Finished</strong>}
              {fault && error && fix && (
                <button
                  type="button"
                  data-exit
                  onClick={() => {
                    stop();
                    fix(fault.id, fault.line);
                  }}
                >
                  Fix line {fault.line}
                </button>
              )}
              {classic && record && sim.current && (
                <div className="historyPanel">
                  <ol>
                    {groupsOf(sim.current.trace)
                      .slice(0, 20)
                      .map((entries) => {
                        const rows = entries.map((t, i) => (
                          <TraceRow key={t.id} entry={t} game={game} first={i === 0} />
                        ));
                        return (
                          <li key={entries[0]?.id}>
                            {entries[0]?.startup ? (
                              <details className="startupEvents">
                                <summary>Behaviours at start ({entries.length})</summary>
                                {rows}
                              </details>
                            ) : (
                              rows
                            )}
                          </li>
                        );
                      })}
                  </ol>
                  <details>
                    <summary>See values and full log</summary>
                    <pre>
                      {JSON.stringify(
                        {
                          game: sim.current.game.props,
                          level: sim.current.level.props,
                          player: sim.current.player?.props,
                          position: sim.current.player && {
                            x: Math.round(sim.current.player.x),
                            y: Math.round(sim.current.player.y),
                          },
                          camera: { x: sim.current.cam, y: sim.current.top },
                        },
                        null,
                        2,
                      )}
                      {"\n"}
                      {sim.current.trace
                        .map((t) => [t.time, t.text, t.detail].filter(Boolean).join(" · "))
                        .join("\n")}
                    </pre>
                  </details>
                  {close && (
                    <button type="button" data-exit onClick={() => stop(true)}>
                      Stop &amp; open replay
                    </button>
                  )}
                </div>
              )}
              {!directReplay && !error && (
                <button type="button" onClick={() => (status?.end ? reset() : pause(false))}>
                  {status?.end ? "Restart" : "Continue"}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
      <div className="keys" data-swap={game.controls?.moveRight} data-large={game.controls?.large}>
        {actions && (
          <div className="keyGroup">
            {buttons ? pad("a") : useAction && pad("action")}
            {buttons ? pad("b") : useExtra && pad("extra")}
          </div>
        )}
        {status?.mode === "screen" && !buttons ? (
          <span>
            {sim.current?.level.items.some((i) => game.objects[i.object]?.behavior === "Button")
              ? "Tap a button in your game"
              : sim.current?.level.items.length
                ? "Tap the scene to play"
                : "Stop and add a player or button in Objects"}
          </span>
        ) : (
          <>
            <div className="keyGroup">
              {pad("left", ArrowLeft)}
              {pad("right", ArrowRight)}
            </div>
            <div className="grow" />
            <div className="keyGroup">
              {status?.mode === "explore" || buttons ? (
                <>
                  {pad("up", ArrowUp)}
                  {pad("down", ArrowDown)}
                </>
              ) : (
                pad("jump", ArrowUp)
              )}
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}

function explain(message: string) {
  const detail = message.split("\n").filter(Boolean).at(-1) ?? "Check the script.";
  const hint = message.includes("SyntaxError")
    ? "Check the punctuation, especially the colon after def or if."
    : message.includes("IndentationError")
      ? "Indent the lines inside your function by four spaces."
      : message.includes("NameError")
        ? "Check how you spelled that name."
        : message.includes("AttributeError")
          ? "Check the object’s properties."
          : "";
  return (hint + " " + detail).trim().slice(0, 480);
}
