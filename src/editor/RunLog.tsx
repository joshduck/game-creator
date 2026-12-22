import { ScrollText, Search } from "lucide-react";
import { useState } from "react";
import type { Report } from "../runtime/Player";
import type { Game } from "./model";
export function RunLog({
  run,
  code,
  game,
}: {
  run?: Report;
  code: (id: string, line: number) => void;
  game: Game;
}) {
  const [query, search] = useState("");
  if (!run)
    return (
      <main className="emptyLog">
        <ScrollText size={44} />
        <h2>What happened?</h2>
        <p>
          Tap <b>Play</b>, try something in your game, then tap <b>Stop</b>. Your last 60 events and
          final values will appear here.
        </p>
        <p>
          Try <code>log("Hello", self.name)</code> in Python to leave yourself a clue.
        </p>
      </main>
    );
  const fault = run.fault;
  const owner =
    fault &&
    (game.objects[fault.id] ??
      game.levels.find((l) => l.id === fault.id) ??
      (game.id === fault.id ? game : undefined));
  const matches = run.events.filter((e) =>
    e.text.toLowerCase().includes(query.toLowerCase().trim()),
  );
  return (
    <main className="runLog">
      <div className="logTitle">
        <div>
          <small>LAST PLAYTEST</small>
          <h2>{run.level}</h2>
        </div>
        <strong>{run.error ? "Python paused" : run.end || "Stopped"}</strong>
      </div>
      {run.error && (
        <div className="logFault" role="alert">
          <b>{run.error}</b>
          {fault && owner && (
            <button type="button" onClick={() => code(fault.id, fault.line)}>
              Open {owner.name} · line {fault.line}
            </button>
          )}
        </div>
      )}
      <div className="logColumns">
        <section>
          <div className="logHead">
            <b>Events · newest first</b>
            <label className="search">
              <Search size={16} />
              <input
                type="search"
                placeholder="Find an event"
                aria-label="Find an event"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </label>
          </div>
          <ol>
            {matches.map((e) => {
              const split = e.text.indexOf(" ");
              return (
                <li key={e.id}>
                  <time>{e.text.slice(0, split)}</time>
                  {e.text.slice(split + 1)}
                </li>
              );
            })}
          </ol>
          {!matches.length && (
            <p>
              {query
                ? "No matches. Try the name of an object."
                : "Nothing recorded yet. Try adding a tap event to an object or log a value in Python."}
            </p>
          )}
        </section>
        <section>
          <h3>Final values</h3>
          {Object.entries(run.values).map(
            ([name, props]) =>
              Object.keys(props).length > 0 && (
                <div key={name}>
                  <h4>{name}</h4>
                  <dl>
                    {Object.entries(props).map(([k, v]) => (
                      <div key={k}>
                        <dt>{k}</dt>
                        <dd>{String(v)}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ),
          )}
        </section>
      </div>
    </main>
  );
}
