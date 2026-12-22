import { effectsOf, roleOf } from "../editor/behaviors";
import {
  createItem,
  type Effect,
  effects,
  type Game,
  type Item,
  type Level,
  type Props,
} from "../editor/model";
import { num, type Session } from "../runtime/session";
import { type assets, Sandbox } from "./sandbox";

type Receiver = Game | Level | Item;
type Event = [string, string, string, ...(string | number)[]];
export class Bridge {
  private sandbox: Sandbox;
  private receiving = false;
  private busy = false;
  private generation = 0;
  private scheduled = false;
  private frameEvents: Event[] = [];
  private map = new Map<string, Receiver>();
  private forgotten = new Set<string>();
  private listeners = new Set<string>();
  private first = true;
  private live = false;
  constructor(
    private run: Session,
    private fail: (msg: string) => void,
    embedded?: Awaited<ReturnType<typeof assets>>,
  ) {
    this.sandbox = new Sandbox(fail);
    this.sandbox
      .launch(() => {
        this.live = true;
      }, embedded)
      .catch(() => fail("Could not load Python. Check your connection."));
  }
  stop() {
    this.sandbox.stop();
  }
  event(target: Receiver, name: string, other?: Item) {
    if (this.listeners.has(target.id)) this.frameEvents.push([target.id, name, other?.id ?? ""]);
  }
  signal(name: string, ...values: (string | number)[]) {
    for (const id of this.listeners) {
      const obj = this.map.get(id);
      if (!obj || this.run.hidden.has(id)) continue;
      const code = "object" in obj ? this.run.definition(obj)?.code : obj.code;
      if (code?.includes("on_" + name)) this.frameEvents.push([id, name, "", ...values]);
    }
  }
  private describe(target: Receiver) {
    if ("object" in target) {
      const def = this.run.definition(target);
      return [
        target.id,
        def?.name,
        { ...target.props, x: target.x, y: target.y },
        def?.code ?? "",
        def ? roleOf(def) : "Still",
        def ? [roleOf(def), ...effectsOf(def)] : [],
        this.run.touchingNames(target),
      ];
    }
    return [
      target.id,
      target.name,
      target.props,
      target.code,
      "levels" in target ? "Game" : "Level",
    ];
  }
  private register(obj: Receiver, start: boolean) {
    this.map.set(obj.id, obj);
    const code = "object" in obj ? this.run.game.objects[obj.object]?.code : obj.code;
    if (code) {
      this.listeners.add(obj.id);
      if (start) this.event(obj, "start");
    }
  }
  get settled() {
    return (
      this.live &&
      this.generation === this.run.life &&
      !this.busy &&
      !this.scheduled &&
      !this.frameEvents.length
    );
  }
  before() {
    if (!this.live || this.busy) return false;
    if (this.generation === this.run.life) return true;
    this.generation = this.run.life;
    this.frameEvents = [];
    this.map.clear();
    this.listeners.clear();
    this.forgotten.clear();
    this.register(this.run.game, this.first);
    this.first = false;
    this.register(this.run.level, true);
    for (const i of this.run.level.items) {
      const def = this.run.game.objects[i.object];
      if (i === this.run.player || def?.code) this.register(i, true);
    }
    this.flush(true);
    return false;
  }
  flush(init = false, draining = false) {
    if (this.busy || (!init && !this.frameEvents.length && !this.scheduled && !this.receiving))
      return;
    const { game, level, player } = this.run;
    const targets = new Set<Receiver>(init ? this.map.values() : [game, level]);
    if (player) targets.add(player);
    for (const [id, , other] of this.frameEvents) {
      const target = this.map.get(id);
      if (target) targets.add(target);
      if (other) {
        const item = this.map.get(other) ?? level.items.find((i) => i.id === other);
        if (item) {
          this.map.set(item.id, item);
          targets.add(item);
        }
      }
    }
    const gone = [];
    for (const key of this.run.hidden)
      if (
        this.map.has(key) &&
        !this.forgotten.has(key) &&
        !this.frameEvents.some(([a, , b]) => a === key || b === key)
      ) {
        gone.push(key);
        this.forgotten.add(key);
      }
    const events = this.frameEvents.splice(0);
    this.busy = true;
    const gen = this.generation;
    this.sandbox.send(
      {
        init,
        tick: !init && !draining,
        game: game.id,
        level: level.id,
        player: player?.id ?? "",
        events,
        gone,
        held: Array.from(this.run.input),
        records: Array.from(targets, (x) => this.describe(x)),
      },
      (text) => {
        try {
          if (gen !== this.run.life) return;
          const payload: unknown = JSON.parse(text);
          if (typeof payload === "string") throw Error(payload);
          if (!Array.isArray(payload) || payload.length !== 4) throw Error("Unexpected response");
          const [commands, trace, count, updates] = payload;
          if (!Array.isArray(commands) || commands.length > 1024 || !Array.isArray(trace))
            throw Error("Too many actions");
          for (const s of trace.slice(-10)) this.run.log(String(s));
          this.scheduled = Boolean(count);
          this.receiving = Boolean(updates);
          for (const command of commands) {
            if (!Array.isArray(command)) throw Error("Invalid action");
            this.apply(command);
            if (gen !== this.run.life) break;
          }
        } catch (e) {
          this.fail(e instanceof Error ? e.message : "Check your Python.");
        } finally {
          this.busy = false;
        }
      },
    );
  }
  private apply([op, id, key, value, extra]: unknown[]) {
    const obj = typeof id === "string" ? this.map.get(id) : undefined;
    if (!obj) return;
    if (op === "after" && typeof value === "string") this.run.after(obj, Number(key), value);
    if (op === "finish" && typeof key === "string") this.run.end = key.slice(0, 120) || "Finished";
    if (op === "log") this.run.log(String(key));
    if ("object" in obj) {
      if (op === "fly") this.run.move(obj, Number(key), Number(value), Number(extra));
      if (
        op === "part" &&
        typeof key === "string" &&
        typeof value === "boolean" &&
        extra &&
        typeof extra === "object"
      )
        this.run.configure(obj, key, value, extra as Props);
      if (op === "react") {
        if (!Array.isArray(key) || !key.length || !key.every((v) => effects.includes(v)))
          throw Error("Choose a touch behavior like Bounce.");
        this.run.react(obj, key as Effect[]);
      }
    }
    if (op === "sound" && typeof key === "string") this.run.sound.play(key);
    if (op === "jump" && obj === this.run.player && "x" in obj)
      this.run.body.move_to(obj.x, obj.y, -Math.max(0, Math.min(800, Number(key) || 0)));
    if (op === "destroy" && "object" in obj) this.run.hidden.add(obj.id);
    if (op === "load" && typeof key === "string") this.run.go(key);
    if (op === "restart") this.run.restart();
    if (op === "spawn" && typeof key === "string") {
      const def = Object.values(this.run.game.objects).find((d) => d.name === key);
      if (!def || !Number.isFinite(value) || !Number.isFinite(extra))
        throw Error("Use an object name and two coordinates in spawn.");
      const item = createItem(
        def.id,
        Math.max(0, Math.min(this.run.level.width, Number(value))),
        Math.max(0, Math.min(this.run.level.height, Number(extra))),
      );
      item.props = { ...def.props };
      this.run.add(item);
      this.register(item, true);
    }
    if (op === "set" && typeof key === "string") {
      if (typeof value !== "string" && typeof value !== "boolean" && typeof value !== "number")
        throw Error("Choose a simple property value.");
      if (typeof value === "string" && value.length > 500)
        throw Error("Keep text under 500 characters.");
      if (typeof value === "number" && !Number.isFinite(value)) throw Error("Check your number.");
      if ((key === "x" || key === "y") && "object" in obj) {
        this.run.relocate(
          obj,
          key === "x" ? num(value, 0) : obj.x,
          key === "y" ? num(value, 0) : obj.y,
        );
      } else if (Object.hasOwn(obj.props, key)) {
        if (obj.props[key] !== value)
          this.run.log(
            ("object" in obj ? this.run.definition(obj)?.name : obj.name) +
              "." +
              key +
              " → " +
              String(value),
          );
        obj.props[key] = value as Props[string];
      }
    }
  }
}
