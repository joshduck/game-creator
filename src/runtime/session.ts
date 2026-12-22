import wasm from "../../target/wasm32-unknown-unknown/release/studio_engine.wasm?url";
import { dimensions, paintItem, scenery, terrain } from "../editor/art";
import { effectsOf } from "../editor/behaviors";
import { decodeCell, type Game, type Item, type Level, type Props } from "../editor/model";
import type { Bridge } from "../python/bridge";
import type { Soundtrack } from "./audio";

type Physics = {
  memory: WebAssembly.Memory;
  spawn: (x: number, y: number, width: number) => void;
  world_height: (height: number) => void;
  tile_at: (column: number, row: number, solid: boolean) => void;
  advance: (
    dx: number,
    dy: number,
    jump: boolean,
    speed: number,
    power: number,
    fly: boolean,
  ) => number;
  move_to: (x: number, y: number, vy: number) => void;
  patrol_x: (x: number, speed: number, range: number, time: number) => number;
};
export async function physics(url = wasm) {
  const { instance } = await WebAssembly.instantiate(await (await fetch(url)).arrayBuffer());
  return instance.exports as unknown as Physics;
}

export type Controls = "left" | "right" | "up" | "down" | "jump";
export type Status = {
  name: string;
  hearts: number;
  score: number;
  mode: "explore" | "jump" | "screen";
  end: string;
};
export const num = (v: Props[string] | undefined, d: number) =>
  typeof v === "number" && Number.isFinite(v) ? v : d;
