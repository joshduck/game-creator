import {
  Gamepad2,
  Layers3,
  Pause,
  Play,
  RotateCcw,
  ScrollText,
  Search,
  StepBack,
  StepForward,
} from "lucide-react";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Report } from "../runtime/Player";
import {
  actionsAt,
  changedAt,
  positionAt,
  type Replay,
  type Track,
  type Visit,
  valuesAt,
  visitAt,
} from "../runtime/replay";
import type { LogEntry } from "../runtime/session";
import { TraceRow } from "../runtime/TraceRow";
import { image } from "./art";
import type { Game } from "./model";
import { ReplayScreen } from "./ReplayScreen";
import { Thumb } from "./ui";
import "./replay.css";

const clock = (tick: number) =>
  Math.floor(tick / 3600) + ":" + ((tick % 3600) / 60).toFixed(2).padStart(5, "0");

function Picture({ game, track }: { game: Game; track: Track }) {
  const def = track.item && game.objects[track.item.object];
  return (
    <span className="replayIcon">
      {def ? (
        <Thumb img={image(def)} />
      ) : track.id === game.id ? (
        <Gamepad2 size={20} />
      ) : (
        <Layers3 size={19} />
      )}
    </span>
  );
}
const Objects = memo(function Objects({
  game,
  visit,
  selected,
  pick,
}: {
  game: Game;
  visit: Visit;
  selected: string;
  pick: (id: string) => void;
}) {
  const [query, search] = useState("");
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    list.current
      ?.querySelector('[data-track="' + CSS.escape(selected) + '"]')
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [selected]);
  const [count, more] = useState(48);
  const entries = useMemo(
    () =>
      [...visit.tracks.values()].filter((t) =>
        t.name.toLowerCase().includes(query.trim().toLowerCase()),
      ),
    [query, visit],
  );
  return (
    <section className="replayObjects" aria-label="Recorded objects">
      <h3>Inspect</h3>
      <label className="search">
        <Search size={17} />
        <input
          type="search"
          value={query}
          aria-label="Find a copy"
          placeholder="Find a copy"
          onChange={(e) => {
            search(e.target.value);
            more(48);
          }}
        />
      </label>
      <div className="replayList" ref={list}>
        {entries.slice(0, count).map((t) => (
          <button
            type="button"
            className="plain"
            key={t.id}
            data-track={t.id}
            onClick={() => pick(t.id)}
            aria-pressed={selected === t.id}
          >
            <Picture track={t} game={game} />
            <span>
              {!t.item && <small>{t.id === game.id ? "Game" : "Level"}</small>}
              {t.name}
            </span>
          </button>
        ))}
        {entries.length > count && (
          <button type="button" className="soft" onClick={() => more(count + 48)}>
            Show more
          </button>
        )}
        {!entries.length && <p>No matches in this level.</p>}
      </div>
    </section>
  );
});

function Inspector({
  game,
  track,
  tick,
  seek,
}: {
  game: Game;
  track: Track;
  tick: number;
  seek: (n: number) => void;
}) {
  const props = valuesAt(track, tick);
  const future = tick < track.from;
  const gone = track.removed !== undefined && tick >= track.removed;
  const values = track.item ? { ...props, ...positionAt(track, tick) } : props;
  return (
    <section className="replayProperties" aria-label="Recorded properties">
      <div className="trackHeading">
        <Picture game={game} track={track} />
        <div>
          <h3>{track.name}</h3>
          <small>
            {future
              ? "Not here yet"
              : gone
                ? "Removed at " + clock(track.removed ?? 0)
                : track.item
                  ? "Object properties"
                  : track.id === game.id
                    ? "Game properties"
                    : "Level properties"}
          </small>
        </div>
        {(future || gone) && (
          <button
            type="button"
            className="soft"
            onClick={() =>
              seek(future ? track.from : Math.max(track.from, (track.removed ?? 1) - 1))
            }
          >
            {future ? "See it appear" : "Before removal"}
          </button>
        )}
      </div>
      {!future && (
        <>
          {gone && <small>Last recorded values</small>}
          <dl>
            {Object.entries(values).map(([name, v]) => {
              const changed = changedAt(track, name, tick);
              return (
                <div
                  key={name}
                  className={changed !== undefined && tick - changed < 40 ? "justChanged" : ""}
                >
                  <dt>{name}</dt>
                  <dd>
                    {typeof v === "boolean"
                      ? v
                        ? "True"
                        : "False"
                      : typeof v === "number"
                        ? Number(v.toFixed(2))
                        : v || "“”"}
                  </dd>
                </div>
              );
            })}
          </dl>
          {!Object.keys(values).length && <p>No properties here yet.</p>}
        </>
      )}
    </section>
  );
}

