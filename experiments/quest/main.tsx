import "@fontsource-variable/dm-sans";
import { ChevronDown, Gamepad2, Plus, Undo2 } from "lucide-react";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { Script } from "../python/Script";
import {
  args,
  display,
  header,
  initial,
  issue,
  keys,
  make,
  places,
  type Rule,
  rename,
  type Trigger,
  title,
  triggers,
  types,
} from "./rules";
import { Stage } from "./Stage";
import "../python/lab.css";
import "./quest.css";

const store = "key-quest-v1";
function load(): Rule[][] {
  try {
    return JSON.parse(localStorage.getItem(store) ?? "null") ?? initial();
  } catch {
    return initial();
  }
}
function Picker({
  label,
  value,
  list,
  set,
}: {
  label: string;
  value: string;
  list: string[];
  set: (s: string) => void;
}) {
  return (
    <select aria-label={label} value={value} onChange={(e) => set(e.target.value)}>
      {list.map((t) => (
        <option key={t} value={t}>
          {label === "Target" ? display(t) : t}
        </option>
      ))}
    </select>
  );
}
function Editor({
  r,
  change,
  remove,
  two,
}: {
  r: Rule;
  change: (r: Rule) => void;
  remove: () => void;
  two: boolean;
}) {
  function update(p: Partial<Rule>) {
    const n = { ...r, ...p };
    if (n.when === "touch" && n.other === n.target) n.other = n.target === "Cat" ? "Key" : "Cat";
    if (header(n) !== header(r) && r.code.startsWith(header(r))) {
      n.code = rename(r, n);
    }
    change(n);
  }
  const who = r.code.match(/^def \w+\(\s*(\w+)/)?.[1] ?? args(r)[0]!;
  const tips: [string, string][] = [
    ['show_message("Hello!")', "Show some words."],
    ["game.restart_level()", "Try this level again."],
  ];
  if (r.target.startsWith("Cat") && r.when !== "start")
    tips.unshift(
      [who + ".jump(9)", "Jump higher with a bigger number."],
      [who + ".health -= 1", "Lose one health."],
      [`sword = level.create_object("Sword", ${who}.x, ${who}.y)`, "Make a sword here."],
    );
  return (
    <div className="edit">
      <div className="buttons">
        <select
          aria-label="Trigger"
          value={r.when}
          onChange={(e) => {
            const next = make(e.target.value as Trigger);
            change({
              ...next,
              code: r.code.startsWith(header(r))
                ? header(next) + r.code.slice(header(r).length)
                : r.code,
            });
          }}
        >
          {Object.entries(triggers).map(([k, [v]]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        {r.when === "key" && (
          <>
            <Picker label="Key" value={r.key} list={keys} set={(key) => update({ key })} />
            <Picker
              label="Target"
              value={r.target}
              list={["Cat_1", ...(two || r.target === "Cat_2" ? ["Cat_2"] : []), ...types]}
              set={(target) => update({ target })}
            />
          </>
        )}
        {r.when === "touch" && (
          <>
            <Picker
              label="Object A"
              value={r.target}
              list={types}
              set={(target) => update({ target })}
            />
            <Picker
              label="Object B"
              value={r.other}
              list={types.filter((t) => t !== r.target)}
              set={(other) => update({ other })}
            />
          </>
        )}
      </div>
      {r.when === "key" && (
        <p className="explain">
          {!two && r.target === "Cat_2" ? (
            "Add the second Cat to run this event."
          ) : r.target.includes("_") ? (
            <>
              <code>{who}</code> receives {display(r.target)} only.
            </>
          ) : (
            <>
              Runs once for every {r.target}. <code>{who}</code> receives one at a time.
            </>
          )}
        </p>
      )}
      {issue(r) && (
        <p className="explain" role="alert">
          {issue(r)}
        </p>
      )}
      <Script
        body
        sheet
        owner="Cat"
        source={r.code}
        tips={tips}
        change={(code) => change({ ...r, code })}
      />
      <button type="button" className="remove" onClick={remove}>
        Delete event
      </button>
    </div>
  );
}
function Lab() {
  const [sheets, save] = useState(load);
  const [undo, remember] = useState<Rule[][]>();
  const [place, next] = useState(0);
  const [local, scope] = useState(false);
  const [two, pair] = useState(true);
  const [open, select] = useState(0);
  const [adding, ask] = useState(false);
  const [active, play] = useState(false);
  const [failed, fail] = useState(false);
  const index = local ? place + 1 : 0;
  const rules = sheets[index]!;
  function commit(data: Rule[][]) {
    play(false);
    remember(sheets);
    save(data);
    try {
      localStorage.setItem(store, JSON.stringify(data));
      fail(false);
    } catch {
      fail(true);
    }
  }
  function edit(rows: Rule[]) {
    commit(sheets.map((v, i) => (i === index ? rows : v)));
  }
  function switchSheet() {
    play(false);
    select(0);
    ask(false);
  }
  return (
    <main className="quest">
      <div className="top">
        <Gamepad2 />
        <h1>Key Quest</h1>
        <div className="switcher">
          {["One game sheet", "Sheet per level"].map((name, i) => (
            <button
              type="button"
              aria-pressed={local === !!i}
              key={name}
              onClick={() => {
                switchSheet();
                scope(!!i);
              }}
            >
              {name}
            </button>
          ))}
        </div>
        <select
          aria-label="Level"
          value={place}
          onChange={(e) => {
            switchSheet();
            next(+e.target.value);
          }}
        >
          {places.map((p, i) => (
            <option key={p} value={i}>
              {p}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={!undo}
          onClick={() => {
            if (undo) commit(undo);
            remember(undefined);
          }}
        >
          <Undo2 />
          Undo
        </button>
      </div>
      {failed && <p role="alert">This browser could not save your changes.</p>}
      <div className="workspace">
        <div className="leftPanel">
          <Stage place={place} two={two} rules={rules} active={active} play={play} next={next} />
          <label className="second">
            <input
              type="checkbox"
              checked={two}
              onChange={() => {
                play(false);
                pair(!two);
              }}
            />{" "}
            Add a second Cat
          </label>
        </div>
        <div className="paper">
          <div className="line">
            <h2>{local ? places[place] : "Game"} events</h2>
            <button type="button" className="primary" onClick={() => ask(!adding)}>
              <Plus />
              Add event
            </button>
          </div>
          <p className="fine">
            {local
              ? "Edits affect " + places[place] + " only. Switch levels to edit the other sheet."
              : "Edits affect both levels. Switch levels to test the same events."}{" "}
            The two modes save separately.
          </p>
          {adding && (
            <div className="buttons choose">
              {Object.entries(triggers).map(([k, [v]]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    edit([make(k as Trigger), ...rules]);
                    select(0);
                    ask(false);
                  }}
                >
                  {v}
                </button>
              ))}
            </div>
          )}
          {rules.map((r, i) => (
            <div className="card" key={r.id}>
              <button
                className="rowTitle"
                aria-expanded={i === open}
                type="button"
                onClick={() => select(i === open ? -1 : i)}
              >
                <span>{i + 1}</span>
                {title(r)}
                <ChevronDown />
              </button>
              {open === i && (
                <Editor
                  r={r}
                  two={two}
                  change={(n) => edit(rules.map((v, j) => (j === i ? n : v)))}
                  remove={() => {
                    edit(rules.filter((_, j) => i !== j));
                    select(-1);
                  }}
                />
              )}
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<Lab />);
