import { copyName, type Game, type Item, type Level, type Props, type Tile } from "../editor/model";
import type { paintTile } from "../editor/paint";
import type { LogEntry } from "./session";

// The source game is the immutable editor revision that launched Play. Nothing
// in playback calls the engine, the script sandbox or the project's edit hooks.
type Value = Props[string];
type History = { ticks: number[]; values: Value[] };
// An offset while playing becomes an absolute image time while paused.
export type Animation = { paused: boolean; offset: number };
export function imageTime(clock: Animation | undefined, tick: number) {
  return clock ? (clock.paused ? clock.offset : tick + clock.offset) : tick;
}
export type Track = {
  id: string;
  name: string;
  props: Props;
  item?: Item;
  from: number;
  removed?: number;
  animation?: (Animation & { at: number })[];
  flashes?: { at: number; until: number }[];
  path?: number[];
  changes?: Map<string, History>;
  actions?: LogEntry[];
};
export type Visit = {
  from: number;
  level: Level;
  players?: { at: number; id?: string }[];
  tiles?: { at: number; id: Tile; target: Parameters<typeof paintTile>[3] }[];
  tracks: Map<string, Track>;
  camera: number[];
  messages: { at: number; text: string }[];
};

function latest(length: number, time: (index: number) => number, tick: number) {
  let lo = 0,
    hi = length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (time(mid) <= tick) lo = mid + 1;
    else hi = mid;
  }
  return lo - 1;
}
export function visitAt(record: Replay, tick: number) {
  return record.visits[latest(record.visits.length, (i) => record.visits[i]?.from ?? 0, tick)];
}
export function changedAt(track: Track, key: string, tick: number) {
  const times = track.changes?.get(key)?.ticks;
  if (times) return times[latest(times.length, (i) => times[i] ?? 0, tick)];
}
export function valuesAt(track: Track, tick: number) {
  if (!track.changes) return track.props;
  const props = { ...track.props };
  for (const [key, history] of track.changes) {
    const index = latest(history.ticks.length, (i) => history.ticks[i] ?? 0, tick);
    const value = history.values[index];
    if (value !== undefined) props[key] = value;
  }
  return props;
}

export function positionAt(track: Track, tick: number) {
  const p = track.path;
  const offset = p ? latest(p.length / 3, (i) => p[i * 3] ?? 0, tick) * 3 : -1;
  return { x: p?.[offset + 1] ?? track.item?.x ?? 0, y: p?.[offset + 2] ?? track.item?.y ?? 0 };
}
export function cameraAt(visit: Visit, tick: number) {
  const c = visit.camera;
  const i = latest(c.length / 4, (n) => c[n * 4] ?? 0, tick) * 4;
  return { x: c[i + 1] ?? 0, y: c[i + 2] ?? 0, flags: c[i + 3] ?? 0 };
}
export function actionsAt(track: Track, tick: number, selected?: number) {
  const rows = track.actions;
  if (!rows) return [];
  const end = latest(rows.length, (i) => rows[i]?.tick ?? 0, tick);
  const start = latest(rows.length, (i) => rows[i]?.tick ?? 0, tick - 60);
  const recent = rows.slice(Math.max(start + 1, end - 4), end + 1);
  // Several methods can run in the same tick. Always show the call the
  // learner picked, even if more than five calls followed it.
  if (selected !== undefined && !recent.some((e) => e.id === selected)) {
    const index = latest(rows.length, (i) => rows[i]?.id ?? 0, selected);
    const entry = rows[index];
    if (entry?.id === selected && entry.tick === tick) recent[0] = entry;
  }
  return recent;
}
export function visible(track: Track, tick: number) {
  return track.from <= tick && (track.removed === undefined || tick < track.removed);
}

// Python can report later than the synchronous effects of another contact.
// Regroup by cause within a tick, keeping the steps of each chain in order.
export function groupsOf(events: readonly LogEntry[]) {
  const groups: LogEntry[][] = [];
  const chains = new Map<number, LogEntry[]>();
  let tick = -1;
  let previous: LogEntry | undefined;
  for (const source of events) {
    // Fold only the displayed rows. The recording still has every timestamp.
    if (
      previous &&
      previous.source?.id === source.source?.id &&
      previous.source?.line === source.source?.line &&
      previous.source?.rule === source.source?.rule &&
      previous.text === source.text &&
      previous.detail === source.detail &&
      previous.target === source.target &&
      previous.other === source.other &&
      previous.action === source.action &&
      previous.startup === source.startup
    ) {
      previous.repeats = (previous.repeats ?? 1) + 1;
      continue;
    }
    const entry = { ...source };
    previous = entry;
    if (tick !== entry.tick) {
      chains.clear();
      tick = entry.tick;
    }
    const group = entry.chain !== undefined ? chains.get(entry.chain) : undefined;
    if (group) group.push(entry);
    else {
      const start = [entry];
      groups.push(start);
      if (entry.chain !== undefined) chains.set(entry.chain, start);
    }
  }
  return groups.reverse();
}

