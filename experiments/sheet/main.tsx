import "@fontsource-variable/dm-sans";
import { Gamepad2, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { image } from "../../src/editor/art";
import { Thumb } from "../../src/editor/ui";
import { useSyntax } from "../../src/python/syntax";
import { Script } from "../python/Script";
import {
  art,
  configure,
  fields,
  initial,
  inspect,
  type Kind,
  label,
  locals,
  type Project,
  pieces,
  places,
  type Row,
  row,
  triggers,
  types,
  upgrade,
  wrap,
} from "./model";
import { Play } from "./Play";
import "../python/lab.css";
import "./sheet.css";

function Icon({ type }: { type: Kind }) {
  return <Thumb img={image(art.objects[type]!)} />;
}
const styles = ["List", "Pairs", "Scene"];
function view() {
  return Math.max(0, styles.indexOf(location.hash.slice(1)));
}
function load(): Project {
  try {
    const saved = localStorage.getItem("event-sheet-4") ?? localStorage.getItem("event-sheet-3");
    if (saved) return JSON.parse(saved);
    const old = localStorage.getItem("event-sheet-2");
    return old ? upgrade(JSON.parse(old)) : initial();
  } catch {
    return initial();
  }
}
function Picker({
  name,
  value,
  choose,
  omit,
}: {
  name: string;
  value: Kind;
  choose: (t: Kind) => void;
  omit?: Kind;
}) {
  return (
    <label className="picker">
      <Icon type={value} />
      <select aria-label={name} value={value} onChange={(e) => choose(e.target.value as Kind)}>
        {types
          .filter((t) => t !== omit)
          .map((t) => (
            <option key={t}>{t}</option>
          ))}
      </select>
    </label>
  );
}
function Editor({
  r,
  change,
  remove,
}: {
  r: Row;
  change: (p: Partial<Row>) => void;
  remove: () => void;
}) {
  const check = inspect(r);
  const names = check.problem ? locals(r) : check.names;
  function set(patch: Partial<Row>) {
    change(configure(r, patch));
  }
  const tips: [string, string][] = [
    ...(r.when === "level"
      ? []
      : names.map((n): [string, string] => [n + ".destroy()", "Remove this " + n + " only."])),
    ["game.coins += 1", "Count a coin."],
    ["level.cat_1.jump(340)", "Launch the cat."],
    ['show_message("Hello!")', "Show words."],
    ["game.finish()", "End play."],
    ...pieces.map(
      (p) => ["level." + p.id + ".x += 8", "Move " + p.id + " right."] as [string, string],
    ),
  ];
  const issue = useSyntax(r.code, true);
  const missing = types
    .map((t) => t.toLowerCase())
    .find((n) => !names.includes(n) && new RegExp("\\b" + n + "\\.").test(r.code));
  return (
    <div className="editor">
      <div className="trigger">
        <select
          aria-label="Trigger"
          value={r.when}
          onChange={(e) =>
            set({ when: e.target.value as Row["when"], only: "", target: undefined })
          }
        >
          {Object.entries(triggers).map(([id, [title]]) => (
            <option value={id} key={id}>
              {title}
            </option>
          ))}
        </select>
        {r.when === "level" ? (
          <select
            aria-label="Which level"
            value={r.target || ""}
            onChange={(e) => change({ target: e.target.value })}
          >
            <option value="">Any level</option>
            {places.map((place) => (
              <option key={place}>{place}</option>
            ))}
          </select>
        ) : r.when === "jump" ? (
          <strong>Cat</strong>
        ) : (
          <Picker
            name="First type"
            value={r.a}
            choose={(a) => set({ a, b: a === r.b ? r.a : r.b, only: "" })}
          />
        )}
        {r.when === "collision" && (
          <>
            <span>+</span>
            <Picker
              name="Second type"
              value={r.b}
              omit={r.a}
              choose={(b) => set({ b, only: "" })}
            />
            {r.b === "Coin" && (
              <select
                aria-label="Which coin"
                value={r.only}
                onChange={(e) => change({ only: e.target.value })}
              >
                <option value="">Any coin</option>
                {pieces
                  .filter((p) => p.type === "Coin")
                  .map((p) => (
                    <option key={p.id}>{p.id}</option>
                  ))}
              </select>
            )}
          </>
        )}
      </div>
      {r.when === "level" && (
        <p className="hint">
          Try{" "}
          {["name", ...Object.keys(fields(r.target))].map((key) => (
            <code key={key}>
              {names[0]}.{key}{" "}
            </code>
          ))}
        </p>
      )}
      {check.problem ? (
        <p role="alert" className="warning">
          {check.problem}
        </p>
      ) : issue ? (
        <p className="warning">
          Line {issue.line} · {issue.message}
        </p>
      ) : missing ? (
        <p className="warning">
          There’s no {missing} parameter. Use {names.join(" or ")} or level.{missing}_1.
        </p>
      ) : null}
      <Script
        body
        sheet
        owner="Cat"
        tips={tips}
        source={r.code}
        change={(code) => change({ code })}
      />
      <div className="actions">
        <button type="button" onClick={() => change({ off: !r.off })}>
          {r.off ? "Enable event" : "Disable event"}
        </button>
        <button type="button" onClick={remove}>
          Delete event
        </button>
      </div>
    </div>
  );
}
function Lab() {
  const [adding, ask] = useState(false);
  const [mode, switchTo] = useState(view);
  const [p, save] = useState(load);
  const [active, select] = useState(0);
  const [motion, setMotion] = useState<Kind>("Cat");
  const [first, setFirst] = useState<Kind>();
  const [undo, remember] = useState<Project>();
  const [failed, fail] = useState(false);
  useEffect(() => {
    const go = () => {
      switchTo(view());
      setFirst(undefined);
    };
    window.addEventListener("hashchange", go);
    return () => window.removeEventListener("hashchange", go);
  }, []);
  function commit(next: Project, keep = true) {
    if (keep) remember(p);
    save(next);
    try {
      localStorage.setItem("event-sheet-4", JSON.stringify(next));
      fail(false);
    } catch {
      fail(true);
    }
  }

  function add(r: Row) {
    ask(false);
    select(p.rows.length);
    commit({ ...p, rows: [...p.rows, wrap(r)] });
    if (mode === 0)
      requestAnimationFrame(() =>
        document.querySelector(".editor")?.parentElement?.scrollIntoView({ block: "nearest" }),
      );
  }
  function pair(a: Kind, b: Kind, id = "") {
    const index = p.rows.findIndex(
      (r) =>
        r.when === "collision" &&
        ((r.a === a && r.b === b) || (r.b === a && r.a === b)) &&
        r.only === id,
    );
    if (index >= 0) select(index);
    else add({ ...row(a, b), only: id });
  }
  function choose(t: Kind) {
    if (!first || first === t) {
      setFirst(first === t ? undefined : t);
      return;
    }
    pair(first, t);
    setFirst(undefined);
  }
  const id = p.place + motion;
  const special = p.overrides[id];
  const m = special ?? p.motion[motion];
  function move(part: Partial<typeof m>) {
    if (special) return commit({ ...p, overrides: { ...p.overrides, [id]: { ...m, ...part } } });
    commit({ ...p, motion: { ...p.motion, [motion]: { ...m, ...part } } });
  }
  const selected = p.rows[active];
  function event(r: Row, i: number) {
    const open = active === i;
    return (
      <section className="eventrow" key={i}>
        <button
          type="button"
          className="rowLabel"
          aria-expanded={open}
          onClick={() => {
            ask(false);
            select(open ? -1 : i);
          }}
        >
          <b>{i + 1}</b>
          {r.when === "level" ? <Gamepad2 size={20} /> : <Icon type={r.a} />}
          {label(r)}
          {r.when === "collision" && <Icon type={r.b} />}
          <span>
            {r.off ? "Off" : ""} {open ? "▴" : "▾"}
          </span>
        </button>
        {open && (
          <Editor
            r={r}
            change={(part) =>
              commit({ ...p, rows: p.rows.map((e) => (e === r ? { ...e, ...part } : e)) })
            }
            remove={() => {
              commit({ ...p, rows: p.rows.filter((e) => e !== r) });
              select(-1);
            }}
          />
        )}
      </section>
    );
  }
  return (
    <main>
      <header>
        <div className="logo">
          <Gamepad2 />
        </div>
        <h1>Event sheets</h1>
        <select
          aria-label="Level"
          value={p.place}
          onChange={(e) => {
            const place = e.target.value;
            commit({ ...p, place }, false);
            setFirst(undefined);
          }}
        >
          {places.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        <small>{failed ? "Draft could not be saved" : "One game · three views"}</small>
        <button
          className="back"
          type="button"
          disabled={!undo}
          onClick={() => {
            if (undo) commit(undo, false);
            remember(undefined);
          }}
        >
          Undo
        </button>
      </header>
      <nav aria-label="Sheet styles">
        {styles.map((v, i) => (
          <a href={"#" + v} aria-current={i === mode ? "page" : undefined} key={v}>
            <b>{"ABC"[i]}</b>
            {v}
          </a>
        ))}
      </nav>
      <p className="intro">
        {
          [
            "Choose a trigger, pick the objects and write the Python.",
            "Pick two types where their row and column meet. A number opens a rule. + creates one.",
            "Tap two different types on the map while stopped, or use the pictures below.",
          ][mode]
        }
      </p>
      <div className="workspace">
        <section className="stage">
          <Play
            key={JSON.stringify(p)}
            project={p}
            pick={mode === 2 ? (piece) => choose(piece.type) : undefined}
          />
          <div className="motion">
            <h3>Object type · movement</h3>
            <div className="trigger">
              <Picker name="Movement type" value={motion} choose={setMotion} />
              <strong>
                {motion === "Cat" ? "Platform controls" : m.speed ? "Patrol" : "Still"}
              </strong>
            </div>
            <label>
              Settings
              <select
                aria-label="Movement scope"
                value={special ? "level" : "game"}
                onChange={(e) => {
                  const overrides = { ...p.overrides };
                  if (e.target.value === "level") overrides[id] = { ...m };
                  else delete overrides[id];
                  commit({ ...p, overrides });
                }}
              >
                <option value="game">Use game settings</option>
                <option value="level">This level only</option>
              </select>
            </label>
            <label>
              Speed{" "}
              <input
                type="range"
                aria-label="Speed"
                min={motion === "Cat" ? 60 : 0}
                max={motion === "Cat" ? 240 : 100}
                step="2"
                value={m.speed}
                onChange={(e) => move({ speed: +e.target.value })}
              />
              {m.speed}
            </label>
            {motion === "Cat" ? (
              <label>
                Jump{" "}
                <input
                  type="range"
                  aria-label="Jump"
                  min="120"
                  max="480"
                  step="20"
                  value={m.jump}
                  onChange={(e) => move({ jump: +e.target.value })}
                />
                {m.jump}
              </label>
            ) : (
              <>
                <label>
                  Direction{" "}
                  <select
                    value={m.left ? "Left" : "Right"}
                    onChange={(e) => move({ left: e.target.value === "Left" })}
                  >
                    <option>Left</option>
                    <option>Right</option>
                  </select>
                </label>
                {!!m.speed && (
                  <label>
                    Range{" "}
                    <input
                      type="range"
                      min="4"
                      max="64"
                      value={m.range}
                      onChange={(e) => move({ range: +e.target.value })}
                    />
                    {m.range}
                  </label>
                )}
              </>
            )}
          </div>
        </section>
        <section className="inspector">
          <div className="title">
            <h2>Events</h2>
            <button
              className="accent"
              type="button"
              aria-expanded={adding}
              onClick={() => {
                ask(!adding);
                select(-1);
              }}
            >
              <Plus />
              {adding ? "Cancel" : "Add event"}
            </button>
          </div>
          {adding && (
            <div className="choose">
              <h3>What happens first?</h3>
              {Object.entries(triggers).map(([key, [title]]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() =>
                    add({
                      ...row("Cat", "Coin"),
                      when: key as Row["when"],
                      code: key === "level" ? "show_message(level.name)" : "pass",
                    })
                  }
                >
                  {title}
                </button>
              ))}
            </div>
          )}
          {mode === 1 && (
            <div className="matrix">
              <span />
              {types.map((t) => (
                <strong key={t}>{t}</strong>
              ))}
              {types.map((a) => [
                <strong key={a}>{a}</strong>,
                ...types.map((b) => {
                  const index = p.rows.findIndex(
                    (r) =>
                      r.when === "collision" &&
                      !r.only &&
                      ((r.a === a && r.b === b) || (r.a === b && r.b === a)),
                  );
                  return (
                    <button
                      type="button"
                      key={a + b}
                      disabled={a === b}
                      aria-label={a + " and " + b}
                      aria-pressed={index >= 0 && index === active}
                      onClick={() => pair(a, b)}
                    >
                      {a === b ? "–" : index >= 0 ? index + 1 : "+"}
                    </button>
                  );
                }),
              ])}
            </div>
          )}
          {mode === 2 && (
            <div className="scene">
              <h3>{first ? first + " touches …" : "Choose the first type"}</h3>
              <div className="names">
                {types.map((t) => (
                  <button
                    type="button"
                    key={t}
                    aria-pressed={first === t}
                    onClick={() => choose(t)}
                  >
                    <Icon type={t} />
                    {t}
                  </button>
                ))}
              </div>
            </div>
          )}
          {mode !== 0 && selected && event(selected, active)}
          {p.rows.map((r, i) => (mode !== 0 && i === active ? null : event(r, i)))}
          {!p.rows.length && <p>Tap Add event to create your first rule.</p>}
        </section>
      </div>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<Lab />);
