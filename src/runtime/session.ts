import wasm from "../../target/wasm32-unknown-unknown/release/studio_engine.wasm?url";
import {
  frameCount,
  frameDuration,
  hitsPicture,
  paintItem,
  scaledDimensions,
  scaleOf,
  scenery,
  terrain,
} from "../editor/art";
import {
  effectsOf,
  followsPlayer,
  hasGravity,
  info,
  levelPlayer,
  roleOf,
  settingsOf,
  togglePart,
} from "../editor/behaviors";
import { brushCell, cameraFor, freeTileBase, isStamp, stamp, tilePosition } from "../editor/grid";
import { bounds, intervals, pieces, placed, shape, touches } from "../editor/hitbox";
import {
  applyPropertyConventions,
  copyName,
  type Definition,
  decodeCell,
  type Effect,
  edgeRules,
  effects,
  type Game,
  type Item,
  type Level,
  linkedProperty,
  namedTiles,
  numberItems,
  type Props,
  type Scope,
  type Tile,
  tileSettings,
} from "../editor/model";
import { paintTile } from "../editor/paint";
import { ordered } from "../editor/stack";
import type { Bridge } from "../python/bridge";
import { activeRules, extra, prepareRules, type RuleRange, ruleName } from "../python/convert";
import type { Soundtrack } from "./audio";
import type { Replay } from "./replay";
import { type Animation, imageTime } from "./replay";

type Physics = {
  memory: WebAssembly.Memory;
  spawn: (x: number, y: number, width: number) => void;
  clear_tiles: () => void;
  set_slide: (enabled: boolean) => void;
  player_scale: (scale: number) => void;
  clear_obstacles: () => void;
  obstacle_axis: (first: boolean, x: number, y: number, min: number, max: number) => void;
  world_height: (height: number) => void;
  tile_at: (column: number, row: number, solid: boolean) => void;
  advance_axes: (
    dx: number,
    dy: number,
    jump: boolean,
    speed: number,
    power: number,
    fly: boolean,
    verticalSpeed: number,
  ) => number;
  move_to: (x: number, y: number, vy: number) => void;
  pursue: (
    x: number,
    y: number,
    vy: number,
    width: number,
    height: number,
    speed: number,
    fly: boolean,
    topDown: boolean,
  ) => number;
  drift: (
    x: number,
    y: number,
    vx: number,
    vy: number,
    ax: number,
    ay: number,
    w: number,
    h: number,
    width: number,
    height: number,
    rule: number,
  ) => number;
  grounded: () => boolean;
  set_gravity: (value: number) => void;
  displace: (
    x: number,
    y: number,
    vy: number,
    w: number,
    h: number,
    dx: number,
    dy: number,
    gravity: boolean,
    avoidGaps: boolean,
  ) => number;
  patrol_x: (x: number, speed: number, range: number, time: number) => number;
};
export async function physics(url = wasm) {
  const { instance } = await WebAssembly.instantiate(await (await fetch(url)).arrayBuffer());
  return instance.exports as unknown as Physics;
}

export type Controls = "left" | "right" | "up" | "down" | "jump";
export type Status = {
  name: string;
  shownProperties: { name: string; value: string }[];
  mode: "explore" | "jump" | "screen";
  end: string | true;
  message: string;
};
export const num = (v: Props[string] | undefined, d: number) =>
  typeof v === "number" && Number.isFinite(v) ? v : d;
