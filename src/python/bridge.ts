import { frameCount } from "../editor/art";
import {
  behaviorDefaults,
  effectsOf,
  hasGravity,
  motionDefaults,
  roleOf,
} from "../editor/behaviors";
import { geometry } from "../editor/hitbox";
import {
  createItem,
  type Effect,
  effects,
  type Game,
  type Item,
  type Level,
  type Props,
} from "../editor/model";
import { type CodeLocation, num, type Session } from "../runtime/session";
import { inspect, registered } from "./inspect";
import { type assets, Sandbox } from "./sandbox";

type Receiver = Game | Level | Item;
type Event = [string, string, string, number, ...(string | number)[]];
export class Bridge {
  private sandbox: Sandbox;
  private receiving = false;
  private busy = false;
  onReply?: () => void;
  get waiting() {
    return this.busy || !this.live;
  }
  private generation = 0;
  private scheduled = false;
  private frameEvents: Event[] = [];
  private map = new Map<string, Receiver>();
  private forgotten = new Set<string>();
  private updates = new Set<Item>();
  private listeners = new Set<string>();
  private first = true;
  private sources = new Map<string, string>();
  private source(code: string) {
    if (!code || (this.run.game.scriptVersion ?? 1) < 5) return code;
    if (!this.sources.has(code)) this.sources.set(code, registered(code));
    return this.sources.get(code);
  }
  private sense = false;
  private terrainChanged = false;
  private terrain = false;
  private lookup = false;
  private fields: Record<string, Record<string, string>> = Object.create(null);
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
  event(target: Receiver, name: string, other?: Item, ...values: (string | number)[]) {
    if (this.listeners.has(target.id))
      this.frameEvents.push([target.id, name, other?.id ?? "", this.run.eventCause(), ...values]);
  }
  signal(name: string, ...values: (string | number)[]) {
    for (const id of this.listeners) {
      const obj = this.map.get(id);
      if (!obj || this.run.hidden.has(id)) continue;
      const type = "object" in obj ? this.run.definition(obj) : undefined;
      // Both movement presets keep their player role after conversion.
      // Other object types, the level and the game still get their own key events.
      if (
        name.startsWith("key_") &&
        obj !== this.run.player &&
        (type?.behavior === "Player" || type?.behavior === "Explorer") &&
        (type.pythonRules || type.scriptedRole)
      )
        continue;
      const code = "object" in obj ? (type?.code ?? "") + (obj.script ?? "") : obj.code;
      if (!code?.includes("on_" + name)) continue;
      // Old starter scripts can still use Z/X alongside new A/B handlers.
      const button = values[0];
      if (
        (name === "key_press" || name === "key_release") &&
        (button === "a" || button === "b") &&
        /["'](action|extra)["']/.test(code) &&
        !/["'][ab]["']/.test(code)
      )
        this.frameEvents.push([
          id,
          name,
          "",
          this.run.eventCause(),
          button === "a" ? "action" : "extra",
        ]);
      else this.frameEvents.push([id, name, "", this.run.eventCause(), ...values]);
    }
  }
  private describe(target: Receiver) {
    if ("object" in target) {
      const def = this.run.definition(target);
      return [
        target.id,
        def?.name,
        {
          ...motionDefaults,
          rotation: 0,
          ...this.run.motionProperties(target),
          ...(def ? geometry(def, target) : {}),
          ...target.props,
          x: target.x,
          y: target.y,
        },
        this.source(def?.code ?? ""),
        def ? roleOf(def) : "Still",
        def ? [roleOf(def), ...effectsOf(def)] : [],
        this.run.touchingNames(target),
        target.object,
        this.run.name(target),
        this.sense ? this.run.sensors(target) : undefined,
        def ? frameCount(def) : 1,
        this.source(target.script ?? ""),
      ];
    }
    return [
      target.id,
      target.name,
      "levels" in target
        ? target.props
        : {
            width: target.width,
            height: target.height,

            time: this.run.time / 60,
            top_down: this.run.flying,
            respawn_x: this.run.spawnPoint.x,
            respawn_y: this.run.spawnPoint.y,
            ...target.props,
          },
      this.source(target.code),
      "levels" in target ? "Game" : "Level",
    ];
  }
  private register(obj: Receiver, start: boolean) {
    this.map.set(obj.id, obj);
    const code =
      "object" in obj
        ? (this.run.game.objects[obj.object]?.code ?? "") + (obj.script ?? "")
        : obj.code;
    if (code) {
      this.listeners.add(obj.id);
      if ("object" in obj && code.includes("on_update")) this.updates.add(obj);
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
    this.updates.clear();
    this.forgotten.clear();
    const sources = [
      this.run.game,
      this.run.level,
      ...Object.values(this.run.game.objects),
      ...this.run.level.items.flatMap((i) => (i.script ? [{ code: i.script }] : [])),
    ];
    this.sense = sources.some((o) => /can_move_forward|is_on_ground/.test(o.code));
    this.terrain = sources.some((o) =>
      /can_move_by|move_by|move_towards|is_at_wall|is_at_edge/.test(o.code),
    );
    // Literal lookups only need matching records. Dynamic names and get_objects()
    // need every instance once. Moving objects refresh without resending scenery.
    const names = new Set<string>(),
      types = new Set<string>();
    let all = false;
    for (const { code } of sources) {
      for (const match of code.matchAll(
        /\bget_object(s?)\b(?:\s*\(\s*(['"])([^'"\\\n]*)\2\s*\))?/g,
      )) {
        if (match[3] === undefined) all = true;
        else (match[1] ? types : names).add(match[3]);
      }
    }
    // Pass field kinds once per level. Reference IDs include unscripted scenery.
    const references = new Set<string>();
    this.fields = Object.create(null);
    const { game, level } = this.run;
    for (const owner of [game, level, ...Object.values(game.objects)]) {
      for (const [name, { kind }] of Object.entries(owner.propertySettings ?? {})) {
        if (kind === "list" || kind === "dictionary" || kind === "reference") {
          this.fields[owner.id] ??= Object.create(null);
          this.fields[owner.id]![name] = kind;
          if (kind === "reference") references.add(String(owner.props[name]));
        }
      }
    }
    for (const i of level.items) {
      const fields = this.fields[i.object];
      if (fields)
        for (const key in fields)
          if (fields[key] === "reference") references.add(String(i.props[key]));
    }
    this.lookup = all || names.size + types.size + references.size > 0;
    this.register(this.run.game, this.first);
    this.first = false;
    this.register(this.run.level, true);
    for (const i of this.run.level.items) {
      const def = this.run.game.objects[i.object];
      if (i === this.run.player || def?.code || i.script) this.register(i, true);
      if (
        def &&
        (all ||
          references.has(i.id) ||
          types.has(def.name) ||
          (names.size && names.has(this.run.name(i))))
      ) {
        this.map.set(i.id, i);
        if (def.behavior !== "Still" || hasGravity(def) || i.props.vx || i.props.vy)
          this.updates.add(i);
      }
    }
    this.flush(true);
    return false;
  }
  private templates() {
    const { game, level } = this.run;
    const types = Object.values(game.objects);
    if (
      !level.items.some((i) => i.script?.includes("create")) &&
      ![game, level, ...types].some((o) => o.code.includes("create"))
    )
      return;
    const numbers = new Map<string, number>();
    for (const item of level.items)
      numbers.set(item.object, Math.max(item.number ?? 0, numbers.get(item.object) ?? 0));
    const table: Record<string, unknown[]> = Object.create(null);
    for (const d of types) {
      if (!Object.hasOwn(table, d.name)) {
        const hitbox = geometry(d);
        table[d.name] = [
          d.id,
          {
            ...motionDefaults,
            vx: 0,
            vy: 0,
            solid: !!d.solid,
            ...hitbox,
            gravity: hasGravity(d),
            avoid_gaps: true,
            ...d.props,
          },
          roleOf(d),
          [roleOf(d), ...effectsOf(d)],
          numbers.get(d.id) ?? 0,
          frameCount(d),
        ];
      }
    }
    return table;
  }
  flush(init = false, draining = false) {
    if (this.busy || (!init && !this.frameEvents.length && !this.scheduled && !this.receiving))
      return;
    const { game, level, player } = this.run;
    const targets = new Set<Receiver>(init ? this.map.values() : [game, level]);
    if (player) targets.add(player);
    for (const item of this.updates) {
      if (this.run.hidden.has(item.id)) this.updates.delete(item);
      else targets.add(item);
    }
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
    if (init && !player && !level.noPlayer) {
      // Run the first movement script before game and level Start handlers.
      const first = level.items.find((i) => !i.screen && game.objects[i.object]?.assignsPlayer);
      const index =
        first && events.findIndex(([id, event]) => id === first.id && event === "start");
      if (index && index > 0) events.unshift(...events.splice(index, 1));
    }
    this.busy = true;
    const gen = this.generation;
    const mapChanged = this.terrainChanged;
    this.terrainChanged = false;
    this.sandbox.send(
      {
        init,
        replay: init && !!this.run.replay,
        index: this.lookup,
        fields: init ? this.fields : undefined,
        templates: init ? this.templates() : undefined,
        obstacles: this.terrain && player ? this.run.obstacles() : undefined,
        terrain: (init || mapChanged) && this.terrain ? this.run.terrainData() : undefined,
        behaviorDefaults: init && (game.scriptVersion ?? 1) < 3 ? behaviorDefaults : undefined,
        tick: !init && !draining,
        game: game.id,
        scriptVersion: game.scriptVersion,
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
          for (const entry of trace.slice(-200))
            if (Array.isArray(entry))
              this.run.inChain(
                () => this.describeEvent(entry),
                typeof entry[6] === "number" ? entry[6] : undefined,
                this.location(entry[0], entry[5] ? "message" : entry[1], entry[7], entry[8]),
              );
          this.scheduled = Boolean(count);
          this.receiving = Boolean(updates);
          for (const command of commands) {
            if (!Array.isArray(command)) throw Error("Invalid action");
            const [cause, commandParts, slot] = command;
            if (typeof cause !== "number" || !Array.isArray(commandParts))
              throw Error("Invalid action");
            this.run.inChain(
              () => this.apply(commandParts),
              cause,
              Array.isArray(slot) ? this.location(slot[0], slot[1], slot[2], slot[3]) : undefined,
            );
            if (gen !== this.run.life) break;
          }
        } catch (e) {
          this.fail(e instanceof Error ? e.message : "Check your Python.");
        } finally {
          if (this.terrainChanged) this.run.syncTiles();
          this.busy = false;
        }
        this.onReply?.();
      },
    );
  }
  private locations = new Map<string, Map<string, CodeLocation[]>>();
  private location(key: unknown, event: unknown, local: unknown, slot: unknown) {
    if (
      !this.run.replay ||
      typeof key !== "string" ||
      typeof event !== "string" ||
      typeof slot !== "number"
    )
      return;
    const receiver = this.map.get(key);
    if (!receiver) return;
    const id = "object" in receiver && !local ? receiver.object : key;
    let handlers = this.locations.get(id);
    if (!handlers) {
      handlers = new Map();
      this.locations.set(id, handlers);
      const code =
        "object" in receiver
          ? local
            ? receiver.script
            : this.run.game.objects[id]?.code
          : receiver.code;
      const ranges = this.run.ruleRanges.get(id);
      const offset = (ranges?.at(-1)?.last ?? -1) + 1;
      for (const h of inspect(code ?? "").handlers) {
        const block = ranges?.find((r) => h.line >= r.first && h.line <= r.last);
        const name =
          h.decorator?.startsWith("@timer(") || (h.name === "timer" && h.params === "(self)")
            ? "@sheet_timer"
            : h.name;
        const list = handlers.get(name) ?? [];
        list.push({ id, line: block ? 0 : h.line - offset, rule: block?.part });
        handlers.set(name, list);
      }
    }
    return handlers.get(event)?.[slot];
  }
  private describeEvent([id, sourceEvent, otherId, values, senderId, message, , local]: unknown[]) {
    const event = sourceEvent === "@sheet_timer" ? "timer" : sourceEvent;
    const receiver = typeof id === "string" && this.map.get(id);
    if (!receiver || typeof event !== "string" || typeof values !== "string") return;
    const name =
      !local && "object" in receiver
        ? (this.run.game.objects[receiver.object]?.name ?? this.run.name(receiver))
        : this.run.name(receiver);
    const other = typeof otherId === "string" ? this.map.get(otherId) : undefined;
    const sender = typeof senderId === "string" && this.map.get(senderId);
    const input = other ? this.run.name(other) : values;
    const detail =
      ("object" in receiver ? (local ? "Instance · " : "Type · ") : "") +
      (message
        ? 'on_message("' + event + '", ' + (input || "None") + ")"
        : "on_" + event + "(" + input + ")");
    if (sender) {
      this.run.log(
        this.run.name(sender) +
          " sent “" +
          event +
          "” to " +
          this.run.name(receiver) +
          (input ? " with " + input : ""),
        receiver,
        detail,
        message ? "on_message()" : "on_" + event + "()",
        sender,
      );
      return;
    }
    if (message) {
      this.run.log(
        name + " received timer message “" + event + "”",
        receiver,
        detail,
        "on_message()",
      );
      return;
    }
    const key =
      input === "action" ? "Z" : input === "extra" ? "X" : input === "jump" ? "Space" : input;
    const text = new Map([
      ["land", "landed"],
      ["touch_wall", "touched the wall on the " + input],
      ["key_down", "pressed " + key],
      ["key_up", "released " + key],
      ["key_pressed", "held " + key],
      ["key_press", "responded to pressing " + key],
      ["key_release", "responded to releasing " + key],
      ["touch", "ran its touch code with " + input],
      ["timer", "ran its timer"],
      ["collision", "ran its collision code with " + input],
      ["collect", "picked up " + input],
      ["start", "ran its starting code"],
      ["tap", "ran its tap code"],
      ["screen_tap", "saw a tap at " + input],
      ["second", "ran its one-second timer"],
      ["edge", "ran its code for the " + input + " edge"],
      ["jump", "jumped"],
      ["hurt", "got hurt"],
    ]).get(event);
    this.run.log(
      name + " " + (text ?? "ran “" + event + "”"),
      receiver,
      detail,
      "on_" + event + "()",
      other,
    );
  }
  private apply([op, id, key, value, extra, created]: unknown[]) {
    const obj = typeof id === "string" ? this.map.get(id) : undefined;
    if (!obj) return;
    if (op === "player" && obj === this.run.level && typeof key === "string") {
      const actor = this.map.get(key);
      if (key && (!actor || !("object" in actor)))
        throw Error("Choose an object in this level as the player.");
      const flying = this.run.flying;
      this.run.setPlayer(actor && "object" in actor ? actor : undefined);
      if (flying !== this.run.flying) this.terrainChanged = true;
      return;
    }
    if (op === "draw_tile" && obj === this.run.level && typeof key === "string") {
      if (this.run.drawTile(key, Number(value), Number(extra), created === true))
        this.terrainChanged = true;
    }
    if (
      this.run.replay &&
      (op === "after" ||
        op === "every" ||
        op === "cancel_timer" ||
        op === "start_timer" ||
        op === "stop_timer" ||
        op === "set_velocity" ||
        op === "jump" ||
        op === "pause_animation" ||
        op === "play_animation" ||
        op === "go_to_frame" ||
        op === "flash" ||
        op === "fly" ||
        op === "load" ||
        op === "restart" ||
        op === "draw_tile" ||
        op === "create" ||
        op === "spawn")
    ) {
      const method = op === "load" ? "load_level" : op;
      const inputs = [key, value, extra]
        .filter((v) => v !== undefined)
        .map((v) => JSON.stringify(v))
        .join(", ");
      this.run.log(
        this.run.name(obj) + " called " + method + "(" + inputs + ")",
        obj,
        undefined,
        method + "()",
      );
    }
    if ((op === "after" || op === "every") && typeof value === "string")
      this.run.after(obj, Number(key), value, op === "every");
    if (op === "start_timer" && typeof key === "string")
      this.run.after(obj, Number(value), "@named:" + key, false);
    if (op === "stop_timer" && typeof key === "string") this.run.cancelTimer(obj, "@named:" + key);
    if (op === "sheet_timer" && typeof value === "number" && Number.isInteger(value))
      this.run.after(obj, Number(key), value, true);
    if (op === "cancel_timer" && typeof key === "string") this.run.cancelTimer(obj, key);
    if (op === "finish") {
      this.run.end = true;
      this.run.log(this.run.name(obj) + " ended the game", obj, "finish()", "finish()");
    }
    if (op === "show_message" && typeof key === "string") {
      this.run.showMessage(key);
      this.run.log(
        this.run.name(obj) + " showed “" + key + "”",
        obj,
        "show_message",
        "show_message()",
      );
    }
    if (op === "log")
      this.run.log(this.run.name(obj) + " logged “" + String(key) + "”", obj, undefined, "log()");
    if ("object" in obj) {
      if (op === "move" && Array.isArray(extra))
        this.run.displace(obj, Number(key), Number(value), !!extra[0], !!extra[1]);
      if (op === "set_velocity") {
        if (
          this.run.definition(obj)?.behavior !== "Drift" ||
          typeof key !== "number" ||
          typeof value !== "number" ||
          !Number.isFinite(key) ||
          !Number.isFinite(value)
        )
          throw Error("Use two speeds with Drift, like self.set_velocity(60, 0).");
        obj.props.vx = key;
        obj.props.vy = value;
        this.run.replay?.set(obj.id, "vx", key);
        this.run.replay?.set(obj.id, "vy", value);
      }
      if (op === "slide_around_obstacles") this.run.slidingPlayers.add(obj);
      if (op === "pause_patrol" && typeof key === "boolean") this.run.pausePatrol(obj, key);
      if (op === "wall" && (key === "left" || key === "right")) this.run.wall(obj, key);
      if (op === "pause_animation" || op === "play_animation" || op === "go_to_frame")
        this.run.animate(obj, op, key);
      if (op === "flash" && typeof key === "number" && key >= 0 && key <= 60)
        this.run.flash(obj, key);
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
    if (op === "sound" && typeof key === "string") {
      this.run.sound.play(key);
      this.run.log(
        this.run.name(obj) + " played the “" + key + "” sound",
        obj,
        undefined,
        "play_sound()",
      );
    }
    if (op === "jump" && obj === this.run.player && "x" in obj)
      this.run.body.move_to(obj.x, obj.y, -Math.max(0, Math.min(800, Number(key) || 0)));
    if (op === "destroy" && "object" in obj) {
      this.run.hide(obj.id);
      this.run.log(this.run.name(obj) + " disappeared", obj, undefined, "destroy()");
    }
    if (op === "load" && typeof key === "string") this.run.go(key);
    if (op === "restart") {
      if (obj === this.run.game) {
        this.first = true;
        this.run.restartGame();
      } else this.run.restart();
    }
    if ((op === "create" || op === "spawn") && typeof key === "string") {
      const def = Object.values(this.run.game.objects).find((d) => d.name === key);
      if (!def || !Number.isFinite(value) || !Number.isFinite(extra))
        throw Error("Use an object name and two coordinates in level.create().");
      const item = createItem(
        def.id,
        Math.max(0, Math.min(this.run.level.width, Number(value))),
        Math.max(0, Math.min(this.run.level.height, Number(extra))),
      );
      if (op === "create") {
        // @ is outside the persistent ID alphabet. Never let a command
        // replace another instance in the map.
        if (
          obj !== this.run.level ||
          typeof created !== "string" ||
          !/^@created[0-9]+$/.test(created) ||
          this.map.has(created)
        )
          throw Error("Invalid instance reference");
        item.id = created;
        item.screen = def.behavior === "Button" || def.behavior === "Label";
      }
      item.props = { ...def.props };
      this.run.add(item);
      this.register(item, true);
      // A script can keep this reference even if the new object has no script.
      if (op === "create") this.updates.add(item);
    }
    if (
      op === "collection" &&
      typeof key === "string" &&
      typeof value === "string" &&
      value.length <= 4096 &&
      /^[a-zA-Z]\w*$/.test(key) &&
      !Object.hasOwn(Object.prototype, key)
    ) {
      if (obj === this.run.game && (extra === "list" || extra === "dictionary")) {
        obj.propertySettings ??= {};
        obj.propertySettings[key] = { kind: extra };
      }
      this.run.log(
        this.run.name(obj) + " set " + key + " = " + value,
        obj,
        "Was " + String(obj.props[key] ?? "empty"),
        key + " = " + value.slice(0, 20),
      );
      obj.props[key] = value;
      this.run.replay?.set(obj.id, key, value);
      return;
    }
    if (op === "set" && typeof key === "string") {
      if (typeof value !== "string" && typeof value !== "boolean" && typeof value !== "number")
        throw Error("Choose a simple property value.");
      if (typeof value === "string" && value.length > 500)
        throw Error("Keep text under 500 characters.");
      if (typeof value === "number" && !Number.isFinite(value)) throw Error("Check your number.");
      if ("object" in obj && (key === "opacity" || key === "scale")) {
        const min = key === "opacity" ? 0 : 0.1,
          max = key === "opacity" ? 100 : 8;
        if (typeof value !== "number" || value < min || value > max)
          throw Error("Choose " + key + " between " + min + " and " + max + ".");
      }
      if ("object" in obj && key === "solid" && typeof value !== "boolean")
        throw Error("Use True or False for solid.");
      if ("object" in obj && ["gravity", "vx", "vy"].includes(key)) {
        if (key === "gravity" ? typeof value !== "boolean" : typeof value !== "number")
          throw Error(
            key === "gravity" ? "Use True or False for gravity." : "Use a number for speed.",
          );
        if (!this.run.usesPlayerPhysics(obj) || key === "gravity") {
          obj.props[key] = value;
          this.run.trackMotion(obj);
          if (this.lookup) this.updates.add(obj);
          this.run.replay?.set(obj.id, key, value);
          return;
        }
      }
      if (
        "object" in obj &&
        this.run.definition(obj)?.behavior === "Drift" &&
        ["vx", "vy", "ax", "ay"].includes(key) &&
        typeof value !== "number"
      )
        throw Error("Use a number for " + key + ", like 60.");
      if (
        obj === this.run.player &&
        typeof value === "number" &&
        ["vx", "vy", "immunity"].includes(key)
      ) {
        if (key === "immunity") this.run.immunity = Math.max(0, Math.round(value * 60));
        else if (key === "vy" && !this.run.flying) this.run.setPlayerVelocity(value);
        else obj.props[key] = value;
        this.run.replay?.set(obj.id, key, value);
        return;
      }
      if (
        obj === this.run.level &&
        (key === "respawn_x" || key === "respawn_y") &&
        typeof value === "number"
      ) {
        obj.props[key] = value;
        this.run.replay?.set(obj.id, key, value);
        return;
      }
      if ((key === "x" || key === "y") && "object" in obj) {
        this.run.relocate(
          obj,
          key === "x" ? num(value, 0) : obj.x,
          key === "y" ? num(value, 0) : obj.y,
        );
      } else if (key === "rotation" && "object" in obj) {
        if (typeof value !== "number") throw Error("Rotation needs a number of degrees.");
        obj.props.rotation = value;
        this.run.replay?.set(obj.id, key, value);
        this.run.log(this.run.name(obj) + " rotated to " + value + "°", obj, undefined, "rotation");
      } else if (
        (extra === true &&
          /^[a-zA-Z]\w*$/.test(key) &&
          !["constructor", "prototype"].includes(key)) ||
        Object.hasOwn(obj.props, key) ||
        ("object" in obj && Object.hasOwn(motionDefaults, key))
      ) {
        if (obj.props[key] !== value)
          this.run.log(
            this.run.name(obj) + " set " + key + " = " + String(value),
            obj,
            "Was " + String(obj.props[key] ?? motionDefaults[key as keyof typeof motionDefaults]),
            key + " = " + String(value).slice(0, 20),
          );
        obj.props[key] = value as Props[string];
        if (key === "z" && "object" in obj) this.run.reorder();
        this.run.replay?.set(obj.id, key, value);
      }
    }
  }
}