function Events({
  tape,
  tick,
  eventId,
  choose,
}: {
  tape: Replay;
  tick: number;
  eventId?: number;
  choose: (e: LogEntry) => void;
}) {
  const [query, search] = useState("");
  const [limit, more] = useState(120);
  const list = useRef<HTMLOListElement>(null);
  const matches = useMemo(
    () =>
      tape.events
        .filter((e) =>
          [e.text, e.detail, e.time].join(" ").toLowerCase().includes(query.trim().toLowerCase()),
        )
        .reverse(),
    [tape, query],
  );
  const picked =
    eventId === undefined ? -1 : matches.findIndex((e) => e.id === eventId && e.tick === tick);
  const index = picked >= 0 ? picked : matches.findIndex((e) => e.tick <= tick);
  const current = matches[index];
  const count = Math.max(index + 10, limit);
  useEffect(() => {
    const el = list.current;
    if (!current) return;
    const row = el?.querySelector<HTMLButtonElement>('[data-event="' + current.id + '"]');
    if (!el || !row) return;
    const top = row.offsetTop;
    if (top < el.scrollTop || top + row.offsetHeight > el.scrollTop + el.clientHeight)
      el.scrollTop = Math.max(0, top - 16);
  }, [current]);
  return (
    <section className="replayEvents">
      <h3>What happened?</h3>
      <label className="search">
        <Search size={17} />
        <input
          type="search"
          aria-label="Find an event"
          placeholder="Find an event"
          value={query}
          onChange={(e) => {
            search(e.target.value);
            more(120);
          }}
        />
      </label>
      <p>Newest first. Tap an event to go there.</p>
      <ol ref={list}>
        {matches.slice(0, count).map((e) => (
          <TraceRow entry={e} game={tape.game} key={e.id} current={current === e} choose={choose} />
        ))}
        {matches.length > count && (
          <li>
            <button type="button" className="soft" onClick={() => more(count + 120)}>
              Earlier events
            </button>
          </li>
        )}
      </ol>
      {!matches.length && <p>No matches. Try an object name.</p>}
    </section>
  );
}

