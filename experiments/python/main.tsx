import "@fontsource-variable/dm-sans";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Code2,
  Gamepad2,
  Lightbulb,
  Minus,
  Plus,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { image } from "../../src/editor/art";
import { Thumb } from "../../src/editor/ui";
import { useSyntax } from "../../src/python/syntax";
import { helpersFor, isPath, pathLabels, usesKit } from "./paths";
import {
  type Book,
  challenges,
  type Draft,
  example,
  type Mode,
  modes,
  type Owner,
  objects,
  pictures,
  rules,
  sceneFor,
  scenes,
} from "./rules";
import { Script } from "./Script";
import { Stage } from "./Stage";
import { Tools } from "./Tools";
import "./lab.css";

function Rule({
  owner,
  mode,
  draft,
  update,
  companions,
}: {
  owner: Owner;
  mode: Mode;
  draft: Draft;
  update: (d: Draft, include?: boolean) => void;
  companions: Owner[];
}) {
  const rule = rules[owner];
  const data = example(owner, mode, draft);
  const { conflict, full, source, native, generated, text, value, bodies, helpers } = data;
  const path = isPath(mode);
  const convert = mode === "Convert" && !draft.converted;
  const inside = mode === "Inside";
  const [open, peek] = useState(false);
  const problem = useSyntax(path ? text : source, true);
  const [undo, setUndo] = useState<Draft>();
  const [reset, bump] = useState(0);
  function patch(d: Draft, include?: boolean) {
    setUndo(undefined);
    update({ ...draft, ...d }, include);
  }
  const knob = rule.knob;
  const fixed = mode === "Events";
  return (
    <section className="rule" key={reset}>
      <div className="heading">
        <h2>{rule.title}</h2>
        <button
          type="button"
          className="subtle"
          onClick={() => {
            if (undo) {
              update(undo);
              setUndo(undefined);
            } else {
              setUndo(draft);
              update(
                draft.converted
                  ? { converted: draft.converted }
                  : mode === "Starter"
                    ? { text: "" }
                    : {},
              );
            }
            bump(reset + 1);
          }}
        >
          <RotateCcw />
          {undo ? "Undo reset" : "Reset"}
        </button>
      </div>
      <p className="tip">
        {mode === "Starter" && !text.trim()
          ? "Start with an empty script. Tap Add starter code to see which events make this work."
          : path && owner === "Cat"
            ? "Space and ↑ both mean jump. Check for ground under the cat’s feet to prevent a second jump in midair."
            : rule.tip}
      </p>
      {(native || inside || convert) && (
        <div className="native">
          <span>Behaviour</span>
          <b>{rule.part}</b>
          <button
            type="button"
            role="switch"
            aria-checked={!draft.disabled}
            aria-label={rule.part + " behaviour"}
            onClick={() => patch({ disabled: !draft.disabled })}
          >
            {!draft.disabled ? (
              <>
                <Check />
                On
              </>
            ) : (
              "Off"
            )}
          </button>
        </div>
      )}
      {"tools" in data && usesKit(mode) && (
        <Tools
          tools={data.tools}
          owner={owner}
          starter={mode === "Starter"}
          text={text}
          patch={patch}
          companions={companions}
        />
      )}
      {(native || generated || usesKit(mode)) && knob && (
        <div className="setting">
          <strong>{knob.name}</strong>
          <button
            type="button"
            aria-label={"Decrease " + knob.name}
            disabled={draft.disabled || value <= knob.low}
            onClick={() => patch({ value: Math.max(knob.low, value - knob.step) })}
          >
            <Minus />
          </button>
          <output>{value}</output>
          <button
            type="button"
            aria-label={"Increase " + knob.name}
            disabled={draft.disabled || value >= knob.high}
            onClick={() => patch({ value: Math.min(knob.high, value + knob.step) })}
          >
            <Plus />
          </button>
        </div>
      )}
      {convert && (
        <div className="convert">
          <p>
            Keep these settings as Python. This permanently replaces the behaviour for {owner} in
            this draft.
          </p>
          <button
            type="button"
            className="accent"
            disabled={draft.disabled}
            onClick={() => patch({ converted: full })}
          >
            Convert to Python <ArrowRight />
          </button>
        </div>
      )}
      {draft.converted && (
        <p className="note">Python now controls {owner}. Reset restores the converted script.</p>
      )}
      {inside && (
        <button type="button" aria-expanded={open} className="look" onClick={() => peek(!open)}>
          <Code2 />
          {open ? "Hide Python" : "View Python"} <ChevronDown />
        </button>
      )}
      {inside && open && (
        <p className="note">
          {draft.disabled
            ? "This code is off. Turn the behaviour on to run it."
            : "This is the code that runs. Change a setting to see it update."}
        </p>
      )}
      {native && !rule.extra && (
        <details>
          <summary>
            See the behaviour code <ChevronDown />
          </summary>
          <Script owner={owner} source={full} />
        </details>
      )}
      {conflict && (
        <div className="warning" role="alert">
          {rule.part} already uses {conflict}. Turn the behaviour off to try your version.
        </div>
      )}
      {problem && (
        <div className="warning" role="alert">
          {fixed ? "Full script, line" : "Line"} {problem.line} · {problem.message}
        </div>
      )}
      {convert || (inside && !open) ? null : fixed ? (
        <>
          {rule.methods.map((method, i) => (
            <div key={method.header} className="event">
              <h3>{method.title}</h3>
              <code>def {method.header}:</code>
              {method.guard && <code>{"    if " + method.guard + ":"}</code>}
              <Script
                source={bodies[i]!}
                owner={owner}
                body
                change={(s) => patch({ bodies: bodies.map((v, k) => (k === i ? s : v)) })}
              />
            </div>
          ))}
          <details>
            <summary>
              See the full Python script <ChevronDown />
            </summary>
            <Script source={source} owner={owner} />
          </details>
        </>
      ) : (
        <>
          <div className="codeHead">
            <Code2 size={18} />
            <strong>
              {inside
                ? "Behaviour code"
                : usesKit(mode)
                  ? "Your events"
                  : native
                    ? "Extra Python"
                    : generated
                      ? "Python from settings"
                      : mode === "Helpers" && !draft.expanded
                        ? "Helper calls"
                        : "Python"}
            </strong>
            {generated && !inside ? (
              <button
                type="button"
                onClick={() => patch({ custom: true, text: draft.text ?? source })}
              >
                {draft.text !== undefined ? "Resume my code" : "Edit Python"}
                <ArrowRight />
              </button>
            ) : mode === "Reveal" && draft.custom ? (
              <button type="button" onClick={() => patch({ custom: false })}>
                Use settings
              </button>
            ) : null}
          </div>
          {mode === "Reveal" && draft.custom && (
            <p className="note">
              Your script runs on its own. Switch back to settings to compare. Your edits will stay
              here.
            </p>
          )}
          {native && (
            <p className="note">
              {draft.disabled
                ? "Behaviour off. Only the script below runs."
                : "This script runs alongside " +
                  rule.part +
                  ". Turn the behaviour off to see what it does."}
            </p>
          )}
          <Script
            key={String(generated)}
            tips={"tips" in data ? data.tips : undefined}
            owner={owner}
            source={text}
            change={generated ? undefined : (s) => patch({ text: s })}
          />
          {helpers && !draft.expanded && (
            <details className="helper">
              <summary>
                How the helper works <ChevronDown />
              </summary>
              <Script owner={owner} source={helpers} />
              <button
                type="button"
                className="accent"
                onClick={() => patch({ text: source, expanded: true })}
              >
                Edit the helper too <ArrowRight />
              </button>
            </details>
          )}
        </>
      )}
      {!convert && (!inside || open) && (
        <details className="words">
          <summary>
            <Lightbulb />
            What do these words mean? <ChevronDown />
          </summary>
          {[
            [
              "self",
              owner === "Game"
                ? "The game itself."
                : "The " + owner + " that is running this code.",
            ],
            ...("tips" in data ? data.tips : []),
            ["def", "Give a function a name. The indented lines belong to it."],
            ["if", "Run the lines underneath only if the test is true."],
            ["other", "The object that touched this one."],
            [
              "player",
              owner === "Box" || owner === "Ghost"
                ? "The hero you control."
                : "The cat you control.",
            ],
            ["speed", "How many pixels the player travels in one second."],
            ["on_start", "Runs once when this object appears."],
            ["on_tap", "Runs when you tap this object."],
            ["cancel_timer", "Stop a message that is waiting to be sent."],
            ["*=", "Multiply the current number. Times −1 reverses direction."],
            ["<=", "Less than or equal to."],
            ["wait", "How many steps to stand still. Starts at 0."],
            ["lit", "True makes the beacon glow. False turns it off."],
            ["is_pressed", "True for as long as a button stays down."],
            ["on_update", "Runs once per step. There are 60 steps in one second of game time."],
            ["on_key_press", "Runs once when you press a button."],
            [
              "on_message",
              "Runs when a message arrives. The message name and its value travel together.",
            ],
            ["send(", "Send a name and a value to one receiver."],
            ["on_collision", "Runs once when two objects first touch."],
            ["+=", "Add to what is already there."],
            ["-=", "Subtract from what is already there."],
            ["==", "Check whether two values are equal."],
            [">=", "At least this much."],
            ["stars", "A number stored on Game. It starts at zero."],
            ["health", "A property on the cat or the target. Each starts with 3."],
            ["wall_ahead", "The guard can see a solid tile in front."],
            ["edge_ahead", "The next step has no floor to stand on."],
            ["spawn", "Create a new object at x and y."],
            ["fly(", "Move by two speeds for a number of seconds."],
            ["typed", "The text collected by the keypad so far."],
            ["held", "True when carried. False on the ground."],
            ["touching", "Check whether the named object is touching me."],
            ["after(", "Wait this many seconds, then send myself a message."],
            ["opening", "Start the door animation in this scene."],
            ["entering", "Walk the cat through the open door."],
            ["broadcast", "Send a message to every listening object."],
            ["load_level", "Start the named level."],
            ["swing", "How many animation steps remain in a sword swing."],
            ["direction", "1 walks right and −1 walks left."],
            [".x", "Distance in pixels from the left edge."],
            [".y", "Distance in pixels down from the top."],
            ["destroy", "Remove this copy for this playthrough."],
            ["jump(", "Push the cat up. Gravity brings it down."],
            ["show_message", "Display text above the game."],
            ["finish", "End the game. Show a message separately."],
          ]
            .filter(([word]) => (path ? text : source).includes(word!))
            .map(([word, tip]) => (
              <div key={word}>
                <code>{word?.replace(/\($/, "")}</code>
                <span>{tip}</span>
              </div>
            ))}
        </details>
      )}
    </section>
  );
}
function locationMode() {
  return modes.find(([name]) => location.hash === "#" + name)?.[0] ?? "Reveal";
}
type Library = Partial<Record<Mode, Book>>;
const storeKey = "python-playground-drafts-1";
function load(): Library {
  try {
    return JSON.parse(localStorage.getItem(storeKey) ?? "{}") ?? {};
  } catch {
    return {};
  }
}
const empty: Book = {};
function Lab() {
  const [mode, setMode] = useState<Mode>(locationMode);
  const [owner, pick] = useState<Owner>(() => {
    const requested = new URLSearchParams(location.search).get("example");
    return objects.find((name) => name === requested) ?? "Cat";
  });
  useEffect(() => {
    const url = new URL(location.href);
    url.searchParams.set("example", owner);
    history.replaceState(null, "", url);
  }, [owner]);
  const current =
    challenges.find(([, name]) => name === owner)?.[1] ??
    (
      { Target: "Ship", Bolt: "Ship", Ghost: "Hero", Door: "Game", Beacon: "Switch" } as Partial<
        Record<Owner, Owner>
      >
    )[owner];
  const [library, save] = useState<Library>(load);
  const [revision, bump] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const change = () => setMode(locationMode());
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  const book = library[mode] ?? empty;
  const draft = book[owner] ?? {};
  const second = isPath(mode);
  const companions = scenes[sceneFor(owner)].filter((name) => name !== owner && !book[name]);
  function update(next: Draft, include?: boolean) {
    const revised: Book = { ...book, [owner]: next };
    if (include)
      for (const name of companions)
        revised[name] = { text: helpersFor(name, rules[name], {})[0]!.events.join("\n\n") };
    const data = { ...library, [mode]: revised };
    save(data);
    bump((n) => n + 1);
    try {
      localStorage.setItem(storeKey, JSON.stringify(data));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }
  return (
    <main>
      <header>
        <div className="logo">
          <Gamepad2 />
        </div>
        <h1>Python playground</h1>
        <label className="interaction">
          Example
          <select
            aria-label="Interaction"
            value={current}
            onChange={(e) => pick(e.target.value as Owner)}
          >
            {challenges.map(([name, id]) => (
              <option value={id} key={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <a className="rounds" href={second ? "#Reveal" : "#Full"}>
          {second ? "Earlier styles A–E" : "New styles F–J"} <ArrowRight size={15} />
        </a>
        <small>
          {failed ? "Couldn’t save · keep this tab open" : "Separate drafts for each style"}
        </small>
      </header>
      <nav aria-label="Coding styles">
        {modes.slice(second ? 5 : 0, second ? 10 : 5).map(([name], i) => (
          <a key={name} href={"#" + name} aria-current={mode === name ? "page" : undefined}>
            <b>{(second ? "FGHIJ" : "ABCDE")[i]}</b>
            {second ? pathLabels[i] : name}
          </a>
        ))}
      </nav>
      <div className="intro">
        <Sparkles size={18} />
        {modes.find(([name]) => name === mode)?.[1]}
      </div>
      <div className="workspace">
        <Stage key={mode + owner + revision} owner={owner} mode={mode} book={book} pick={pick} />
        <section className="inspector" aria-label="Object type rules">
          <div className="objects">
            {scenes[sceneFor(owner)].map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={owner === name}
                onClick={() => pick(name)}
              >
                {name === "Game" ? <Gamepad2 /> : <Thumb img={image(pictures[name]!)} />}
                {name}
              </button>
            ))}
          </div>
          <Rule
            companions={companions}
            key={mode + owner}
            owner={owner}
            mode={mode}
            draft={draft}
            update={update}
          />
        </section>
      </div>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<Lab />);
