import "@fontsource-variable/dm-sans";
import { ChevronDown, Gamepad2, Plus, Undo2, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { fresh, objects, resolve } from "../player/model";
import { Script } from "../python/Script";
import { events, header, issue, places, type Rule, rename, type Trigger } from "../quest/rules";
import { Stage } from "../quest/Stage";
import { Document } from "./Document";
import { blank, choices, sources, starter, suggestions, title, updateTrigger } from "./model";
import "../python/lab.css";
import "../quest/quest.css";
import "./style.css";

const store = "key-quest-compare-1";
function load(): Rule[] {
  try {
    return JSON.parse(localStorage.getItem(store) ?? "null") ?? starter();
  } catch {
    return starter();
  }
}
const variants = ["global-cards", "global-code", "object-cards", "object-code"];
function current() {
  const hash = location.hash.slice(1);
  return variants.includes(hash) ? hash : variants[0]!;
}
const game = fresh();

function Details({ row, change }: { row: Rule; change: (r: Rule) => void }) {
  return (
    <>
      {row.when === "touch" && (
        <select
          aria-label="Touches"
          value={row.other}
          onChange={(e) => {
            const next = { ...row, other: e.target.value };
            if (row.code.startsWith(header(row))) next.code = rename(row, next);
            change(next);
          }}
        >
          {objects
            .filter((o) => o !== row.target)
            .map((o) => (
              <option key={o}>{o}</option>
            ))}
        </select>
      )}
      {row.when === "interval" && (
        <select
          aria-label="Seconds"
          value={row.seconds}
          onChange={(e) => change({ ...row, seconds: +e.target.value })}
        >
          {[0.5, 1, 2, 3, 5, 10].map((s) => (
            <option key={s} value={s}>
              {s} s
            </option>
          ))}
        </select>
      )}
    </>
  );
}
function Add({ owner, add, close }: { owner?: string; add: (r: Rule) => void; close: () => void }) {
  const [target, pick] = useState(owner);
  const [pending, set] = useState<Rule>();
  return (
    <div className="newRule">
      <div className="line">
        <strong>
          {pending ? title(pending) : target ? target + " · Choose an event" : "Choose an object"}
        </strong>
        <button type="button" aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      <div className="buttons">
        {pending ? (
          <>
            <Details row={pending} change={set} />
            <button type="button" className="primary" onClick={() => add(pending)}>
              Add
            </button>
          </>
        ) : target ? (
          choices(target).map((when) => (
            <button
              key={when}
              type="button"
              onClick={() => {
                const row = blank(target, when, target === "Player" ? "Key" : "Player", 2);
                if (when === "touch" || when === "interval") set(row);
                else add(row);
              }}
            >
              {events[when][0]}
            </button>
          ))
        ) : (
          sources.map((s) => (
            <button key={s} type="button" onClick={() => pick(s)}>
              {s}
            </button>
          ))
        )}
        {((!owner && target) || pending) && (
          <button type="button" onClick={() => (pending ? set(undefined) : pick(undefined))}>
            Back
          </button>
        )}
      </div>
    </div>
  );
}
function App() {
  const [mode, switchTo] = useState(current);
  const [rules, save] = useState(load);
  const [history, remember] = useState<Rule[][]>([]);
  const [target, pick] = useState("Player");
  const [opened, open] = useState(rules[0]?.id);
  const [adding, ask] = useState(false);
  const [failed, fail] = useState(false);
  const [place, next] = useState(0);
  const [active, play] = useState(false);
  const roles = useMemo(() => resolve(game, place), [place]);
  const perObject = mode.startsWith("object");
  const full = mode.endsWith("code");
  const rows = rules
    .map((rule, i) => ({ ...rule, number: i + 1 }))
    .filter((r) => !perObject || r.target === target);
  const firstBad = rules.find((r) => issue(r));
  useEffect(() => {
    function switchMode() {
      switchTo(current());
      ask(false);
    }
    window.addEventListener("hashchange", switchMode);
    return () => window.removeEventListener("hashchange", switchMode);
  }, []);
  function commit(data: Rule[], undo = false) {
    play(false);
    remember((old) => (undo ? old.slice(0, -1) : [...old.slice(-29), rules]));
    save(data);
    try {
      localStorage.setItem(store, JSON.stringify(data));
      fail(false);
    } catch {
      fail(true);
    }
  }
  function choose(s: string) {
    pick(s);
    open(rules.find((r) => r.target === s)?.id);
    ask(false);
  }
  function add(r: Rule) {
    commit([r, ...rules]);
    open(r.id);
    pick(r.target);
    ask(false);
  }
  function change(r: Rule) {
    commit(
      rules.map((old) =>
        old.id === r.id
          ? { ...old, when: r.when, other: r.other, seconds: r.seconds, code: r.code }
          : old,
      ),
    );
  }
  function switchView(byObject: boolean, code: boolean) {
    if (byObject && !perObject) pick(rules.find((r) => r.id === opened)?.target ?? target);
    location.hash = (byObject ? "object" : "global") + "-" + (code ? "code" : "cards");
  }
  return (
    <main className="quest compare">
      <div className="top">
        <Gamepad2 />
        <h1>Key Quest</h1>
        <div className="switcher">
          {["Global sheet", "Per object"].map((name, i) => (
            <button
              key={name}
              type="button"
              aria-pressed={perObject === !!i}
              onClick={() => switchView(!!i, full)}
            >
              {name}
            </button>
          ))}
        </div>
        <div className="switcher">
          {["Cards", "One editor"].map((name, i) => (
            <button
              key={name}
              type="button"
              aria-pressed={full === !!i}
              onClick={() => switchView(perObject, !!i)}
            >
              {name}
            </button>
          ))}
        </div>
        <select
          aria-label="Level"
          value={place}
          onChange={(e) => {
            play(false);
            next(+e.target.value);
          }}
        >
          {places.map((name, i) => (
            <option key={name} value={i}>
              {name}
            </option>
          ))}
        </select>
      </div>
      {failed && <p role="alert">This browser could not save your changes.</p>}
      <div className="workspace">
        <div className="leftPanel">
          <Stage
            place={place}
            two={false}
            roles={roles}
            rules={rules}
            active={active}
            play={play}
            next={next}
          />
          <div className="note">
            <strong>Try a change</strong>
            <p>
              In Player’s key event, change <code>"a"</code> to <code>"up"</code>. Press Play, then
              ↑. Switch views to see the same edit.
            </p>
          </div>
        </div>
        <section className="paper">
          <div className="line bar">
            {perObject ? (
              <label className="owner">
                Object
                <select
                  aria-label="Object sheet"
                  value={target}
                  onChange={(e) => choose(e.target.value)}
                >
                  {sources.map((o) => (
                    <option key={o} value={o}>
                      {o} · {rules.filter((r) => r.target === o).length}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <h2>Game events</h2>
            )}
            <button
              type="button"
              title="Undo last edit"
              aria-label="Undo last edit"
              disabled={!history.length}
              onClick={() => commit(history[history.length - 1]!, true)}
            >
              <Undo2 />
            </button>
            <button type="button" className="primary" onClick={() => ask(!adding)}>
              <Plus />
              Add event
            </button>
          </div>
          {adding && (
            <Add owner={perObject ? target : undefined} close={() => ask(false)} add={add} />
          )}
          {firstBad && !rows.some((r) => r.id === firstBad.id) && (
            <button
              type="button"
              className="warning"
              onClick={() => {
                choose(firstBad.target);
                open(firstBad.id);
              }}
            >
              Check {title(firstBad)}
            </button>
          )}
          {!rows.length ? (
            <p className="fine">No events here yet. Choose Add event to start.</p>
          ) : full ? (
            <Document
              key={rows.map((r) => r.id).join()}
              rows={rows}
              selected={opened}
              select={(r) => {
                open(r.id);
                pick(r.target);
              }}
              edit={(codes) => {
                const byId = new Map(rows.map((r, i) => [r.id, codes[i]!]));
                commit(rules.map((r) => (byId.has(r.id) ? { ...r, code: byId.get(r.id)! } : r)));
              }}
            />
          ) : (
            rows.map((r) => (
              <div key={r.id} className="card">
                <button
                  type="button"
                  className="rowTitle"
                  aria-expanded={opened === r.id}
                  onClick={() => {
                    pick(r.target);
                    open(opened === r.id ? undefined : r.id);
                  }}
                >
                  <span>{r.number}</span>
                  {title(r)}
                  {issue(r) && " · Check code"}
                  <ChevronDown />
                </button>
                {opened === r.id && (
                  <div className="edit">
                    <div className="buttons">
                      <select
                        aria-label="Event"
                        value={r.when}
                        onChange={(e) => change(updateTrigger(r, e.target.value as Trigger))}
                      >
                        {choices(r.target).map((k) => (
                          <option key={k} value={k}>
                            {events[k][0]}
                          </option>
                        ))}
                      </select>
                      <Details row={r} change={change} />
                      <button
                        className="remove"
                        type="button"
                        onClick={() => {
                          commit(rules.filter((other) => r.id !== other.id));
                          open(undefined);
                        }}
                      >
                        Delete event
                      </button>
                    </div>
                    {r.when.startsWith("input") && (
                      <p className="explain">
                        The key is <code>"left"</code>, <code>"right"</code>, <code>"up"</code>,{" "}
                        <code>"down"</code>, <code>"a"</code> or <code>"b"</code>.
                      </p>
                    )}
                    {issue(r) && <p role="alert">{issue(r)}</p>}
                    <Script
                      owner="Cat"
                      body
                      sheet
                      source={r.code}
                      change={(code) => change({ ...r, code })}
                      tips={suggestions}
                    />
                  </div>
                )}
              </div>
            ))
          )}
        </section>
      </div>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