function Playback({ tape, run }: { tape: Replay; run: Report }) {
  const [tick, setTick] = useState(tape.tick);
  const [selected, select] = useState("");
  const [show, showProperties] = useState(true);
  const [follow, track] = useState(false);
  const [eventId, highlight] = useState<number>();
  const pick = useCallback((id: string) => {
    select(id);
    showProperties(true);
    track(true);
    highlight(undefined);
  }, []);
  const [playing, play] = useState(false);
  const [speed, rate] = useState(1);
  const frame = useRef(tick);
  const seek = useCallback(
    (t: number) => {
      play(false);
      highlight(undefined);
      frame.current = Math.min(tape.tick, Math.max(0, t));
      setTick(frame.current);
    },
    [tape],
  );
  const choose = useCallback(
    (event: LogEntry) => {
      seek(event.tick);
      if (event.target) pick(event.target);
      highlight(event.id);
    },
    [seek, pick],
  );
  useEffect(() => {
    if (!playing) return;
    const start = frame.current;
    const time = performance.now();
    let request = 0;
    function update(now: number) {
      const next = Math.min(tape.tick, start + Math.floor(Math.max(0, now - time) * speed * 0.06));
      frame.current = next;
      setTick(next);
      if (next < tape.tick) request = requestAnimationFrame(update);
      else play(false);
    }
    request = requestAnimationFrame(update);
    return () => cancelAnimationFrame(request);
  }, [playing, tape, speed]);
  const visit = visitAt(tape, tick);
  if (!visit) return null;
  const active =
    visit.tracks.get(selected) ??
    visit.tracks.get(visit.player ?? "") ??
    visit.tracks.get(tape.game.id);
  if (!active) return null;
  const actions = actionsAt(active, tick, eventId);
  const following = follow && !!active.item && !active.item.screen && selected === active.id;
  return (
    <div className="replayLayout">
      <Objects key={visit.from} game={tape.game} visit={visit} selected={active.id} pick={pick} />
      <section className="replayMain">
        <div className="replayTitle">
          <div>
            <small>Last playtest</small>
            <h2>{visit.level.name}</h2>
          </div>
          <span>
            {playing
              ? "Playing"
              : tick === tape.tick
                ? run.error
                  ? "Python paused"
                  : run.end || "Stopped"
                : "Paused"}
          </span>
        </div>
        <ReplayScreen
          game={tape.game}
          visit={visit}
          active={active}
          follow={following}
          tick={tick}
          pick={pick}
          eventId={eventId}
        >
          {show && (
            <Inspector key={active.id} track={active} game={tape.game} tick={tick} seek={seek} />
          )}
        </ReplayScreen>
        <div className="replayTransport">
          <div className="timeReadout">
            <strong>{clock(tick)}</strong>
            <span>Drag to move through time</span>
            <span>{clock(tape.tick)}</span>
          </div>
          <input
            type="range"
            aria-label="Replay time"
            min="0"
            max={tape.tick}
            step="1"
            value={tick}
            aria-valuetext={clock(tick)}
            disabled={!tape.tick}
            onChange={(e) => seek(e.target.valueAsNumber)}
          />
          <div className="replayButtons">
            <button
              className="soft"
              type="button"
              title="Go to start"
              aria-label="Go to start"
              disabled={!tick}
              onClick={() => seek(0)}
            >
              <RotateCcw size={17} />
            </button>
            <button
              className="soft"
              type="button"
              title="Previous frame"
              aria-label="Previous frame"
              disabled={!tick}
              onClick={() => seek(tick - 1)}
            >
              <StepBack size={17} />
            </button>
            <button
              type="button"
              disabled={!tape.tick}
              onClick={() => {
                if (!playing && tick === tape.tick) seek(0);
                highlight(undefined);
                play(!playing);
              }}
            >
              {playing ? <Pause size={16} /> : <Play size={16} fill="currentColor" />}
              {playing ? "Pause" : "Replay"}
            </button>
            <button
              className="soft"
              type="button"
              title="Next frame"
              aria-label="Next frame"
              disabled={tick === tape.tick}
              onClick={() => seek(tick + 1)}
            >
              <StepForward size={17} />
            </button>
            <select
              aria-label="Replay speed"
              value={speed}
              onChange={(e) => rate(Number(e.target.value))}
            >
              {[0.25, 0.5, 1, 2].map((value) => (
                <option key={value} value={value}>
                  {value}×
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="cameraControl">
          <button type="button" className="soft" onClick={() => showProperties(!show)}>
            {show ? "Hide properties" : "Show properties"}
          </button>
          {active.item && !active.item.screen && (
            <button
              type="button"
              className="soft"
              onClick={() => (following ? track(false) : pick(active.id))}
            >
              {following ? "Game camera" : "Follow this copy"}
            </button>
          )}
        </div>
        <strong className="actionTitle">
          {following ? "Following " + active.name : active.name}
        </strong>
        <section className="replayCalls" aria-label="Recent actions">
          {actions.length > 0 ? (
            actions.map((e) => (
              <button
                type="button"
                key={e.id}
                onClick={() => choose(e)}
                style={{
                  backgroundColor:
                    "rgba(111,70,225," + (0.08 + 0.16 * (1 - (tick - e.tick) / 60)) + ")",
                }}
              >
                {e.action}
              </button>
            ))
          ) : (
            <p>Tap a copy to follow it and see its actions here.</p>
          )}
        </section>
      </section>
      <Events eventId={eventId} tape={tape} tick={tick} choose={choose} />
    </div>
  );
}

export function RunLog({
  run,
  code,
  game,
}: {
  run?: Report;
  code: (id: string, line: number) => void;
  game: Game;
}) {
  if (!run || (!run.replay && !run.error))
    return (
      <main className="emptyLog">
        <ScrollText size={44} />
        <h2>Replay your game</h2>
        <p>
          Choose <b>Play</b>, try your game, then tap <b>Stop</b>. Come back to watch what happened
          and inspect each object.
        </p>
        <p>Only the last playtest is kept. It clears when you reload or switch projects.</p>
      </main>
    );
  const fault = run.fault;
  const owner =
    fault &&
    (game.objects[fault.id] ??
      game.levels.find((l) => l.id === fault.id) ??
      (game.id === fault.id ? game : undefined));
  return (
    <main className="runLog">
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
      {run.replay && <Playback tape={run.replay} run={run} />}
    </main>
  );
}
