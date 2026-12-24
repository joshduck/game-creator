import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CirclePlay,
  Play,
  RotateCcw,
  Shield,
  Square,
  Star,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Bridge } from "../../src/python/bridge";
import type { Soundtrack } from "../../src/runtime/audio";
import { physics, Session } from "../../src/runtime/session";
import { isPath } from "./paths";
import {
  type Book,
  example,
  type Mode,
  type Owner,
  objects,
  rules,
  sceneFor,
  scenes,
  world,
} from "./rules";
import { SceneArt, sense, senseFloor } from "./stageArt";

type Input = string;
type Run = { trial?: Owner };
const keys: Record<string, Input> = {
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
  Space: "jump",
  ArrowUp: "jump",
};
const moves = [
  ["left", ArrowLeft, "Left"],
  ["right", ArrowRight, "Right"],
  ["jump", ArrowUp, "Jump"],
] as const;
const silent: Soundtrack = { enabled: false, unlock() {}, play() {}, dispose() {} };
const idle = {
  stars: 0,
  health: 3,
  level: "",
  typed: "",
  held: false,
  message: "",
  entries: [] as { id: number; text: string }[],
  end: false,
};
const filter =
  /added behaviour|opened |touched (Bush|Flowers|Pine)|changed direction|changed swing|changed wait|changed x |changed y /i;

