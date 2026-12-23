import { Check, Circle, Heart, Play, Star, X } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Player } from "../../src/runtime/Player";
import { artList, described, library, progress } from "./design";
import { useLab } from "./editor";
import { ObjectTools, Tune } from "./parts";
import { Landscape, Sprite } from "./scene";

export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const el = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = el.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog className="modal" ref={el} aria-label={title} onCancel={close}>
      <div className="row">
        <h2>{title}</h2>
        <button type="button" aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function HeartButton({
  liked,
  click,
  name,
}: {
  liked?: boolean;
  click: () => void;
  name: string;
}) {
  return (
    <button
      className="heart"
      type="button"
      aria-label={`Favourite ${name}`}
      aria-pressed={!!liked}
      onClick={click}
    >
      <Heart fill={liked ? "currentColor" : "none"} />
    </button>
  );
}
export function Task() {
  return (
    <div className="task">
      <Sprite def={library.Slime!} />
      <span>
        <b>Try the same task in every demo</b>
        <small>Give Slime 1 Patrol and Bounce. Press Play and run right into the slime.</small>
      </span>
    </div>
  );
}
function Rating() {
  const { data, update, open } = useLab();
  const f = data.feedback;
  const [score, rate] = useState(f.score ?? 0);
  const [note, write] = useState(f.note ?? "");
  return (
    <>
      <h3>How easy was this editor?</h3>
      <div className="rates">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            type="button"
            aria-label={`${n} stars`}
            aria-pressed={score === n}
            onClick={() => rate(n)}
            key={n}
          >
            <Star fill={n <= score ? "#ffce56" : "none"} />
          </button>
        ))}
      </div>
      <div className="row">
        <small>Tricky</small>
        <small>Very easy</small>
      </div>
      <label>
        What worked? What got in the way?
        <textarea rows={3} value={note} onChange={(e) => write(e.target.value)} />
      </label>
      <p>Only saved in this browser.</p>
      <button
        type="button"
        className="primary"
        onClick={() => {
          update({ feedback: { ...f, score, note } });
          open(undefined);
        }}
      >
        Save rating
      </button>
    </>
  );
}
const examples = [
  ["on_start", 'def on_start(self):\n    show_message("Ready to run!")'],
  ["on_tap", 'def on_tap(self):\n    play_sound("jump")\n    show_message("You found me!")'],
  [
    "on_collision",
    'def on_collision(self, other):\n    if other is player:\n        play_sound("win")\n        show_message("Boing!")',
  ],
] as const;
function Python() {
  const { def, data, open, change } = useLab();
  const [code, write] = useState(def.code);
  function save(play: boolean) {
    change(
      (d) => {
        d.code = code;
      },
      { tested: play && progress(data).slice(0, 2).every(Boolean) },
    );
    open(play ? "play" : undefined);
  }
  return (
    <>
      <p>
        {described(def)} stays on. Add a Python event to do something extra when you press Play.
      </p>
      <div className="samples">
        {examples.map(([name, script]) => (
          <button
            type="button"
            key={name}
            disabled={code.includes(`def ${name}(`)}
            onClick={() => {
              const sample =
                def.id === "Cat" && name === "on_collision"
                  ? 'def on_collision(self, other):\n    show_message("I found " + other.name)'
                  : script;
              write((code ? `${code.trimEnd()}\n\n` : "") + sample);
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <textarea
        wrap="off"
        className="python"
        aria-label="Python script"
        rows={9}
        value={code}
        autoCapitalize="none"
        spellCheck={false}
        autoCorrect="off"
        onKeyDown={(e) => {
          if (e.key !== "Tab" || e.shiftKey) return;
          e.preventDefault();
          const area = e.currentTarget;
          area.setRangeText("    ", area.selectionStart, area.selectionEnd, "end");
          write(area.value);
        }}
        onChange={(e) => write(e.target.value)}
      />
      <p>
        <code>self</code> is {def.name}.{" "}
        {def.id === "Cat"
          ? "Try on_start to show a greeting."
          : "Use on_collision to react to the cat."}
      </p>
      <div className="row">
        <button type="button" onClick={() => save(false)}>
          Save
        </button>
        <button type="button" className="primary" onClick={() => save(true)}>
          <Play />
          Save &amp; play
        </button>
      </div>
    </>
  );
}
export function Dialogs() {
  const { dialog, open, startPlacement, level, change, game, def, reset, data, demo } = useLab();
  const close = () => open(undefined);
  if (!dialog) return null;
  if (dialog === "play") return <Player game={game} start={game.entry} close={close} />;
  const title = {
    goal: "Test task",
    reset: "Start this demo again?",
    rating: `Rate ${demo.name}`,
    object: def.name,
    python: `${def.name} · Python`,
    add: "Add an object",
    look: "Pick a backdrop",
  }[dialog];
  return (
    <Modal title={title} close={close}>
      {dialog === "goal" && (
        <>
          <Task />
          {["Give Slime 1 Patrol", "Add Bounce on touch", "Press Play with both on"].map(
            (text, i) => {
              const done = progress(data)[i];
              return (
                <p className="progress" key={text}>
                  {done ? <Check /> : <Circle />}
                  {text}
                </p>
              );
            },
          )}
          <p>Each demo saves separately. Rate it or tap the heart to remember your favourite.</p>
        </>
      )}
      {dialog === "reset" && (
        <>
          <p>
            Reset the level and code in {demo.name}. Your rating and the other demos will stay as
            they are.
          </p>
          <button type="button" className="primary" onClick={reset}>
            Reset demo
          </button>
        </>
      )}
      {dialog === "rating" && <Rating />}
      {dialog === "object" && (
        <>
          <div className="row objTitle">
            <Sprite def={def} />
            {described(def)}
          </div>
          <ObjectTools />
          <Tune />
        </>
      )}
      {dialog === "python" && <Python />}
      {dialog === "add" && (
        <>
          <p>Pick one, then tap the map to place it.</p>
          <div className="library">
            {artList.map((art) => (
              <button type="button" key={art} onClick={() => startPlacement({ art })}>
                <Sprite def={library[art]!} />
                {art}
              </button>
            ))}
          </div>
        </>
      )}
      {dialog === "look" && (
        <div className="scenes">
          {(["Lagoon", "Meadow", "Twilight", "Tundra", "Badlands", "Harbour"] as const).map(
            (theme) => (
              <button
                type="button"
                aria-pressed={theme === level.theme}
                key={theme}
                onClick={() => {
                  if (theme !== level.theme)
                    change((_, g) => {
                      g.levels[0]!.theme = theme;
                    });
                  close();
                }}
              >
                <Landscape theme={theme} />
                {theme}
              </button>
            ),
          )}
        </div>
      )}
    </Modal>
  );
}