export type CodeLocation = { id: string; line: number; rule?: string };
export type LogEntry = {
  source?: CodeLocation;
  repeats?: number;
  tick: number;
  target?: string;
  other?: string;
  chain?: number;
  startup?: boolean;
  action?: string;
  id: number;
  text: string;
  time: string;
  object?: string;
  detail?: string;
};
// Reserve most of the 200-entry history for the player's actions.
const setupLogLimit = 50;
// Matches Obstacle::Recovering in the motion engine.
const recovering = 3;
export class Session {
  scripts?: Bridge;
  trace: LogEntry[] = [];
  private numbers = new Map<string, number>();
  private serial = 0;
  private cause = 0;
  private chain?: number;
  readonly ruleRanges = new Map<string, RuleRange[]>();
  private source?: CodeLocation;
  // Reuse the cause across synchronous behaviour effects and the async Python
  // reply. Two things happening during one frame need not be related.
  eventCause() {
    return this.chain ?? ++this.cause;
  }
  inChain(fn: () => void, cause?: number, source?: CodeLocation) {
    const previousSource = this.source;
    this.source = source;
    const previous = this.chain;
    this.chain = cause ?? this.eventCause();
    try {
      fn();
    } finally {
      this.chain = previous;
      this.source = previousSource;
    }
  }
  game: Game;
  level!: Level;
  player?: Item;
  frame = 0;
  time = 0;
  cam = 0;
  top = 0;
  face = 1;
  vy = 0;
  life = 0;
  input = new Set<string>();
  private changed = new Map<string, Definition>();
  private drifters = new Map<
    string,
    { item: Item; w: number; h: number; rule: number; waitForStart: boolean }
  >();
  private timers: {
    at: number;
    interval: number;
    target: Game | Level | Item;
    event: string | number;
  }[] = [];
  private moving = new Map<string, { item: Item; vx: number; vy: number; expires: number }>();
  private taps: [number, number][] = [];
  private keys: [string, boolean][] = [];
  name(target: Game | Level | Item) {
    if ("levels" in target) return "Game";
    if (!("object" in target)) return target.name;
    const def = this.definition(target);
    return def ? copyName(target, def) : "Object";
  }
  log(
    message: string,
    target?: Game | Level | Item,
    detail?: string,
    action?: string,
    other?: Game | Level | Item,
    { startup, rule }: { startup?: number; rule?: string } = {},
  ) {
    const tick = this.replay?.tick ?? this.time;
    const entry = {
      tick,
      target: target?.id,
      other: other?.id,
      source:
        this.source ??
        (rule && target && "object" in target ? { id: target.object, line: 0, rule } : undefined),
      chain: startup ?? this.chain,
      startup: startup !== undefined,
      action,
      id: ++this.serial,
      time: (tick / 60).toFixed(1) + "s",
      text: message.slice(0, 240),
      object: target && "object" in target ? target.object : undefined,
      detail: detail?.slice(0, 160),
    };
    this.replay?.event(entry);
    this.trace.push(entry);
    if (this.trace.length > 200) this.trace.shift();
  }
  definition(item: Item) {
    return this.changed.get(item.id) ?? this.game.objects[item.object];
  }
  touchingNames(item: Item) {
    if (item === this.player)
      return this.nearby.flatMap((o) => {
        const name = this.definition(o)?.name;
        return name && this.lastHit.has(o.id) && !this.hidden.has(o.id) ? [name] : [];
      });
    const player = this.player && this.definition(this.player);
    return player && this.lastHit.has(item.id) ? [player.name] : [];
  }
  key(name: string, down: boolean) {
    if (this.input.has(name) === down) return;
    if (down) this.input.add(name);
    else this.input.delete(name);
    if (this.scripts && this.keys.length < 128) this.keys.push([name, down]);
  }
  cancelTimer(target: Game | Level | Item, event: string | number) {
    this.timers = this.timers.filter((t) => t.target !== target || t.event !== event);
  }
  after(target: Game | Level | Item, seconds: number, event: string | number, repeat = false) {
    if (!Number.isFinite(seconds) || seconds < 0 || (repeat && !seconds))
      throw Error("Use a positive number of seconds, like 0.5.");
    if (repeat) this.cancelTimer(target, event);
    if (this.timers.length >= 512)
      throw Error("Too many timers. Start a repeating timer once in on_start(self).");
    const delay = Math.max(1, Math.round(seconds * 60));
    this.timers.push({ at: this.time + delay, interval: repeat ? delay : 0, target, event });
  }
  move(item: Item, vx: number, vy: number, seconds: number) {
    if (![vx, vy, seconds].every(Number.isFinite) || seconds < 0 || item === this.player)
      throw Error("Use fly on a non-player with a speed and a lifetime.");
    this.moving.set(item.id, { item, vx, vy, expires: this.time + Math.round(60 * seconds) });
  }
  private patrolClocks = new Map<string, { pausedAt?: number; delay: number }>();
  pausePatrol(item: Item, pause: boolean) {
    if (this.definition(item)?.behavior !== "Patrol")
      throw Error("Add Patrol to this object first.");
    const clock = this.patrolClocks.get(item.id) ?? { delay: 0 };
    if (pause === (clock.pausedAt !== undefined)) return;
    if (pause) clock.pausedAt = this.time;
    else {
      clock.delay += this.time - (clock.pausedAt ?? this.time);
      clock.pausedAt = undefined;
    }
    this.patrolClocks.set(item.id, clock);
    this.log(
      this.name(item) + (pause ? " paused Patrol" : " resumed Patrol"),
      item,
      undefined,
      pause ? "pause_patrol()" : "resume_patrol()",
    );
  }
  configure(item: Item, part: string, enabled: boolean, props: Props) {
    const current = this.definition(item);
    if (!current || item === this.player || !(part === "Patrol" || effects.some((x) => x === part)))
      throw Error(
        "Choose Patrol, Hazard, Bounce, Stomp, Collect, Exit or Checkpoint on a non-player.",
      );
    if (!["Still", "Patrol"].includes(roleOf(current)))
      throw Error("Use a world object for movement and contact.");
    const def = { ...current, props: { ...item.props } };
    togglePart(def, part as Effect | "Patrol", enabled);
    for (const [k, v] of Object.entries(props)) {
      if (
        !Object.hasOwn(def.props, k) ||
        !["number", "boolean", "string"].includes(typeof v) ||
        typeof v !== typeof def.props[k]
      )
        throw Error("Check the setting " + k + " for " + part);
      def.props[k] = v;
    }
    item.props = def.props;
    if (this.replay)
      for (const [k, v] of Object.entries(item.props)) this.replay.set(item.id, k, v);
    this.changed.set(item.id, def);
    if (part === "Patrol" && !enabled) this.patrolClocks.delete(item.id);
    const settings = Object.entries(props)
      .map(([key, value]) => key + " " + value)
      .join(", ");
    this.log(
      this.name(item) + (enabled ? " added behaviour " : " removed behaviour ") + part,
      item,
      enabled
        ? [info[part as Effect | "Patrol"], settings].filter(Boolean).join(" · ")
        : "This behaviour is off now",
    );
  }