export class Replay {
  tick = 0;
  visits: Visit[] = [];
  events: LogEntry[] = [];
  private visit!: Visit;
  private moves = 0;
  private budget = 400000;
  private stride = 1;
  constructor(public readonly game: Game) {}
  begin(level: Level, gameProps: Props) {
    if (this.visits.length) this.tick++;
    this.visit = { from: this.tick, level, tracks: new Map(), camera: [], messages: [] };
    this.visits.push(this.visit);
    for (const owner of [this.game, level])
      this.visit.tracks.set(owner.id, {
        id: owner.id,
        name: owner === this.game ? "Game" : owner.name,
        from: this.tick,
        props: { ...(owner === level ? level.props : gameProps) },
      });
  }
  paint(id: Tile, target: Parameters<typeof paintTile>[3]) {
    this.visit.tiles ??= [];
    this.visit.tiles.push({ at: this.tick, id, target });
  }
  add(item: Item) {
    const def = this.game.objects[item.object];
    const props = { ...item.props };
    this.visit.tracks.set(item.id, {
      id: item.id,
      name: def ? copyName(item, def) : item.object,
      item: { ...item, props },
      props,
      from: this.tick,
    });
  }
  remove(id: string) {
    const track = this.visit.tracks.get(id);
    if (track) track.removed ??= this.tick;
  }
  set(id: string, key: string, value: Value) {
    const track = this.visit.tracks.get(id);
    if (!track) return;
    track.changes ??= new Map();
    const history = track.changes.get(key) ?? { ticks: [], values: [] };
    if (history.ticks.at(-1) === this.tick) history.values[history.values.length - 1] = value;
    else if ((history.values.at(-1) ?? track.props[key]) !== value) {
      history.ticks.push(this.tick);
      history.values.push(value);
    }
    track.changes.set(key, history);
  }
  move(item: Item) {
    const track = this.visit.tracks.get(item.id);
    if (!track?.item) return;
    const path = track.path;
    if ((path?.at(-2) ?? track.item.x) === item.x && (path?.at(-1) ?? track.item.y) === item.y)
      return;
    track.path ??= [];
    const points = track.path;
    const last = points.length - 3;
    if (
      last >= 0 &&
      (points[last] === this.tick ||
        (last >= 3 && this.tick - (points[last - 3] ?? 0) < this.stride))
    ) {
      points[last] = this.tick;
      points[last + 1] = item.x;
      points[last + 2] = item.y;
    } else {
      points.push(this.tick, item.x, item.y);
      this.moves++;
    }
  }
  animate(item: Item, clock: Animation) {
    const track = this.visit.tracks.get(item.id);
    if (!track) return;
    track.animation ??= [];
    const timeline = track.animation;
    if (timeline.at(-1)?.at === this.tick) timeline.pop();
    timeline.push({ at: this.tick, ...clock });
  }
  flash(item: Item, until: number) {
    const track = this.visit.tracks.get(item.id);
    if (track) {
      track.flashes ??= [];
      track.flashes.push({ at: this.tick, until: this.visit.from + until });
    }
  }
  camera(x: number, y: number, player: Item | undefined, flags: number) {
    if (this.visit.players?.at(-1)?.id !== player?.id) {
      this.visit.players ??= [];
      this.visit.players.push({ at: this.tick, id: player?.id });
    }
    if (player) this.move(player);
    const c = this.visit.camera;
    if (c.at(-4) === this.tick) c.length -= 4;
    if (c.at(-3) !== x || c.at(-2) !== y || c.at(-1) !== flags) c.push(this.tick, x, y, flags);
    if (this.moves > this.budget) this.thinPaths();
  }
  message(text: string) {
    this.visit.messages.push({ at: this.tick, text });
  }
  event(entry: LogEntry) {
    if (entry.action && entry.target) {
      const track = this.visit.tracks.get(entry.target);
      if (track) {
        track.actions ??= [];
        track.actions.push(entry);
      }
    }
    this.events.push(entry);
    if (this.events.length > 2200) {
      for (const old of this.events.splice(0, 200)) {
        if (!old.action || !old.target) continue;
        const rows = visitAt(this, old.tick)?.tracks.get(old.target)?.actions;
        if (rows?.[0] === old) rows.shift();
      }
    }
  }
  // Spend the movement budget on changes, independent of untouched objects.
  // Long crowded runs keep the full duration, endpoints and property changes.
  private thinPaths() {
    this.stride *= 2;
    this.moves = 0;
    for (const visit of this.visits)
      for (const track of visit.tracks.values()) {
        const p = track.path;
        if (!p) continue;
        if (p.length > 6) {
          let next = 3;
          for (let i = 6; i < p.length - 3; i += 6) {
            p.copyWithin(next, i, i + 3);
            next += 3;
          }
          p.copyWithin(next, p.length - 3);
          p.length = next + 3;
        }
        this.moves += p.length / 3;
      }
    // Even when most tracks are too short to thin, leave room before the next pass.
    this.budget = Math.max(400000, this.moves + 100000);
  }
}