export class Session {
  scripts?: Bridge;
  trace: string[] = [];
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
  input = new Set<Controls>();
  jump = false;
  immunity = 0;
  checkpoint?: { x: number; y: number };
  end = "";
  hidden = new Set<string>();
  private startPos = new Map<string, number>();
  private regions = new Map<number, Item[]>();
  private nearby: Item[] = [];
  private activeRegion = -1;
  private far: Item[] = [];
  private lastHit = new Set<string>();
  private carried = new Map<string, Props>();
  private scoreAtEntry = 0;
  private next = "";
  private flying = false;
  private levelNumber = 0;
  constructor(
    source: Game,
    first: string,
    public body: Physics,
    public sound: Soundtrack,
  ) {
    this.game = structuredClone(source);
    this.load(first);
  }
  get status(): Status {
    return {
      name: this.level.name,
      hearts: this.player ? num(this.player.props.hearts, 3) : 0,
      score: num(this.game.props.score, 0),
      mode: !this.player ? "screen" : this.flying ? "explore" : "jump",
      end: this.end,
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
    this.scoreAtEntry = num(this.game.props.score, 0);
    this.startPos.clear();
    this.hidden.clear();
    this.regions.clear();
    this.lastHit.clear();
    this.far = [];
    this.cam = 0;
    this.top = 0;
    this.time = 0;
    this.immunity = 0;
    this.face = 1;
    this.vy = 0;
    this.next = "";
    this.end = "";
    this.activeRegion = -1;
    this.player = undefined;
    this.checkpoint = undefined;
    this.jump = false;
    this.input.clear();
    for (const actor of this.level.items) {
      const def = this.game.objects[actor.object];
      if (!def) continue;
      actor.props = { ...def.props, ...actor.props, ...this.carried.get(actor.object) };
      this.index(actor);
      if (!this.player && ["Player", "Explorer"].includes(def.behavior)) {
        this.player = actor;
        this.flying = def.behavior === "Explorer";
        this.body.spawn(actor.x, actor.y, this.level.width);
        this.body.world_height(this.level.height);
        for (const [key, tile] of Object.entries(this.level.ground)) {
          const { col, row } = decodeCell(Number(key));
          this.body.tile_at(col, row, tile === "Rock" || this.flying);
        }
      }
    }
    this.life++;
    this.focus();
  }
  private index(actor: Item) {
    this.startPos.set(actor.id, actor.x);
    if (actor.screen || num(actor.props.range, 0) > 256) {
      this.far.push(actor);
      return;
    }
    const bucket = Math.floor(actor.x / 384) + Math.floor(actor.y / 216) * 100000;
    if (!this.regions.has(bucket)) this.regions.set(bucket, []);
    this.regions.get(bucket)?.push(actor);
  }
  private focus() {
    this.cam = Math.max(
      0,
      Math.min(this.level.width - 384, Math.round((this.player?.x ?? 0) - 144)),
    );
    const feet = Math.round(this.player?.y ?? 0);
    const desired = this.flying ? feet - 116 : Math.max(feet - 156, Math.min(feet - 82, this.top));
    this.top = Math.max(0, Math.min(this.level.height - 216, desired));
    const region = Math.floor(this.cam / 384) + Math.floor(this.top / 216) * 100000;
    if (region === this.activeRegion) return;
    this.activeRegion = region;
    this.nearby = [];
    for (let dy = -1; dy <= 2; dy++)
      for (let dx = -1; dx <= 2; dx++)
        for (const i of this.regions.get(region + dy * 100000 + dx) ?? []) this.nearby.push(i);
    this.nearby.push(...this.far);
  }
  go(name: string) {
    this.next = name;
    this.transition();
  }
  add(item: Item) {
    this.level.items.push(item);
    this.index(item);
    this.activeRegion = -1;
    this.focus();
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
  restart() {
    this.game.props.score = this.scoreAtEntry;
    if (this.player) this.carried.delete(this.player.object);
    this.load(this.level.id);
  }
  tap(x: number, screenY: number) {
    for (const item of [...this.nearby].reverse()) {
      const y = screenY + (item.screen ? 0 : this.top);
      const def = this.game.objects[item.object];
      if (!def || this.hidden.has(item.id)) continue;
      const { w, h } = dimensions(def);
      if (
        Math.abs(item.x - x - (item.screen ? 0 : this.cam)) <= w / 2 + 3 &&
        y <= item.y + 3 &&
        y >= item.y - h - 3
      ) {
        this.scripts?.event(item, "tap");
        if (def.behavior === "Button") this.reach(item);
        this.transition();
        return;
      }
    }
  }
  private damage(reset = false) {
    const p = this.player;
    if (!p || (!reset && this.immunity > 0)) return;
    this.scripts?.event(p, "hurt");
    this.sound.play("hurt");
    p.props.hearts = num(p.props.hearts, 3) - 1;
    if (p.props.hearts <= 0) {
      this.end = "Try again!";
      return;
    }
    this.immunity = 75;
    if (reset) {
      const point =
        this.checkpoint ?? this.game.levels[this.levelNumber]?.items.find((i) => i.id === p.id);
      p.x = point?.x ?? 24;
      p.y = point?.y ?? 24;
    }
    this.body.move_to(p.x, p.y, -170);
  }
  tick() {
    if (this.end || (this.scripts && !this.scripts.before())) return;
    // Taps can arrive while on_start is still running. Finish its message
    // batch before changing the level generation or the replies would be stale.
    if (this.next && this.scripts) {
      if (this.scripts.settled) this.transition();
      else this.scripts.flush(false, true);
      return;
    }
    this.frame++;
    this.time++;
    if (this.time % 24 === 0 && this.level.music) this.sound.play("music", this.time);
    if (this.immunity > 0) this.immunity--;
    const p = this.player;
    const direction = (a: Controls, b: Controls) =>
      Number(this.input.has(a)) - Number(this.input.has(b));
    if (p) {
      const ptr = this.body.advance(
        direction("right", "left"),
        direction("down", "up"),
        this.jump,
        num(p.props.speed, 120),
        num(p.props.jump_strength ?? p.props.jump, 330),
        this.flying,
      );
      const state = new Float64Array(this.body.memory.buffer, ptr, 5);
      p.x = state[0] ?? 0;
      p.y = state[1] ?? 0;
      this.face = state[2] ?? 1;
      this.vy = state[3] ?? 0;
      if (state[4]) {
        this.sound.play("jump");
        this.scripts?.event(p, "jump");
      }
      if (p.y > this.level.height + 26) this.damage(true);
    }
    this.jump = false;
    this.focus();
    const hits = new Set<string>();
    for (const item of this.nearby) {
      const def = this.game.objects[item.object];
      if (!def || item === p || this.hidden.has(item.id)) continue;
      if (def.behavior === "Patrol")
        item.x = this.body.patrol_x(
          this.startPos.get(item.id) ?? item.x,
          num(item.props.speed, 28),
          num(item.props.range, 30),
          this.time,
        );
      if (!p || item.screen || Math.abs(p.x - item.x) > 80) continue;
      const { w, h } = dimensions(def);
      if (Math.abs(p.x - item.x) > w / 2 + 7 || p.y < item.y - h || p.y > item.y + 18) continue;
      hits.add(item.id);
      if (this.lastHit.has(item.id)) continue;
      this.scripts?.event(p, "collision", item);
      const action = def.contact ?? "Auto";
      if (action === "Auto" || action === "Script") this.scripts?.event(item, "collision", p);
      if (action === "Ignore" || action === "Script") continue;
      if (action === "Hurt") {
        this.damage();
        continue;
      }
      if (action === "Reward") {
        this.game.props.score = num(this.game.props.score, 0) + (def.reward ?? 5);
        this.sound.play("collect");
        continue;
      }
      const parts = action === "Bounce" ? (["Bounce"] as const) : effectsOf(def);
      if (parts.some((part) => part === "Stomp") && this.vy > 0 && p.y <= item.y - h + 10) {
        this.hidden.add(item.id);
        this.body.move_to(p.x, p.y, -240);
        this.sound.play("jump");
        continue;
      }
      for (const part of parts)
        switch (part) {
          case "Collect":
            this.hidden.add(item.id);
            this.game.props.score = num(this.game.props.score, 0) + num(item.props.points, 0);
            p.props.hearts = num(p.props.hearts, 3) + num(item.props.healing, 0);
            this.scripts?.event(p, "collect", item);
            this.scripts?.event(this.level, "collect", item);
            this.scripts?.event(this.game, "collect", item);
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
    if (this.scripts) this.objectContacts(hits);
    this.lastHit = hits;
    this.scripts?.flush(false, Boolean(this.next));
    if (!this.end) this.transition();
  }
  // Only scripted non-player objects need additional actor-pair tests.
  private objectContacts(hits: Set<string>) {
    for (const item of this.nearby) {
      if (item === this.player || item.screen || this.hidden.has(item.id)) continue;
      const def = this.game.objects[item.object];
      if (
        !def?.code.includes("on_collision") ||
        !["Auto", "Script"].includes(def.contact ?? "Auto")
      )
        continue;
      const a = dimensions(def);
      for (const other of this.nearby) {
        if (
          item === other ||
          other === this.player ||
          other.screen ||
          this.hidden.has(other.id) ||
          Math.abs(item.x - other.x) > 128
        )
          continue;
        const target = this.game.objects[other.object];
        if (!target || ["Button", "Label"].includes(target.behavior)) continue;
        const b = dimensions(target);
        if (
          Math.abs(item.x - other.x) * 2 >= a.w + b.w ||
          item.y <= other.y - b.h ||
          other.y <= item.y - a.h
        )
          continue;
        const key = item.id + ":" + other.id;
        hits.add(key);
        if (!this.lastHit.has(key)) this.scripts?.event(item, "collision", other);
      }
    }
  }
  draw(g: CanvasRenderingContext2D) {
    g.imageSmoothingEnabled = false;
    scenery(g, this.level.theme, this.cam, this.level.backdrop, this.game.objects);
    terrain(g, this.level, this.cam, this.top);
    for (const screen of [false, true]) {
      for (const item of this.nearby) {
        const def = this.game.objects[item.object];
        if (!def || item === this.player || item.screen !== screen || this.hidden.has(item.id))
          continue;
        paintItem(g, item, def, this.cam, false, this.time, false, this.top);
      }
      if (!screen && this.player && this.immunity % 8 < 5) {
        const def = this.game.objects[this.player.object];
        const run = this.input.has("left") || this.input.has("right");
        const hop = run ? Math.floor(this.time / 6) % 2 : 0;
        if (def)
          paintItem(
            g,
            { ...this.player, y: this.player.y - hop },
            def,
            this.cam,
            false,
            this.time,
            this.face < 0,
            this.top,
          );
      }
    }
  }
}