  jump = false;
  private animations = new Map<string, Animation>();
  animate(
    item: Item,
    action: "play_animation" | "pause_animation" | "go_to_frame",
    frame?: unknown,
  ) {
    const clock = this.animations.get(item.id);
    let next: Animation;
    if (action === "go_to_frame") {
      const def = this.definition(item);
      if (
        !def ||
        typeof frame !== "number" ||
        !Number.isInteger(frame) ||
        frame < 1 ||
        frame > frameCount(def)
      )
        return;
      const offset = (frame - 1) * frameDuration(def);
      if (clock?.paused && clock.offset === offset) return;
      next = { paused: true, offset };
    } else if (action === "play_animation") {
      if (!clock?.paused) return;
      next = { paused: false, offset: clock.offset - this.time };
    } else {
      if (clock?.paused) return;
      next = { paused: true, offset: imageTime(clock, this.time) };
    }
    this.animations.set(item.id, next);
    this.replay?.animate(item, next);
  }
  private flashes = new Map<string, number>();
  flash(item: Item, seconds: number) {
    const until = this.time + Math.round(seconds * 60);
    this.flashes.set(item.id, until);
    this.replay?.flash(item, until);
  }
  private blinking(item: Item) {
    const left = (this.flashes.get(item.id) ?? 0) - this.time;
    return left > 0 && left % 8 >= 5;
  }
  private walls = new Map<string, number>();
  wall(item: Item, side: string) {
    if (
      !this.definition(item)?.code.includes("on_touch_wall") &&
      !item.script?.includes("on_touch_wall")
    )
      return;
    const key = item.id + ":" + side;
    const previous = this.walls.get(key);
    this.walls.set(key, this.time);
    if (previous === undefined || previous < this.time - 1)
      this.scripts?.event(item, "touch_wall", undefined, side);
  }
  immunity = 0;
  spawnPoint = { x: 0, y: 0 };
  checkpoint?: { x: number; y: number };
  // A script can stop the simulation silently. Built-in endings may supply a title.
  end: Status["end"] = "";
  private notice?: { text: string; at: number };
  showMessage(text: string) {
    this.notice = { text: text.slice(0, 120), at: this.time };
    this.replay?.message(this.notice.text);
  }
  hidden = new Set<string>();
  private dynamic = new Set<Item>();
  private playerOnly: Set<string>;
  private acceleration(item: Item, def: Definition) {
    return (item.props.gravity ?? hasGravity(def)) ? 900 : 0;
  }
  trackMotion(item: Item) {
    const def = this.definition(item);
    if (
      !def ||
      item.screen ||
      def.behavior === "Drift" ||
      ["Player", "Explorer"].includes(def.behavior)
    )
      return;
    if (!def.scriptedRole && def.behavior === "Walk towards player") return;
    if (
      this.acceleration(item, def) ||
      item.props.vx ||
      item.props.vy ||
      (def.pythonRules && !def.scriptedRole && def.behavior === "Patrol")
    )
      this.dynamic.add(item);
    else this.dynamic.delete(item);
  }
  private applyMotion() {
    for (const item of this.dynamic) {
      if (this.hidden.has(item.id)) {
        this.dynamic.delete(item);
        continue;
      }
      if (this.moving.has(item.id)) continue;
      const def = this.definition(item)!;
      const acceleration = this.acceleration(item, def);
      const vy = num(item.props.vy, 0);
      if (acceleration || vy) {
        this.body.set_gravity(acceleration);
        const { w, h } = this.boundsOf(def, item);
        const state = this.motionState(
          this.body.displace(item.x - this.offsetX(item, w), item.y, vy, w, h, 0, 0, true, false),
        );
        const y = state[1] ?? item.y;
        const next = state[2] ?? 0;
        if (y > this.level.height) {
          this.hide(item.id);
          continue;
        }
        if (state[3] !== recovering && vy > 0 && next === 0) this.scripts?.event(item, "land");
        if (next !== vy) {
          item.props.vy = next;
          this.replay?.set(item.id, "vy", next);
        }
        if (state[3] === recovering) {
          this.relocate(item, (state[0] ?? 0) + this.offsetX(item, w), y);
          continue;
        }
        if (y !== item.y) this.relocate(item, item.x, y);
      }
      const vx = Math.min(600, Math.max(-600, num(item.props.vx, 0)));
      if (vx) {
        const before = item.x;
        this.displace(item, vx / 60, 0, false, false);
        if (Math.abs(item.x - before) + 0.0001 < Math.abs(vx / 60))
          this.wall(item, vx < 0 ? "left" : "right");
      }
      if (def.pythonRules && !def.scriptedRole && def.behavior === "Patrol") this.patrol(item, def);
    }
  }
  private patrol(item: Item, def: Definition) {
    // Match the Patrol card in convert.ts. The WASM probe returns a candidate
    // position and an obstacle flag without committing the step.
    let step = num(item.props.step, 0);
    if (!step) return;
    const { w, h } = this.boundsOf(def, item);
    const origin = this.startPos.get(item.id) ?? item.x;
    const limit = num(def.props.range, 30);
    const probe = () =>
      this.motionState(
        this.body.displace(
          item.x - this.offsetX(item, w),
          item.y,
          0,
          w,
          h,
          step,
          0,
          false,
          !this.flying,
        ),
      );
    let result = probe();
    if (result[3] === recovering) {
      this.relocate(item, (result[0] ?? 0) + this.offsetX(item, w), result[1] ?? item.y);
      return;
    }
    if (Math.abs(item.x + step - origin) > limit || result[3]) {
      step = -step;
      item.props.step = step;
      item.props.flipped = !item.props.flipped;
      this.replay?.set(item.id, "step", step);
      this.replay?.set(item.id, "flipped", item.props.flipped);
      result = probe();
    }
    if (!result[3] && result[0] !== undefined)
      this.relocate(item, result[0] + this.offsetX(item, w), item.y);
  }
  private falling = new Map<string, number>();
  private blockedBy = new Map<string, number>();
  private stateView?: Float64Array;
  // All three Rust calls write to the same five doubles. Read before the next
  // call and refresh the cached view if the WebAssembly memory grows.
  private motionState(ptr: number) {
    const state = this.stateView;
    if (state && state.buffer === this.body.memory.buffer && state.byteOffset === ptr) return state;
    this.stateView = new Float64Array(this.body.memory.buffer, ptr, 5);
    return this.stateView;
  }
  private startPos = new Map<string, number>();
  private regions = new Map<number, Item[]>();
  private nearby: Item[] = [];
  private painted: Item[] = [];
  private visible: Item[] = [];
  private activeRegion = Number.NaN;
  private far: Item[] = [];
  private lastHit = new Set<string>();
  private carried = new Map<string, Props>();
  private propsAtEntry: Props = {};
  private next = "";
  readonly slidingPlayers = new WeakSet<Item>();
  flying = false;
  private levelNumber = 0;
  private initialProps: Props;
  constructor(
    source: Game,
    first: string,
    public body: Physics,
    public sound: Soundtrack,
    public replay?: Replay,
  ) {
    this.game = structuredClone(source);
    this.playerOnly = prepareRules(this.game, replay ? this.ruleRanges : undefined);
    applyPropertyConventions(this.game);
    this.initialProps = structuredClone(this.game.props);
    this.load(first);
  }
  private displays: { name: string; key: string; label: string; owner: Game | Level | Item }[] = [];
  private linkDisplay(scope: Scope, owner: Game | Level | Item) {
    for (const [key, option] of Object.entries(scope.propertySettings ?? {})) {
      if (option.label === undefined || owner.props[key] === undefined) continue;
      this.displays.push({ name: scope.id + "." + key, key, label: option.label, owner });
    }
  }
  get status(): Status {
    return {
      name: this.level.name,
      shownProperties: this.displays.map(({ name, key, label, owner }) => ({
        name,
        value: label + " " + String(owner.props[key]),
      })),
      mode: !this.player ? "screen" : this.flying ? "explore" : "jump",
      end: this.end,
      // A recent gameplay tip should never be mistaken for the result.
      message:
        this.notice && (this.end ? this.notice.at === this.time : this.time - this.notice.at < 180)
          ? this.notice.text
          : "",
    };
  }
  private load(id: string) {
    this.levelNumber = this.game.levels.findIndex((l) => l.id === id || l.name === id);
    const original = this.game.levels[this.levelNumber];
    if (!original) {
      this.end = "Level not found";
      return;
    }
    this.level = structuredClone(original);
    for (const i of this.level.items)
      if (this.game.objects[i.object]?.instanceCode === false) delete i.script;
    this.numbers = numberItems(this.level);
    this.propsAtEntry = { ...this.game.props };
    this.time = 0;
    this.replay?.begin(original, this.game.props);
    this.log("Opened " + this.level.name, this.level);
    this.changed.clear();
    this.patrolClocks.clear();
    this.timers = [];
    this.keys = [];
    this.taps = [];
    this.moving.clear();
    this.drifters.clear();
    this.startPos.clear();
    this.dynamic.clear();
    this.falling.clear();
    this.blockedBy.clear();
    this.hidden.clear();
    this.regions.clear();
    this.lastHit.clear();
    this.far = [];
    this.cam = 0;
    this.top = 0;
    this.time = 0;
    this.immunity = 0;
    this.animations.clear();
    this.flashes.clear();
    this.walls.clear();
    this.face = 1;
    this.vy = 0;
    this.next = "";
    this.end = "";
    this.notice = undefined;
    this.activeRegion = Number.NaN;
    this.player = undefined;
    this.flying = false;
    this.checkpoint = undefined;
    this.jump = false;
    this.input.clear();
    const candidate = levelPlayer(this.game, this.level);
    // New movement scripts claim the role in Start. Keep saved controllers
    // and older scripts which predate level.player working as before.
    const controlled =
      candidate && !this.level.controller && this.definition(candidate)?.assignsPlayer
        ? undefined
        : candidate;
    this.spawnPoint = { x: candidate?.x ?? 0, y: candidate?.y ?? 0 };
    if (candidate) this.flying = this.definition(candidate)?.behavior === "Explorer";
    let setupEntries = 0;
    const startup = ++this.cause;
    for (const actor of this.level.items) {
      const def = this.game.objects[actor.object];
      if (!def) continue;
      actor.props = { ...def.props, ...actor.props, ...this.carried.get(actor.object) };
      if (actor === candidate) actor.props.safe_until = 0;
      this.trackMotion(actor);
      this.trackDrift(actor, def);
      this.replay?.add(actor);
      this.index(actor);
      if (setupEntries < setupLogLimit) {
        // Presets have already expanded to Python on the play copy.
        const original = this.replay?.game.objects[actor.object] ?? def;
        for (const part of activeRules(original)) {
          const values = extra(part)
            ? Object.entries(original.helpers?.[part] ?? {})
                .filter(([key]) => key !== "owns_target")
                .map(([key, v]) => key + " " + v)
            : settingsOf(original, part).map(
                (key) => key + " " + (actor.props[key] ?? original.props[key]),
              );
          this.log(
            this.name(actor) +
              " added behaviour " +
              (original.pythonRules || extra(part) ? ruleName(part, original) : part),
            actor,
            [extra(part) ? undefined : info[part], values.join(", ")].filter(Boolean).join(" · "),
            part,
            undefined,
            { startup, rule: part },
          );
          if (++setupEntries === setupLogLimit) break;
        }
      }
      if (actor === controlled) {
        this.player = actor;
        this.flying =
          def.behavior === "Explorer" || (def.behavior !== "Player" && !hasGravity(def));
        this.body.spawn(actor.x, actor.y, this.level.width);
      }
    }
    if (!this.player) this.body.spawn(0, 0, this.level.width);
    this.body.world_height(this.level.height);
    this.syncTiles();
    this.refreshDisplays();
    this.life++;
    this.focus();
    this.recordView();
  }
  setPlayer(actor?: Item) {
    if (actor === this.player) return;
    if (actor && (actor.screen || this.hidden.has(actor.id)))
      throw Error("Choose a visible object on the map as the player.");
    const def = actor && this.definition(actor);
    this.player = actor;
    this.flying =
      !!def && (def.behavior === "Explorer" || (def.behavior !== "Player" && !hasGravity(def)));
    this.vy = 0;
    this.spawnPoint = { x: actor?.x ?? 0, y: actor?.y ?? 0 };
    if (actor) actor.props.safe_until ??= 0;
    this.body.move_to(this.spawnPoint.x, this.spawnPoint.y, 0);
    this.refreshDisplays();
    this.focus();
    this.recordView();
  }
  private refreshDisplays() {
    this.displays = [];
    const hero = this.player && this.definition(this.player);
    if (this.player && hero) this.linkDisplay(hero, this.player);
    this.linkDisplay(this.game, this.game);
    this.linkDisplay(this.level, this.level);
  }
  private index(actor: Item) {
    if (!this.startPos.has(actor.id)) this.startPos.set(actor.id, actor.x);
    if (actor.screen || num(actor.props.range, 0) > 256) {
      this.far.push(actor);
      return;
    }
    const bucket = Math.floor(actor.x / 384) + Math.floor(actor.y / 216) * 100000;
    if (!this.regions.has(bucket)) this.regions.set(bucket, []);
    this.regions.get(bucket)?.push(actor);
  }
  private focus() {
    if (this.flying || !this.player) {
      const view = cameraFor(this.level, this.player);
      this.cam = view.x;
      this.top = view.y;
    } else {
      this.cam = Math.max(0, Math.min(this.level.width - 384, Math.round(this.player.x - 144)));
      const feet = Math.round(this.player.y);
      const desired = Math.max(feet - 156, Math.min(feet - 82, this.top));
      this.top = Math.max(0, Math.min(this.level.height - 216, desired));
    }
    const region = Math.floor(this.cam / 384) + Math.floor(this.top / 216) * 100000;
    if (region === this.activeRegion) return;
    this.activeRegion = region;
    this.nearby = [];
    for (let dy = -1; dy <= 2; dy++)
      for (let dx = -1; dx <= 2; dx++)
        for (const i of this.regions.get(region + dy * 100000 + dx) ?? []) this.nearby.push(i);
    this.nearby.push(...this.far);
    const visible =
      this.player && !this.nearby.includes(this.player)
        ? [...this.nearby, this.player]
        : this.nearby;
    this.visible = visible;
    this.painted = ordered(visible, this.player?.id, this.level, this.game);
  }
  go(name: string) {
    this.next = name;
    this.transition();
  }
  add(item: Item) {
    item.number = (this.numbers.get(item.object) ?? 0) + 1;
    this.numbers.set(item.object, item.number);
    this.trackMotion(item);
    this.trackDrift(item, this.definition(item), true);
    this.replay?.add(item);
    this.log(
      this.name(item) + " appeared",
      item,
      "At x " + Math.round(item.x) + ", y " + Math.round(item.y),
      item.id.startsWith("@created") ? "create()" : "spawn()",
    );
    this.level.items.push(item);
    this.index(item);
    this.activeRegion = Number.NaN;
    this.focus();
  }
  private looseWalls: ReturnType<typeof placed>[] = [];
  private tileNames?: Map<string, Tile>;
  drawTile(name: string, x: number, y: number, pixel: boolean) {
    this.tileNames ??= namedTiles(this.game);
    const id = this.tileNames.get(name);
    if (!id) throw Error("No tile called “" + name + "”. Choose a name from Map.");
    if (!Number.isFinite(x) || !Number.isFinite(y))
      throw Error("Use numbers for the tile position.");
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.level.width || y >= this.level.height) return;
    const wide = tileSettings(this.game, id).pixels?.length === 512;
    const target = pixel
      ? { x, y, width: wide ? (32 as const) : (16 as const) }
      : brushCell({ grid: wide ? "Diamond" : "Square" }, x, y);
    // Scripts often repaint the same tile every update. A repeated top stamp
    // changes neither the image nor collisions, so keep it out of replay.
    const serial = this.level.paintSerial;
    if (serial) {
      const key = typeof target === "number" ? target : freeTileBase + serial;
      const pos = this.level.freeTiles?.[key];
      if (
        this.level.ground[key] === id &&
        this.level.paintOrder?.[key] === serial &&
        (typeof target === "number" || (pos?.x === x && pos.y === y))
      )
        return false;
    }
    paintTile(this.game, this.level, id, target);
    this.replay?.paint(id, target);
    return true;
  }
  syncTiles() {
    this.body.clear_tiles();
    this.diamondWalls.clear();
    this.looseWalls = [];
    for (const [key, tile] of Object.entries(this.level.ground)) {
      const { collision } = tileSettings(this.game, tile);
      if (collision === "scenery") continue;
      const free = this.level.freeTiles?.[key];
      if (free) {
        const { x, y, width } = free;
        this.looseWalls.push(
          width === 16
            ? [
                [x, y],
                [x + 16, y],
                [x + 16, y + 16],
                [x, y + 16],
              ]
            : [
                [x + 16, y],
                [x + 32, y + 8],
                [x + 16, y + 16],
                [x, y + 8],
              ],
        );
        continue;
      }
      if (isStamp(Number(key))) {
        const { x, y } = tilePosition(Number(key));
        this.diamondWalls.set(Number(key), [
          [x + 16, y],
          [x + 32, y + 8],
          [x + 16, y + 16],
          [x, y + 8],
        ]);
        continue;
      }
      const { col, row } = decodeCell(Number(key));
      this.body.tile_at(col, row, collision === "wall" || this.flying);
    }
  }
  private diamondWalls = new Map<number, ReturnType<typeof placed>>();
  obstacles(includeTiles = false) {
    const boxes: ReturnType<typeof placed>[] = [];
    for (const item of this.nearby) {
      if (item.screen || item === this.player || this.hidden.has(item.id)) continue;
      const def = this.definition(item);
      if (!def || !(item.props.solid ?? def.solid)) continue;
      boxes.push(...this.contact(def, item));
    }
    boxes.push(...this.looseWalls);
    if (includeTiles && this.player && this.diamondWalls.size) {
      // Only shapes within one step of the player can block this frame.
      const p = this.player,
        b = bounds(shape(this.definition(p)!, p));
      const left = p.x + b.left - 26,
        top = p.y + b.top - 26;
      for (let y = Math.ceil(top / 8) * 8; y <= top + b.h + 36; y += 8) {
        const offset = y % 16 === 0 ? 0 : 16;
        for (let x = Math.ceil((left - offset) / 32) * 32 + offset; x <= left + b.w + 52; x += 32) {
          const wall = this.diamondWalls.get(stamp(x, y));
          if (wall) boxes.push(wall);
        }
      }
    }
    return boxes;
  }
  private reach(actor: Item) {
    this.next = String(actor.props.target ?? "Next");
  }
  transition() {
    if (!this.next || (this.scripts && !this.scripts.settled)) return;
    for (const actor of this.level.items)
      if (actor.props.persistent === true && !this.hidden.has(actor.id))
        this.carried.set(actor.object, actor.props);
    const target = this.next === "Next" ? this.game.levels[this.levelNumber + 1]?.id : this.next;
    this.next = "";
    this.sound.play("win");
    if (!target) {
      this.end = "You did it!";
      return;
    }
    this.load(target);
  }
  restartGame() {
    this.carried.clear();
    this.game.props = structuredClone(this.initialProps);
    this.load(this.game.levels[0]!.id);
  }
  restart() {
    this.game.props = { ...this.propsAtEntry };
    if (this.player) this.carried.delete(this.player.object);
    this.load(this.level.id);
  }
  tap(x: number, screenY: number) {
    if (this.scripts && this.time === 0) {
      if (this.taps.length < 64) this.taps.push([x, screenY]);
      return;
    }
    this.inChain(() => this.handleTap(x, screenY));
  }
  private offsetX(item: Item, width: number) {
    const d = this.definition(item)!;
    if (!d.hitbox && !d.mask) return 0;
    return -bounds(shape(d, item)).left - width / 2;
  }
  private boundsOf(d: Definition, item: Item) {
    if (!d.hitbox && !d.mask) return scaledDimensions(d, item);
    return bounds(shape(d, item));
  }
  private contact(d: Definition, item: Item) {
    return pieces(d, item).map((q) => placed(q, item.x, item.y));
  }
  private handleTap(x: number, screenY: number) {
    this.scripts?.signal("screen_tap", Math.round(x), Math.round(screenY));
    for (const item of [...this.painted].reverse()) {
      const y = screenY + (item.screen ? 0 : this.top);
      const def = this.definition(item);
      if (!def || item.props.visible === false || this.hidden.has(item.id)) continue;
      if (hitsPicture(def, item, x + (item.screen ? 0 : this.cam), y)) {
        this.log("Tapped " + this.name(item), item, undefined, "Tapped", undefined, {
          rule: def.behavior === "Button" && !def.scriptedRole ? "Button" : undefined,
        });
        this.scripts?.event(item, "tap");
        if (def.behavior === "Button" && !def.scriptedRole) this.reach(item);
        this.transition();
        return;
      }
    }
  }
  changeProperty(kind: "reward" | "damage", delta: number) {
    // A saved player-local health setting can supply the rule in older games.
    const gameKey = linkedProperty(this.game, kind);
    const obj = gameKey ? this.game : this.player;
    const hero = !gameKey && kind === "damage" && this.player && this.definition(this.player);
    const key = gameKey ?? (hero && linkedProperty(hero, kind));
    if (!key || !obj || typeof obj.props[key] !== "number") return;
    obj.props[key] += delta;
    this.replay?.set(obj.id, key, obj.props[key]);
    if (delta)
      this.log(
        this.name(obj) + " set " + key + " = " + obj.props[key],
        obj,
        undefined,
        key + " = " + obj.props[key],
      );
    return obj.props[key];
  }
  damage(reset = false) {
    const p = this.player;
    if (!p || (!reset && this.immunity > 0)) return;
    if ((this.game.scriptVersion ?? 1) < 5) this.scripts?.event(p, "hurt");
    this.sound.play("hurt");
    const remaining = this.changeProperty("damage", -1);
    if (remaining !== undefined && remaining <= 0) {
      this.end = "Try again!";
      return;
    }
    this.immunity = 75;
    this.flash(p, 1.25);
    if (reset) {
      const point =
        this.checkpoint ?? this.game.levels[this.levelNumber]?.items.find((i) => i.id === p.id);
      p.x = point?.x ?? 24;
      p.y = point?.y ?? 24;
    }
    this.body.move_to(p.x, p.y, -170);
  }
  usesPlayerPhysics(item: Item) {
    return item === this.player && ["Player", "Explorer"].includes(this.definition(item)!.behavior);
  }
  tick() {
    if (this.end || (this.scripts && !this.scripts.before())) return;
    const life = this.life;
    for (const [x, y] of this.taps.splice(0)) {
      this.inChain(() => this.handleTap(x, y));
      if (this.life !== life) return;
    }
    // Taps can arrive while on_start is still running. Finish its message
    // batch before changing the level generation or the replies would be stale.
    if (this.next && this.scripts) {
      if (this.scripts.settled) this.transition();
      else this.scripts.flush(false, true);
      return;
    }
    this.frame++;
    if (this.replay) this.replay.tick++;
    this.time++;
    for (const [name, down] of this.keys.splice(0)) {
      this.scripts?.signal(down ? "key_press" : "key_release", name);
      this.scripts?.signal(down ? "key_down" : "key_up", name === "jump" ? "up" : name);
    }
    if (this.scripts)
      for (const key of this.input)
        if (["left", "right", "up", "down", "a", "b", "jump"].includes(key))
          this.scripts.signal("key_pressed", key === "jump" ? "up" : key);
    if (this.time % 60 === 0) this.scripts?.signal("second");
    if (this.timers.length)
      this.timers = this.timers.filter((t) => {
        if (this.hidden.has(t.target.id)) return false;
        if (t.at > this.time) return true;
        this.scripts?.event(
          t.target,
          typeof t.event === "number"
            ? "@sheet_timer"
            : t.event.startsWith("@named:")
              ? "timer"
              : "@timer",
          undefined,
          typeof t.event === "string" && t.event.startsWith("@named:") ? t.event.slice(7) : t.event,
        );
        t.at += t.interval;
        return t.interval > 0;
      });
    for (const [id, m] of this.moving) {
      if (this.time >= m.expires || this.hidden.has(id)) {
        this.moving.delete(id);
        this.hide(id);
        continue;
      }
      this.relocate(m.item, m.item.x + m.vx / 60, m.item.y + m.vy / 60);
    }
    this.applyMotion();
    this.advanceDrift();
    if (this.immunity > 0) this.immunity--;
    const p = this.player;
    const direction = (a: Controls, b: Controls) =>
      Number(this.input.has(a)) - Number(this.input.has(b));
    if (p && this.usesPlayerPhysics(p)) {
      const scripted = this.definition(p)?.scriptedRole;
      const gravity = this.acceleration(p, this.definition(p)!);
      this.body.set_gravity(gravity);
      const free = this.flying && !gravity;
      const pace = num(p.props.speed, 120);
      const vx = num(p.props.vx, scripted ? 0 : direction("right", "left") * pace);
      const vy = num(p.props.vy, scripted ? 0 : direction("down", "up") * pace);
      const wasFalling = this.vy > 0;
      const slide = free && this.slidingPlayers.has(p);
      this.body.set_slide(slide);
      this.body.player_scale(scaleOf(p));
      this.body.clear_obstacles();
      const playerShapes = pieces(this.definition(p)!, p);
      for (const solid of this.obstacles(true))
        for (const playerShape of playerShapes) {
          const axes = intervals(playerShape, solid);
          axes.forEach((a, n) => {
            this.body.obstacle_axis(n === 0, ...a);
          });
        }
      const previousX = p.x;
      const previousY = p.y;
      const ptr = this.body.advance_axes(
        Math.sign(vx),
        Math.sign(vy),
        !scripted && this.jump,
        Math.abs(vx),
        num(p.props.jump_strength ?? p.props.jump, 330),
        free,
        Math.abs(vy),
      );
      const state = this.motionState(ptr);
      p.x = state[0] ?? 0;
      p.y = state[1] ?? 0;
      this.face = state[2] ?? 1;
      this.vy = state[3] ?? 0;
      if (
        vx &&
        !(slide && !vy && p.y !== previousY) &&
        Math.abs(p.x - previousX) + 0.0001 < Math.min(600, Math.abs(vx)) / 60
      ) {
        if (p.props.vx !== undefined) p.props.vx = 0;
        this.wall(p, vx < 0 ? "left" : "right");
      }
      if (
        free &&
        vy &&
        !(slide && !vx && p.x !== previousX) &&
        Math.abs(p.y - previousY) + 0.0001 < Math.min(600, Math.abs(vy)) / 60 &&
        p.props.vy !== undefined
      )
        p.props.vy = 0;
      if (wasFalling && this.body.grounded()) this.scripts?.event(p, "land");
      if (state[4]) {
        this.inChain(() => {
          this.log(this.name(p) + " jumped", p, undefined, "Jump", undefined, {
            rule: this.definition(p)?.scriptedRole ? undefined : "Player",
          });
          this.sound.play("jump");
          this.scripts?.event(p, "jump");
        });
      }
      if (p.y > this.level.height + 26) this.damage(true);
    }
    this.jump = false;
    this.focus();
    const playerContact = p ? this.contact(this.definition(p)!, p) : undefined;
    const hits = new Set<string>();
    for (const item of this.nearby) {
      const def = this.definition(item);
      if (!def || item === p || this.hidden.has(item.id)) continue;
      if (
        !def.scriptedRole &&
        p &&
        !item.screen &&
        followsPlayer(def.behavior) &&
        !this.moving.has(item.id)
      ) {
        this.pursue(item, def);
        if (this.hidden.has(item.id)) continue;
      } else if (!def.pythonRules && !def.scriptedRole && def.behavior === "Patrol") {
        const clock = this.patrolClocks.get(item.id);
        if (clock?.pausedAt === undefined)
          item.x = this.body.patrol_x(
            this.startPos.get(item.id) ?? item.x,
            num(item.props.speed, 28),
            num(item.props.range, 30),
            this.time - (clock?.delay ?? 0),
          );
        this.replay?.move(item);
      }
      if (!p || item.screen || !playerContact) continue;
      const targetShapes = this.contact(def, item);
      if (!playerContact.some((a) => targetShapes.some((b) => touches(a, b)))) continue;
      hits.add(item.id);
      if (this.lastHit.has(item.id)) continue;
      this.inChain(() => {
        this.log(
          this.name(p) + " touched " + this.name(item),
          item,
          "Collision",
          "Touched " + this.name(p),
          p,
        );
        this.scripts?.event(p, "collision", item);
        const action = def.contact ?? "Auto";
        if (action === "Auto" || action === "Script") this.scripts?.event(item, "collision", p);
        if (action === "Ignore" || action === "Script") return;
        if (action === "Hurt") {
          this.damage();
          return;
        }
        if (action === "Reward") {
          this.changeProperty("reward", def.reward ?? 5);
          this.sound.play("collect");
          return;
        }
        const parts = action === "Bounce" ? (["Bounce"] as const) : effectsOf(def);
        this.react(item, parts);
      });
    }
    if (this.scripts) this.objectContacts(hits);
    this.lastHit = hits;
    this.recordView();
    this.scripts?.flush(false, Boolean(this.next));
    if (!this.end) this.transition();
  }
  hide(id: string) {
    this.hidden.add(id);
    this.animations.delete(id);
    this.flashes.delete(id);
    if (this.walls.size) {
      this.walls.delete(id + ":left");
      this.walls.delete(id + ":right");
    }
    if (this.player?.id === id) this.setPlayer();
    this.drifters.delete(id);
    this.replay?.remove(id);
  }
  private recordView() {
    if (!this.replay) return;
    const hop =
      (this.input.has("left") || this.input.has("right")) && Math.floor(this.time / 6) % 2;
    const flags =
      (this.face < 0 ? 1 : 0) |
      (hop && !this.flying ? 2 : 0) |
      (this.player && this.blinking(this.player) ? 4 : 0);
    this.replay.camera(this.cam, this.top, this.player, flags);
  }
  displace(item: Item, dx: number, dy: number, gravity: boolean, avoidGaps: boolean) {
    const def = this.definition(item);
    if (!def || ![dx, dy].every(Number.isFinite)) throw Error("Use two distances in move().");
    if (gravity) this.body.set_gravity(900);
    const { w, h } = this.boundsOf(def, item);
    const state = this.motionState(
      this.body.displace(
        item.x - this.offsetX(item, w),
        item.y,
        this.falling.get(item.id) ?? 0,
        w,
        h,
        dx,
        dy,
        gravity,
        avoidGaps,
      ),
    );
    this.falling.set(item.id, state[2] ?? 0);
    this.blockedBy.set(item.id, state[3] ?? 0);
    if ((state[1] ?? 0) > this.level.height) {
      this.hide(item.id);
      return;
    }
    this.relocate(
      item,
      state[0] === undefined ? item.x : state[0] + this.offsetX(item, w),
      state[1] ?? item.y,
    );
  }
  // displace computes a candidate step in scratch space. Only displace() above
  // commits the result. Sample all directions so turning in Python works immediately.
  sensors(item: Item) {
    const { w, h } = this.boundsOf(this.definition(item)!, item);
    this.body.set_gravity(900);
    const step = Math.min(600, Math.max(0, num(item.props.speed, 60))) / 60;
    const probe = (dx: number, dy: number, walk: boolean) =>
      this.motionState(
        this.body.displace(
          item.x - this.offsetX(item, w),
          item.y,
          this.falling.get(item.id) ?? 0,
          w,
          h,
          dx,
          dy,
          walk,
          false,
        ),
      );
    const grounded = this.usesPlayerPhysics(item)
      ? !!this.body.grounded()
      : !this.flying && probe(0, 0, true)[2] === 0;
    let mask = grounded ? 16 : 0;
    if (!step) return mask;
    for (const [dx, dy, bit] of [
      [step, 0, 1],
      [-step, 0, 2],
      [0, -step, 4],
      [0, step, 8],
    ] as const) {
      const state = probe(dx, dy, false);
      if (!state[3] && (dx ? state[0] !== item.x - this.offsetX(item, w) : state[1] !== item.y))
        mask |= bit;
    }
    return mask;
  }
  terrainData() {
    const tiles: Record<string, number> = {};
    for (const [key, id] of Object.entries(this.level.ground)) {
      const { collision } = tileSettings(this.game, id);
      if (collision === "scenery") continue;
      if (this.level.freeTiles?.[key]) continue;
      if (isStamp(Number(key))) {
        const { x, y } = tilePosition(Number(key));
        tiles["d" + (x + 16) + "," + y] = 2;
        tiles.diamonds = 1;
        continue;
      }
      const { col, row } = decodeCell(Number(key));
      tiles[col + "," + row] = this.flying || collision === "wall" ? 2 : 1;
    }
    return tiles;
  }
  motionProperties(item: Item) {
    const def = this.definition(item)!;
    const { w, h } = this.boundsOf(def, item);
    return {
      solid: def.solid ?? false,
      gravity: this.acceleration(item, def) > 0,
      avoid_gaps: true,
      vx: 0,
      vy: this.falling.get(item.id) ?? 0,
      width: w,
      height: h,
      frame:
        1 +
        (Math.floor(imageTime(this.animations.get(item.id), this.time) / frameDuration(def)) %
          frameCount(def)),
      blocked: !!this.blockedBy.get(item.id),
      ...(item === this.player
        ? {
            grounded: this.usesPlayerPhysics(item) && !!this.body.grounded(),
            immunity: this.immunity / 60,
            vy: this.usesPlayerPhysics(item) ? this.vy : (this.falling.get(item.id) ?? 0),
          }
        : {}),
    };
  }
  setPlayerVelocity(vy: number) {
    if (!this.player) return;
    this.vy = vy;
    this.body.move_to(this.player.x, this.player.y, vy);
  }
  private trackDrift(item: Item, def?: Definition, spawned = false) {
    if (def?.behavior !== "Drift" || (def.scriptedRole && !def.scriptedEdges) || item.screen)
      return;
    const { w, h } = this.boundsOf(def, item);
    // A new copy receives on_start in the next Python batch. Let that
    // batch choose its initial speed before testing the level edges.
    const waitForStart = spawned && def.code.includes("on_start");
    this.drifters.set(item.id, {
      item,
      w,
      h,
      waitForStart,
      // The Remove probe stops at the boundary with velocity intact.
      // Converted scripts decide how to react to the recorded side.
      rule: def.scriptedRole ? -1 : edgeRules.indexOf(def.edgeRule ?? "Bounce"),
    });
  }
  // Move independently of the camera so a distant object can arrive on screen.
  private advanceDrift() {
    for (const drifter of this.drifters.values()) {
      if (drifter.waitForStart) {
        drifter.waitForStart = false;
        continue;
      }
      const { item, w, h, rule } = drifter;
      if (this.moving.has(item.id)) continue;
      const props = item.props;
      const ptr = this.body.drift(
        item.x - this.offsetX(item, w),
        item.y,
        num(props.vx, 60),
        num(props.vy, 0),
        num(props.ax, 0),
        num(props.ay, 0) + this.acceleration(item, this.definition(item)!),
        w,
        h,
        this.level.width,
        this.level.height,
        rule === -1 ? 2 : rule,
      );
      const state = this.motionState(ptr);
      const vx = state[2] ?? 0,
        vy = state[3] ?? 0,
        hits = state[4] ?? 0;
      if (props.vx !== vx) this.replay?.set(item.id, "vx", vx);
      if (props.vy !== vy) this.replay?.set(item.id, "vy", vy);
      props.vx = vx;
      props.vy = vy;
      this.relocate(
        item,
        state[0] === undefined ? item.x : state[0] + this.offsetX(item, w),
        state[1] ?? item.y,
      );
      if (!hits) continue;
      this.inChain(() => {
        const action = ["bounced", "wrapped around", "disappeared", "stopped"][rule];
        const sides = ["left", "right", "top", "bottom"].filter((_, i) => hits & (1 << i));
        if (rule !== -1)
          this.log(
            this.name(item) + " " + action + " at the " + sides.join(" and ") + " edge",
            item,
            "Drift",
            edgeRules[rule],
            undefined,
            { rule: "Drift" },
          );
        for (const side of sides) this.scripts?.event(item, "edge", undefined, side);
        if (edgeRules[rule] === "Disappear") this.hide(item.id);
      });
    }
  }
  private pursue(item: Item, def: Definition) {
    const { w, h } = this.boundsOf(def, item);
    const fly = def.behavior === "Fly towards player";
    this.body.set_gravity(this.acceleration(item, def));
    const ptr = this.body.pursue(
      item.x - this.offsetX(item, w),
      item.y,
      this.falling.get(item.id) ?? 0,
      w,
      h,
      num(item.props.speed, fly ? 55 : 40),
      fly,
      this.flying,
    );
    const state = this.motionState(ptr);
    const obstacle = state[3] === recovering ? 0 : (state[3] ?? 0);
    // Log a change once, rather than the same wall on every simulation tick.
    if ((this.blockedBy.get(item.id) ?? 0) !== obstacle) {
      if (obstacle) {
        this.blockedBy.set(item.id, obstacle);
        this.log(
          this.name(item) + (obstacle === 1 ? " stopped at a wall" : " stopped at an edge"),
          item,
          "Walk towards player stays on the ground. Try Move towards player to go across.",
          obstacle === 1 ? "Wall" : "Edge",
          undefined,
          { rule: "Walk towards player" },
        );
      } else this.blockedBy.delete(item.id);
    }
    const vy = state[2] ?? 0;
    if (vy) this.falling.set(item.id, vy);
    else this.falling.delete(item.id);
    if ((state[1] ?? 0) > this.level.height) {
      this.hide(item.id);
      this.falling.delete(item.id);
      return;
    }
    this.relocate(
      item,
      state[0] === undefined ? item.x : state[0] + this.offsetX(item, w),
      state[1] ?? item.y,
    );
  }
  relocate(item: Item, x: number, y: number) {
    const bucket = (x: number, y: number) => Math.floor(x / 384) + Math.floor(y / 216) * 100000;
    const prev = bucket(item.x, item.y);
    item.x = Math.max(0, Math.min(this.level.width, x));
    item.y = Math.max(0, Math.min(this.level.height, y));
    this.replay?.move(item);
    if (prev !== bucket(item.x, item.y) && !this.far.includes(item)) {
      this.regions.set(
        prev,
        (this.regions.get(prev) ?? []).filter((i) => i !== item),
      );
      this.index(item);
      this.activeRegion = Number.NaN;
    }
    if (item === this.player) this.body.move_to(item.x, item.y, this.vy);
  }
  react(item: Item, parts: readonly Effect[]) {
    const p = this.player,
      def = this.definition(item);
    if (!p || !def || item === p) return;
    const report = (part: Effect) =>
      this.log(this.name(item) + " used behaviour " + part, item, undefined, part, undefined, {
        rule: part,
      });
    const { h } = this.boundsOf(def, item);
    if (parts.includes("Stomp") && this.vy > 0 && p.y <= item.y - h + 10) {
      report("Stomp");
      this.hide(item.id);
      this.body.move_to(p.x, p.y, -240);
      this.sound.play("jump");
      return;
    }
    for (const part of parts) {
      if (part === "Stomp") continue;
      report(part);
      switch (part) {
        case "Collect":
          this.hide(item.id);
          this.changeProperty("reward", num(item.props.points, 0));
          this.changeProperty("damage", num(item.props.healing, 0));
          // Keep old project events working. New games use on_collision on either object.
          if ((this.game.scriptVersion ?? 1) < 4) {
            this.scripts?.event(p, "collect", item);
            this.scripts?.event(this.level, "collect", item);
            this.scripts?.event(this.game, "collect", item);
          }
          this.sound.play("collect");
          break;
        case "Checkpoint":
          this.checkpoint = { x: item.x, y: item.y };
          this.sound.play("win");
          break;
        case "Hazard":
          this.damage();
          break;
        case "Bounce":
          this.body.move_to(p.x, p.y, -Math.min(750, num(item.props.power, 455)));
          this.sound.play("jump");
          break;
        case "Exit":
          this.reach(item);
          break;
      }
    }
  }
  // Only scripted non-player objects need additional actor-pair tests.
  private objectContacts(hits: Set<string>) {
    const pairs = new Map<string, number>();
    for (const item of this.nearby) {
      if (item === this.player || item.screen || this.hidden.has(item.id)) continue;
      const def = this.definition(item);
      if (
        !def ||
        ((this.playerOnly.has(def.id) ||
          (!def.code.includes("on_collision") && !/on_touch\b/.test(def.code))) &&
          !/on_(collision|touch)\b/.test(item.script ?? "")) ||
        !["Auto", "Script"].includes(def.contact ?? "Auto")
      )
        continue;
      const a = this.contact(def, item);
      for (const other of this.nearby) {
        if (item === other || other === this.player || other.screen || this.hidden.has(other.id))
          continue;
        const target = this.definition(other);
        if (!target || ["Button", "Label"].includes(target.behavior)) continue;
        const b = this.contact(target, other);
        if (!a.some((q) => b.some((r) => touches(q, r, false)))) continue;
        const key = item.id + ":" + other.id;
        hits.add(key);
        if (!this.lastHit.has(key)) {
          const pair = item.id < other.id ? key : other.id + ":" + item.id;
          const cause = pairs.get(pair) ?? this.eventCause();
          pairs.set(pair, cause);
          this.inChain(() => this.scripts?.event(item, "collision", other), cause);
        }
      }
    }
  }
  reorder() {
    this.painted = ordered(this.visible, this.player?.id, this.level, this.game);
  }
  draw(g: CanvasRenderingContext2D) {
    g.imageSmoothingEnabled = false;
    scenery(g, this.level.theme, this.cam, this.level.backdrop, this.game.objects, this.top);
    terrain(g, this.game, this.level, this.cam, this.top);
    if (this.level.drawingOrder === "Automatic") this.reorder();
    for (const item of this.painted) {
      const def = this.definition(item);
      if (!def || this.hidden.has(item.id) || this.blinking(item)) continue;
      const hero = item === this.player;
      const hop =
        hero && (this.input.has("left") || this.input.has("right"))
          ? Math.floor(this.time / 6) % 2
          : 0;
      const flip = hero
        ? this.face < 0
        : followsPlayer(def.behavior) && !!this.player && this.player.x < item.x;
      paintItem(
        g,
        hop && !this.flying ? { ...item, y: item.y - hop } : item,
        def,
        this.cam,
        false,
        this.time,
        !this.animations.get(item.id)?.paused && flip,
        this.top,
        imageTime(this.animations.get(item.id), this.time),
      );
    }
  }
}
