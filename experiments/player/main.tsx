import { header } from "../quest/rules";
import "@fontsource-variable/dm-sans";
import { ChevronDown, Gamepad2, Plus, Undo2, X } from "lucide-react";
import { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { Script } from "../python/Script";
import { events, issue, keys, places, type Rule, rename, type Trigger } from "../quest/rules";
import { Stage } from "../quest/Stage";
import {
  actors,
  changeTrigger,
  create,
  describeRule,
  fresh,
  label,
  objects,
  options,
  type Project,
  resolve,
  system,
  tips,
} from "./model";
import "../python/lab.css";
import "../quest/quest.css";
import "./style.css";

const storage = "player-lab-1";
function load(): Project {
  try {
    return JSON.parse(localStorage.getItem(storage) ?? "null") ?? fresh();
  } catch {
    return fresh();
  }
}
function Editor({ r, edit, remove }: { r: Rule; edit: (r: Rule) => void; remove: () => void }) {
  return (
    <div className="edit">
      <div className="buttons">
        <strong>{r.target}</strong>
        <select
          aria-label="Event"
          value={r.when}
          onChange={(e) => edit(changeTrigger(r, e.target.value as Trigger))}
        >
          {options(r.target).map((k) => (
            <option key={k} value={k}>
              {events[k][0]}
            </option>
          ))}
        </select>
        {r.target === "Controls" && (
          <select
            aria-label="Key"
            value={r.key}
            onChange={(e) => edit({ ...r, key: e.target.value })}
          >
            {keys.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        )}
        {r.when === "touch" && (
          <select
            aria-label="Touches"
            value={r.other}
            onChange={(e) => {
              const n = { ...r, other: e.target.value };
              edit({ ...n, code: r.code.startsWith(header(r)) ? rename(r, n) : r.code });
            }}
          >
            {objects
              .filter((o) => o !== r.target)
              .map((o) => (
                <option key={o}>{o}</option>
              ))}
          </select>
        )}
        {r.when === "interval" && (
          <select
            aria-label="Seconds"
            value={r.seconds}
            onChange={(e) => edit({ ...r, seconds: +e.target.value })}
          >
            {[0.5, 1, 2, 3, 5, 10].map((n) => (
              <option key={n} value={n}>
                {n} s
              </option>
            ))}
          </select>
        )}
      </div>
      {issue(r) ? (
        <p className="explain" role="alert">
          {issue(r)}
        </p>
      ) : (
        <p className="explain">{describeRule(r)}</p>
      )}
      <Script
        body
        sheet
        owner="Cat"
        tips={tips}
        source={r.code}
        change={(code) => edit({ ...r, code })}
      />
      <div className="line globals">
        <span>Always available</span>
        {["controls", "game", "level", "player"].map((g) => (
          <code key={g}>{g}</code>
        ))}
        <button type="button" className="remove" onClick={remove}>
          Delete event
        </button>
      </div>
    </div>
  );
}
function Lab() {
  const [p, save] = useState(load);
  const [undo, remember] = useState<Project>();
  const [place, next] = useState(0);
  const [active, play] = useState(false);
  const [open, select] = useState(0);
  const [source, pick] = useState<string>();
  const [failed, fail] = useState(false);
  const roles = useMemo(() => resolve(p, place), [p, place]);
  const names = roles.names;
  function commit(data: Project) {
    play(false);
    remember(p);
    save(data);
    try {
      localStorage.setItem(storage, JSON.stringify(data));
      fail(false);
    } catch {
      fail(true);
    }
  }
  function add(when: Trigger) {
    commit({ ...p, rules: [create(source!, when), ...p.rules] });
    select(0);
    pick(undefined);
  }
  return (
    <main className="quest playerLab">
      <div className="top">
        <Gamepad2 />
        <h1>Key Quest</h1>
        <select
          aria-label="Level"
          value={place}
          onChange={(e) => {
            play(false);
            next(+e.target.value);
          }}
        >
          {places.map((v, i) => (
            <option key={v} value={i}>
              {v}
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
      {failed && <p role="alert">This browser could not save your edits.</p>}
      <div className="workspace">
        <div className="leftPanel">
          {names.length > 1 && (
            <p role="alert" className="conflict">
              Only one player can be in {places[place]}. {names.join(", ")} have Player. Reduce the
              count or uncheck a type.
            </p>
          )}
          <Stage
            place={place}
            two={names.length > 1}
            roles={roles}
            rules={p.rules}
            active={active}
            play={play}
            next={next}
          />
          <section className="paper roleBox">
            <div className="line">
              <h3>Player behaviour</h3>
              <code>{names.length > 1 ? "Choose one" : "player = " + (names[0] ?? "None")}</code>
            </div>
            <div className="roleRow fine">
              <span>Object type</span>
              <span>Player</span>
              <span>In this level</span>
            </div>
            {actors.map((kind) => (
              <div className="roleRow" key={kind}>
                <strong>{kind}</strong>
                <label>
                  <input
                    type="checkbox"
                    aria-label={kind + " Player behaviour"}
                    checked={p.players.includes(kind)}
                    onChange={(e) =>
                      commit({
                        ...p,
                        players: e.target.checked
                          ? [...p.players, kind]
                          : p.players.filter((t) => t !== kind),
                      })
                    }
                  />
                </label>
                <select
                  aria-label={kind + " count"}
                  value={p.counts[place]![kind]}
                  onChange={(e) =>
                    commit({
                      ...p,
                      counts: p.counts.map((v, i) =>
                        i === place ? { ...v, [kind]: +e.target.value } : v,
                      ),
                    })
                  }
                >
                  {[0, 1, 2].map((i) => (
                    <option key={i} value={i}>
                      {i}
                    </option>
                  ))}
                </select>
              </div>
            ))}
            {names.length <= 1 && (
              <p className="fine">
                {names.length
                  ? "Player applies to the type across all levels. Counts change only here."
                  : "No player here. Use <code>if player:</code> before giving it instructions."}
              </p>
            )}
          </section>
        </div>
        <section className="paper">
          <div className="line">
            <h2>Game events</h2>
            <button type="button" className="primary" onClick={() => pick("")}>
              <Plus />
              Add event
            </button>
          </div>
          <p className="fine">Both levels share these events. Switch levels to see who plays.</p>
          {source !== undefined && (
            <div className="chooseSource">
              <div className="line">
                <strong>{source ? source + " · Choose an event" : "Choose an object"}</strong>
                <button type="button" aria-label="Close picker" onClick={() => pick(undefined)}>
                  <X />
                </button>
              </div>
              {source ? (
                <div className="buttons">
                  <button type="button" onClick={() => pick("")}>
                    Back
                  </button>
                  {options(source).map((k) => (
                    <button key={k} type="button" onClick={() => add(k)}>
                      {events[k][0]}
                    </button>
                  ))}
                </div>
              ) : (
                [system, objects].map((group) => (
                  <div className="buttons" key={group[0]}>
                    {group.map((o) => (
                      <button key={o} type="button" onClick={() => pick(o)}>
                        {o}
                      </button>
                    ))}
                  </div>
                ))
              )}
            </div>
          )}
          {p.rules.map((r, i) => (
            <div key={r.id} className="card">
              <button
                type="button"
                className="rowTitle"
                aria-expanded={open === i}
                onClick={() => select(open === i ? -1 : i)}
              >
                <span>{i + 1}</span>
                {label(r)}
                <ChevronDown />
              </button>
              {open === i && (
                <Editor
                  r={r}
                  edit={(n) => commit({ ...p, rules: p.rules.map((v) => (r === v ? n : v)) })}
                  remove={() => {
                    commit({ ...p, rules: p.rules.filter((v) => r !== v) });
                    select(-1);
                  }}
                />
              )}
            </div>
          ))}
        </section>
      </div>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<Lab />);