export function Stage({
  owner,
  mode,
  book,
  pick,
}: {
  owner: Owner;
  mode: Mode;
  book: Book;
  pick: (o: Owner) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const active = useRef<Session | null>(null);
  const [run, start] = useState<Run>();
  const [fault, fail] = useState<{ message: string; who?: Owner }>();
  const [state, show] = useState(idle);
  const [ready, setReady] = useState(false);
  const scene = sceneFor(owner);
  const [wall, moveWall] = useState(272);
  const model = useMemo(
    () => world(mode, book, scene, wall, run?.trial),
    [mode, book, scene, wall, run?.trial],
  );
  const shooting = scene === "Orbital range",
    vault = scene === "Vault",
    castle = scene === "Castle road",
    patrol = scene === "Lookout",
    beacons = scene === "Beacon hill";
  const prompt = vault
    ? "Type a code and press Enter."
    : shooting
      ? "Fire a bolt with Z or Fire."
      : castle
        ? "Z swings. X picks up or drops. Move with the arrows."
        : beacons
          ? "Tap Switch or walk into the portal."
          : patrol
            ? "Watch the guard check the next tile."
            : "Use the arrows to move. Tap ↑ or press Space to jump.";
  function press(k: string) {
    key(k, true);
    key(k, false);
  }
  const needsCode = mode === "Starter" && !book[owner]?.text?.trim();
  const running = !!run && !state.end;
  function begin(trial?: Owner) {
    fail(undefined);
    for (const name of scenes[scene]) {
      const clash = example(name, mode, book[name] ?? {}).conflict;
      if (clash) {
        fail({
          who: name,
          message:
            name + " already uses " + clash + ". Turn off its behaviour to try your version.",
        });
        start(undefined);
        return;
      }
    }
    show(idle);
    setReady(false);
    start({ trial });
  }
  const key = useCallback(
    (name: Input, down: boolean) => {
      const game = active.current;
      if (!game || game.end) return;
      game.key(name, down);
      if (down && name === "jump" && mode === "Mix" && !book.Cat?.disabled) game.jump = true;
    },
    [mode, book.Cat?.disabled],
  );
  useEffect(() => {
    const g = canvas.current?.getContext("2d");
    if (!g) return;
    const level = model.levels[0]!;
    const art = new SceneArt();
    art.draw(g, model, level);
    if (!run) return;
    let closed = false,
      frame = 0,
      session: Session | undefined;
    function stop() {
      closed = true;
      cancelAnimationFrame(frame);
      session?.scripts?.stop();
      active.current = null;
    }
    function problem(message: string) {
      if (closed) return;
      stop();
      const match = Array.from(message.matchAll(/File "([^"]+)", line (\d+)/g))
        .reverse()
        .find((m) => objects.some((o) => m[1] === o));
      const who = objects.find((o) => o === match?.[1]);
      fail({
        who,
        message:
          (who && match ? who + " · line " + match[2] + " · " : "") +
          (message.trim().split("\n").at(-1) ?? "Check your code."),
      });
      start(undefined);
    }
    function keyboard(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const name = vault
        ? /^\d$/.test(e.key) || e.key === "Enter"
          ? e.key
          : e.key === "Backspace"
            ? "Clear"
            : ""
        : e.code === "KeyZ" || (shooting && e.code === "Space")
          ? "action"
          : e.code === "KeyX"
            ? "extra"
            : keys[e.code];
      if (
        !name ||
        (e.type === "keydown" &&
          (e.target as HTMLElement)?.closest?.(".cm-editor, input,textarea,select"))
      )
        return;
      e.preventDefault();
      key(name, e.type === "keydown");
    }
    function clear() {
      for (const k of Object.values(keys)) key(k, false);
    }
    window.addEventListener("keydown", keyboard);
    window.addEventListener("keyup", keyboard);
    window.addEventListener("blur", clear);
    physics()
      .then((body) => {
        if (closed) return;
        const game = new Session(model, model.entry, body, silent);
        session = active.current = game;
        game.scripts = new Bridge(game, problem);
        let last = 0,
          elapsed = 0,
          signature = "",
          attempted = false,
          release = 0,
          started = false;
        const trial = run.trial;
        const draw = (time: number) => {
          if (closed) return;
          try {
            elapsed = Math.min(67, elapsed + (last ? time - last : 17));
            last = time;
            while (elapsed >= 1000 / 60 && !game.end) {
              // Start a short sequence of real inputs only once Python is listening.
              if (game.time >= 1 && !started) {
                started = true;
                setReady(true);
              }
              if (trial && started && !attempted) {
                attempted = true;
                // Quick trials skip collecting the two stars. Wait until on_start has run.
                if (
                  isPath(mode) &&
                  (trial === "Door" || trial === "Game") &&
                  game.game.props.stars === 0
                )
                  game.game.props.stars = 2;
                if (shooting || trial === "Hero" || trial === "Ghost") {
                  key("action", true);
                  key("action", false);
                } else if (trial === "Box") {
                  key("extra", true);
                  key("extra", false);
                  key("right", true);
                  release = game.time + 35;
                } else if (trial === "Switch" || trial === "Beacon") game.tap(192, 166);
                else if (!patrol && !vault) {
                  key(trial === "Cat" ? "jump" : "right", true);
                  release =
                    game.time +
                    (
                      {
                        Star: 21,
                        Cat: 4,
                        Spring: 31,
                        Slime: 32,
                        Door: 18,
                        Game: 18,
                        Portal: 22,
                      } as Partial<Record<Owner, number>>
                    )[trial]!;
                }
              }
              if (release && game.time >= release) {
                key(trial === "Cat" ? "jump" : "right", false);
                release = 0;
              }
              if (patrol) sense(game);
              if (isPath(mode)) senseFloor(game);
              if (game.game.props.opening) {
                game.input.clear();
                game.jump = false;
              }
              game.tick();
              elapsed -= 1000 / 60;
            }
            art.draw(g, game.game, game.level, game);
            const { message, end } = game.status;
            const next = game.trace.at(-1)?.id + "|" + message + end + game.life;
            if (next !== signature) {
              signature = next;
              const entries = game.trace
                .filter(
                  (entry, i, all) => !filter.test(entry.text) && entry.text !== all[i - 1]?.text,
                )
                .slice(-5);
              show({
                stars: Number(game.game.props.stars ?? 0),
                health: Math.max(
                  0,
                  Number(
                    game.player?.props.health ??
                      game.level.items.find((i) => i.object === "Target")?.props.health ??
                      3,
                  ),
                ),
                level: game.level.name,
                typed: String(
                  game.level.items.find((i) => i.object === "Keypad")?.props.typed ?? "",
                ),
                held: !!game.level.items.find((i) => i.object === "Box")?.props.held,
                end: !!end,
                message,
                entries,
              });
            }
            if (game.end) stop();
            else frame = requestAnimationFrame(draw);
          } catch (error) {
            problem(String(error));
          }
        };
        draw(0);
      })
      .catch((error) => problem("Could not start. " + String(error)));
    return () => {
      stop();
      window.removeEventListener("keydown", keyboard);
      window.removeEventListener("keyup", keyboard);
      window.removeEventListener("blur", clear);
    };
  }, [run, model, key, shooting, patrol, vault, mode]);
  return (
    <section className="stage" aria-label="Playground">
      <div className="window">
        <div className="stageTop">
          <strong>{state.level || scene}</strong>
          {scene === "Lantern Pass" && (
            <>
              <span role="status" className="badge" aria-label="Stars">
                <Star size={18} fill="#ffc334" color="#a85314" />
                {state.stars}
              </span>
            </>
          )}
          {(shooting || scene === "Lantern Pass") && (
            <span role="status" className="badge" aria-label="Health">
              <Shield size={17} fill="#82dace" color="#166a62" />
              Health {state.health}
            </span>
          )}
          {castle && <b className="badge">{state.held ? "Carrying box" : "Hands free"}</b>}
          {vault && <output className="pin">{state.typed || "– – –"}</output>}
        </div>
        <div className="game">
          <canvas
            onClick={(e) => {
              if (!ready) return;
              const box = e.currentTarget.getBoundingClientRect();
              active.current?.tap(
                ((e.clientX - box.left) * 384) / box.width,
                ((e.clientY - box.top) * 216) / box.height,
              );
            }}
            width="384"
            height="216"
            aria-label={scene + " preview"}
            ref={canvas}
          />
          {state.message && run && <strong className="bubble">{state.message}</strong>}
          {running && !ready && !state.message && (
            <strong className="bubble">Starting Python…</strong>
          )}
        </div>
        <div className="controls">
          {running ? (
            <button
              className="stop"
              type="button"
              onClick={() => {
                start(undefined);
                show(idle);
              }}
            >
              <Square size={15} fill="currentColor" />
              Stop
            </button>
          ) : (
            <button type="button" className="play" onClick={() => begin()}>
              <Play size={16} fill="currentColor" />
              Play
            </button>
          )}
          <button type="button" className="trial" disabled={needsCode} onClick={() => begin(owner)}>
            {running ? <RotateCcw size={17} /> : <CirclePlay size={18} />}Try {owner}
          </button>
          <div className="pad">
            {shooting && (
              <button type="button" disabled={!running || !ready} onClick={() => press("action")}>
                Fire
              </button>
            )}
            {!shooting &&
              !vault &&
              !patrol &&
              moves
                .filter(([name]) => !castle || name !== "jump")
                .map(([name, Icon, label]) => (
                  <button
                    type="button"
                    disabled={!running || !ready}
                    key={name}
                    aria-label={label}
                    title={label}
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      key(name, true);
                    }}
                    onLostPointerCapture={() => key(name, false)}
                    onClick={(e) => {
                      if (!e.detail) {
                        key(name, true);
                        key(name, false);
                      }
                    }}
                  >
                    <Icon size={20} />
                  </button>
                ))}
          </div>
        </div>
        {castle && (
          <div className="extras">
            <button type="button" disabled={!running || !ready} onClick={() => press("action")}>
              Swing · Z
            </button>
            <button type="button" disabled={!running || !ready} onClick={() => press("extra")}>
              {state.held ? "Drop" : "Carry"} · X
            </button>
          </div>
        )}
        {beacons && (
          <div className="extras">
            <button
              type="button"
              disabled={!running || !ready}
              onClick={() => active.current?.tap(192, 166)}
            >
              Tap switch
            </button>
          </div>
        )}
        {patrol && (
          <div className="extras">
            <button
              type="button"
              onClick={() => {
                moveWall(wall === 272 ? 224 : 272);
                begin(owner);
              }}
            >
              Move wall {wall === 272 ? "closer" : "back"}
            </button>
          </div>
        )}
        {vault && (
          <div className="digits">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "Clear", "Enter"].map((n) => (
              <button type="button" key={n} disabled={!running || !ready} onClick={() => press(n)}>
                {n}
              </button>
            ))}
          </div>
        )}
      </div>
      {fault ? (
        <div className="fault" role="alert">
          <b>Python paused</b>
          <p>{fault.message}</p>
          {fault.who && fault.who !== owner && (
            <button type="button" onClick={() => fault.who && pick(fault.who)}>
              Open {fault.who}
            </button>
          )}
        </div>
      ) : (
        <div className="story">
          <h3>{run ? "What happened" : "Your turn"}</h3>
          {run ? (
            <>
              <ol>
                {state.entries.map((entry) => (
                  <li key={entry.id}>{entry.text}</li>
                ))}
              </ol>
              {!state.entries.length && <p>{prompt}</p>}
            </>
          ) : (
            <>
              <p>
                {needsCode
                  ? "Tap Add starter code to give " +
                    owner +
                    " an event. Then try it and change a line."
                  : rules[owner].try}
              </p>
              <small>
                {prompt} {!needsCode && "Tap Try " + owner + " for a quick test."}
              </small>
            </>
          )}
        </div>
      )}
    </section>
  );
}
