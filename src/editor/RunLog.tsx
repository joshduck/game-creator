import { CornerDownRight, Gamepad2, Layers3, Pause, Play, ScrollText } from "lucide-react";
import {
  createContext,
  memo,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { activeRules, ruleName } from "../python/convert";
import type { Report } from "../runtime/Player";
import {
  changedAt,
  groupsOf,
  positionAt,
  type Replay,
  type Track,
  type Visit,
  valuesAt,
  visible,
  visitAt,
} from "../runtime/replay";
import type { CodeLocation, LogEntry } from "../runtime/session";
import { image } from "./art";
import { copyName, type Game } from "./model";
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
        <Thumb img={image(def, 0, track.item)} />
      ) : track.id === game.id ? (
        <Gamepad2 size={20} />
      ) : (
        <Layers3 size={19} />
      )}
    </span>
  );
}
function Inspector({
  game,
  track,
  tick,
  visit,
}: {
  game: Game;
  track: Track;
  tick: number;
  visit: Visit;
}) {
  const owner = track.item
    ? game.objects[track.item.object]
    : track.id === game.id
      ? game
      : visit.level;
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
      </div>
      {!future && (
        <>
          {gone && <small>Last recorded values</small>}
          <dl>
            {Object.entries(values).map(([name, v]) => {
              const changed = changedAt(track, name, tick);
              const kind = owner?.propertySettings?.[name]?.kind;
              if (name === "target" && track.item && !kind && typeof v === "string") {
                const type = game.objects[track.item.object];
                if (type?.behavior === "Button" || type?.behavior === "Exit")
                  v =
                    v === "Next" ? "Next level" : (game.levels.find((l) => l.id === v)?.name ?? v);
              }
              if (kind === "reference") {
                const target = visit.tracks.get(String(v));
                v = target && visible(target, tick) ? target.name : "None";
              }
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

type ChooseEntry = (event: LogEntry, target?: string, preserveSelection?: boolean) => void;
type OpenSheet = (id: string, line: number, rule?: string) => void;
const SourceContext = createContext<{ game: Game; code: OpenSheet } | null>(null);
function SourceLink({
  entry,
  tape,
  choose,
}: {
  entry: LogEntry;
  tape: Replay;
  choose: ChooseEntry;
}) {
  const context = useContext(SourceContext);
  if (!entry.source || !context) return null;
  const { id, line, rule } = entry.source;
  const { game, code } = context;
  const owner = game.objects[id] ?? (id === game.id ? game : game.levels.find((l) => l.id === id));
  const level = visitAt(tape, entry.tick)?.level.id;
  const instance = owner
    ? undefined
    : game.levels.find((l) => l.id === level)?.items.find((i) => i.id === id);
  const type = instance && game.objects[instance.object];
  const name = owner?.name ?? (instance && type && copyName(instance, type));
  const preset =
    rule && game.objects[id]
      ? activeRules(game.objects[id]).find((part) => part === rule)
      : undefined;
  const recordedLevel = tape.game.levels.find((l) => l.id === level);
  const recorded = tape.game.objects[id] ?? (id === game.id ? tape.game : recordedLevel);
  const oldCode = instance ? recordedLevel?.items.find((i) => i.id === id)?.script : recorded?.code;
  if (instance && type && !(type.instanceCode ?? type.behavior === "Button"))
    return <small>Instance code is turned off.</small>;
  if (!name) return <small>This sheet was removed.</small>;
  if (rule ? !preset : (owner?.code ?? instance?.script) !== oldCode)
    return <small>{name} changed. Play again to refresh this link.</small>;
  return (
    <button
      type="button"
      className="soft sourceLink"
      onClick={() => {
        choose(entry, undefined, true);
        code(id, line, rule);
      }}
    >
      Show code · {name} · {preset ? ruleName(preset, game.objects[id]) : "line " + line}
    </button>
  );
}
function uniqueSources(entries: LogEntry[]) {
  const seen = new Set<string>();
  return entries.filter((e) => {
    if (!e.source) return false;
    const { id, line, rule }: CodeLocation = e.source;
    const key = JSON.stringify([id, line, rule]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const EventGroup = memo(function EventGroup({
  tape,
  entries,
  activeId,
  choose,
}: {
  tape: Replay;
  entries: LogEntry[];
  activeId?: number;
  choose: ChooseEntry;
}) {
  const first = entries[0];
  if (!first) return null;
  const visit = visitAt(tape, first.tick);
  const pair = entries.find((e) => e.other && e.target && e.other !== e.target);
  const a = pair?.target && visit?.tracks.get(pair.target);
  const b = pair?.other && visit?.tracks.get(pair.other);
  const together = !!(a && b);
  const participant = (t: Track) => (
    <button type="button" className="plain participant" onClick={() => choose(pair ?? first, t.id)}>
      <Picture game={tape.game} track={t} />
      {t.name}
    </button>
  );
  const rows = entries.map((e, i) => {
    const track = e.target && visit?.tracks.get(e.target);
    return (
      <button
        key={e.id}
        className="plain eventRow"
        type="button"
        onClick={() => choose(e)}
        data-event={e.id}
        aria-current={activeId === e.id ? "time" : undefined}
      >
        <span className="stepTime">
          {i === 0 ? <time>{e.time}</time> : <CornerDownRight aria-hidden="true" size={16} />}
        </span>
        {track && (!together || (track.id !== pair?.target && track.id !== pair?.other)) && (
          <Picture game={tape.game} track={track} />
        )}
        <span className="eventText">
          {e.text}
          {e.repeats && <strong> · {e.repeats} times</strong>}
          {e.detail && e.detail !== "Collision" && <small>{e.detail}</small>}
        </span>
      </button>
    );
  });
  const links = uniqueSources(entries).map((entry) => (
    <SourceLink key={entry.id} tape={tape} entry={entry} choose={choose} />
  ));
  return (
    <li className="eventGroup" data-active={activeId !== undefined}>
      {a && b && (
        <div className="interaction">
          {participant(a)}
          <span aria-hidden="true">+</span>
          {participant(b)}
        </div>
      )}
      {first.startup ? (
        <details className="startupEvents">
          <summary>
            {first.time} · Behaviours at start ({entries.length})
          </summary>
          {rows}
          {links}
        </details>
      ) : (
        <>
          {rows}
          {links}
        </>
      )}
    </li>
  );
});

function Events({
  tape,
  tick,
  eventId,
  choose,
}: {
  tape: Replay;
  tick: number;
  eventId?: number;
  choose: ChooseEntry;
}) {
  const list = useRef<HTMLOListElement>(null);
  const groups = useMemo(() => groupsOf(tape.events), [tape]);
  const [limit, more] = useState(100);
  const index = groups.findIndex((group) =>
    eventId === undefined ? (group[0]?.tick ?? 0) <= tick : group.some((e) => e.id === eventId),
  );
  const current = eventId ?? groups[index]?.[0]?.id;
  const count = Math.max(limit, index + 10);
  useEffect(() => {
    const el = list.current;
    const row = el?.querySelector<HTMLButtonElement>('[data-event="' + current + '"]');
    if (!el || !row) return;
    const group = row.closest("li");
    const target = group && group.offsetHeight <= el.clientHeight ? group : row;
    const top = target.getBoundingClientRect().top - el.getBoundingClientRect().top;
    if (top < 0 || top + target.offsetHeight > el.clientHeight) el.scrollTop += top - 8;
  }, [current]);
  return (
    <section className="replayEvents">
      <h3>Replay events</h3>
      <p>Tap an event to pause. Tap the game to clear the selection.</p>
      <ol
        ref={list}
        onScroll={(e) => {
          const el = e.currentTarget;
          if (count < groups.length && el.scrollTop + el.clientHeight > el.scrollHeight - 160)
            more(count + 100);
        }}
      >
        {groups.slice(0, count).map((group, i) => (
          <EventGroup
            key={group[0]?.id}
            tape={tape}
            entries={group}
            activeId={i === index ? current : undefined}
            choose={choose}
          />
        ))}
      </ol>
    </section>
  );
}

function Playback({ tape, run }: { tape: Replay; run: Report }) {
  const [tick, setTick] = useState(tape.tick);
  const [selected, select] = useState<string[]>([]);
  const [eventId, highlight] = useState<number>();
  const [playing, play] = useState(false);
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
    (event: LogEntry, target?: string, preserveSelection = false) => {
      if (preserveSelection && event.tick === frame.current) {
        play(false);
        return;
      }
      seek(event.tick);
      select(
        target
          ? [target]
          : [...new Set([event.target, event.other].filter((id): id is string => !!id))],
      );
      highlight(event.id);
    },
    [seek],
  );
  useEffect(() => {
    if (!playing) return;
    const start = frame.current;
    const time = performance.now();
    let request = 0;
    function update(now: number) {
      const next = Math.min(tape.tick, start + Math.floor(Math.max(0, now - time) * 0.06));
      frame.current = next;
      setTick(next);
      if (next < tape.tick) request = requestAnimationFrame(update);
      else play(false);
    }
    request = requestAnimationFrame(update);
    return () => cancelAnimationFrame(request);
  }, [playing, tape]);
  const visit = visitAt(tape, tick);
  if (!visit) return null;
  const tracks = selected.map((id) => visit.tracks.get(id)).filter((t): t is Track => !!t);
  return (
    <div className="replayLayout">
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
          active={tracks[0]}
          other={tracks[1]}
          tick={tick}
          clear={() => {
            select([]);
            highlight(undefined);
          }}
          eventId={eventId}
        >
          {tracks.length > 0 && (
            <div className="replayOverlays">
              {tracks.map((track) => (
                <Inspector
                  visit={visit}
                  key={track.id}
                  track={track}
                  game={tape.game}
                  tick={tick}
                />
              ))}
            </div>
          )}
        </ReplayScreen>
        <div className="replayTransport">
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
            {playing ? "Pause" : "Play"}
          </button>
          <div>
            <div className="timeReadout">
              <strong>{clock(tick)}</strong>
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
          </div>
        </div>
      </section>
      <Events tape={tape} tick={tick} eventId={eventId} choose={choose} />
    </div>
  );
}

export function RunLog({
  run,
  hidden,
  code,
  game,
}: {
  run?: Report;
  code: OpenSheet;
  hidden?: boolean;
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
    <main className="runLog" hidden={hidden}>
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
      {run.replay && (
        <SourceContext.Provider value={{ game, code }}>
          <Playback tape={run.replay} run={run} />
        </SourceContext.Provider>
      )}
    </main>
  );
}
