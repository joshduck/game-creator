import { behaviorDefaults, effectsOf, type Role, roleOf, togglePart } from "../editor/behaviors";
import {
  type Definition,
  type Effect,
  type Extra,
  extras,
  type Game,
  linkedProperty,
  type Props,
} from "../editor/model";

function drift(d: Definition) {
  const lines = [
    "self.speed_x += self.ax / 60",
    "self.speed_y += self.ay / 60",
    "if self.gravity:",
    "    self.speed_y += 900 / 60",
    "self.move_to(self.x + self.speed_x / 60, self.y + self.speed_y / 60)",
  ];
  const edge = /^def on_edge\(/m.test(d.code);
  for (const [axis, low, high, a, b] of [
    ["x", "self.width / 2", "level.width - self.width / 2", "left", "right"],
    ["y", "self.height", "level.height", "top", "bottom"],
  ] as const) {
    for (const left of [true, false]) {
      const limit = left ? low : high;
      lines.push("if self." + axis + (left ? " < " : " > ") + limit + ":");
      if (d.edgeRule === "Disappear") lines.push("    self.destroy()");
      else if (d.edgeRule === "Wrap") lines.push("    self." + axis + " = " + (left ? high : low));
      else {
        lines.push("    self." + axis + " = " + limit);
        lines.push(
          "    self.speed_" + axis + " = " + (d.edgeRule === "Stop" ? "0" : "-self.speed_" + axis),
        );
      }
      if (edge) lines.push('    on_edge(self, "' + (left ? a : b) + '")');
      if (d.edgeRule === "Disappear") lines.push("    return");
    }
  }
  return lines.join("\n");
}

export type Part = Role | Effect | Extra;
export function extra(part: Part): part is Extra {
  return extras.some((e) => e === part);
}
export function activeRules(d: Definition): Part[] {
  const role = roleOf(d);
  const effects = [...effectsOf(d)].sort((a, b) => Number(b === "Stomp") - Number(a === "Stomp"));
  return [
    ...(!d.scriptedRole && role !== "Still" ? [role] : []),
    ...effects,
    ...extras.filter((e) => d.helpers?.[e]),
  ];
}
export function defaults(part: Extra, game: Game): Props {
  switch (part) {
    case "Follow":
      return { offset_x: -30, offset_y: -20, pace: 100 };
    case "Jump":
      return { button: "a", height: 330 };
    case "Spin":
      return { degrees: 3 };
    case "Face":
      return { angle: 0 };
    case "Shoot":
      return {
        fire: "b",
        projectile:
          Object.values(game.objects).find((o) => o.name === "Mushroom")?.name ??
          Object.values(game.objects)[0]?.name ??
          "",
        launch: 220,
        delay: 0.35,
      };
    case "Broadcast":
      return { message: "hello" };
    case "Carry":
      return { lift: 30, drop: "b" };
  }
}
const touch = '@touch("@player")\ndef on_touch(self, other):\n    ';
const landing = "player.speed_y > 0 and player.y <= self.y - self.height + 10";
const horizontal = `def on_update(self):
    pace = {{speed}}
    self.speed_x = 0
    if controls.is_key_down("left"):
        self.speed_x -= pace
    if controls.is_key_down("right"):
        self.speed_x += pace`;

// Literal slots are the only editable parts of a preset. Preview, play and
// conversion all render this same source. Never interpolate raw text as Python.
export function recipe(d: Definition, part: Part, game: Game) {
  const players = Object.values(game.objects).filter((o) =>
    ["Player", "Explorer"].includes(o.behavior),
  );
  const local = players.find((p) => linkedProperty(p, "damage"));
  const damage = linkedProperty(game, "damage");
  const hp = damage
    ? "game." + damage
    : local && typeof game.props.shields !== "number"
      ? "player." + linkedProperty(local, "damage")
      : "game.shields";
  const score = "game." + (linkedProperty(game, "reward") ?? "stars");
  switch (part) {
    case "Player":
      return (
        horizontal +
        `

def on_key_down(self, key):
    if key in ("up", "a") and self.is_on_ground():
        self.speed_y = -{{jump_strength}}
        play_sound("jump")` +
        (/^def on_jump\(/m.test(d.code) ? "\n        on_jump(self)" : "")
      );
    case "Explorer":
      return (
        horizontal +
        `
    self.speed_y = 0
    if controls.is_key_down("up"):
        self.speed_y -= pace
    if controls.is_key_down("down"):
        self.speed_y += pace`
      );
    case "Patrol":
      return `def on_start(self):
    self.step = {{speed}} / 60

def on_update(self):
    limit = {{range}}
    next_x = self.x + self.step
    if (abs(next_x - self.start_x) > limit
            or self.is_at_wall(self.step)
            or self.is_at_edge(self.step)):
        self.step = -self.step
        self.flip()
    if not self.is_at_edge(self.step):
        self.move_by(self.step, 0)`;
    case "Walk towards player":
      return `def on_update(self):
    if player:
        step = {{speed}} / 60
        dx = max(-step, min(step, player.x - self.x))
        if level.top_down:
            dy = max(-step, min(step, player.y - self.y))
            self.move_by(dx, 0)
            self.move_by(0, dy)
        elif not self.is_at_edge(dx):
            self.move_by(dx, 0)`;
    case "Fly towards player":
      return `def on_update(self):
    if player:
        self.move_towards(player.x, player.y, {{speed}})`;
    case "Follow":
      return `def on_update(self):
    if player:
        x = player.x + {{offset_x}}
        y = player.y + {{offset_y}}
        self.move_towards(x, y, {{pace}})`;
    case "Jump":
      return `def on_key_down(self, key):
    if key == {{button}} and self.is_on_ground():
        self.speed_y = -{{height}}
        play_sound("jump")`;
    case "Face":
      return "def on_start(self):\n    self.rotate_to({{angle}})";
    case "Spin":
      return "def on_update(self):\n    self.rotate_by({{degrees}})";
    case "Broadcast":
      return "def on_tap(self):\n    broadcast_message({{message}})";
    case "Shoot":
      return `def on_start(self):
    self.ready = True

def on_key_down(self, key):
    if key == {{fire}} and self.ready:
        shot = level.create({{projectile}}, self.x, self.y)
        shot.speed_x = {{launch}}
        self.ready = False
        self.start_timer("reload", {{delay}})

def on_timer(self, timer):
    if timer == "reload":
        self.ready = True`;
    case "Carry":
      return `def on_start(self):
    self.carried = False

@touch("@player")
def on_touch(self, other):
    self.carried = True

def on_update(self):
    if self.carried and player:
        self.move_to(player.x, player.y - {{lift}})

def on_key_down(self, key):
    if key == {{drop}}:
        self.carried = False`;
    case "Stomp":
      return (
        touch +
        `if ${landing}:
        self.destroy()
        player.speed_y = -240
        play_sound("jump")`
      );
    case "Hazard":
      return (
        touch +
        (effectsOf(d).includes("Stomp") || d.code.includes("if " + landing + ":")
          ? "if " + landing + ":\n        return\n    "
          : "") +
        `if player.immunity <= 0:
        # Flash and ignore hits for 1.25 seconds
        player.immunity = 1.25
        player.speed_y = -170
        play_sound("hurt")
        ${hp} -= 1
        if ${hp} <= 0:
            show_message("Try again!")
            game.finish()`
      );
    case "Collect":
      return (
        touch +
        (d.props.healing !== undefined ? hp + " += {{healing}}" : score + " += {{points}}") +
        '\n    play_sound("collect")\n    self.destroy()'
      );
    case "Bounce":
      return touch + 'player.speed_y = -{{power}}\n    play_sound("jump")';
    case "Checkpoint":
      return (
        touch + 'level.respawn_x = self.x\n    level.respawn_y = self.y\n    play_sound("win")'
      );
    case "Exit":
      return touch + "game.load_level(self.target)";
    case "Button":
      return "def on_tap(self):\n    game.load_level(self.target)";
    case "Label":
      return "def on_start(self):\n    self.text = self.start_text";
    case "Drift":
      return "def on_update(self):\n    " + drift(d).replaceAll("\n", "\n    ");
    case "Still":
      return "";
  }
}
export function values(d: Definition, part: Part, game: Game): Props {
  return extra(part)
    ? { ...defaults(part, game), ...d.helpers?.[part] }
    : { ...behaviorDefaults[part], ...d.props };
}
export function source(d: Definition, part: Part, game: Game) {
  const data = values(d, part, game);
  return recipe(d, part, game).replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
    const v = data[key];
    return typeof v === "boolean" ? (v ? "True" : "False") : JSON.stringify(v);
  });
}
export function setup(game: Game, d: Definition, part: Part) {
  if (part === "Collect" && d.props.healing === undefined && !linkedProperty(game, "reward"))
    game.props.stars ??= 0;
  if (
    (part === "Hazard" || (part === "Collect" && d.props.healing !== undefined)) &&
    recipe(d, part, game).includes("game.shields")
  )
    game.props.shields ??= 3;
}
export function remove(d: Definition, part: Part) {
  if (extra(part)) delete d.helpers?.[part];
  else togglePart(d, part, false);
}
export function convert(game: Game, d: Definition, part: Part, python = source(d, part, game)) {
  setup(game, d, part);
  if (part === roleOf(d)) {
    d.scriptedRole = true;
    d.props = { ...behaviorDefaults[part], ...d.props };
    if (part === "Label") d.props.start_text ??= d.props.text ?? "Hello!";
  } else remove(d, part);
  d.code = [d.code, python].filter(Boolean).join("\n\n");
  delete d.contact;
  delete d.reward;
}
// Only the play copy is expanded. Keep old games on their original native
// path until the author edits a rule. Drift keeps its native edge callbacks.
export function prepareRules(game: Game) {
  const playerOnly = new Set<string>();
  for (const d of Object.values(game.objects)) {
    if (!d.pythonRules && !d.helpers) continue;
    const code = d.code;
    // Presets only generate player contacts. Avoid checking every pair of
    // non-player instances for these automatically generated touch handlers.
    if (!code.includes("on_collision") && !code.includes("on_touch")) playerOnly.add(d.id);
    // A plain Patrol can take the exact same bounded steps with the Rust
    // tile probe. User code, other update blocks and custom strides always
    // run in Python to preserve handler order and shared state.
    const speed = d.props.speed ?? 28;
    const patrol =
      d.behavior === "Patrol" &&
      !d.scriptedRole &&
      d.pythonRules &&
      !code.trim() &&
      !Object.keys(d.helpers ?? {}).length &&
      typeof speed === "number" &&
      Math.abs(speed) <= 600;
    if (patrol) d.props.step = speed / 60;
    const cards = activeRules(d)
      .filter(
        (part) =>
          extra(part) || (d.pythonRules && part !== "Drift" && !(patrol && part === "Patrol")),
      )
      .map((part) => ({ part, python: source(d, part, game) }));
    d.code = "";
    for (const { part, python } of cards) convert(game, d, part, python);
    d.code = [d.code, code].filter(Boolean).join("\n\n");
  }
  return playerOnly;
}
