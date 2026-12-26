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

// The physics step moves in pixels per second. Python only decides what
// happens on arrival. The edge names also work on objects and on levels.
function drift(d: Definition) {
  const start = "def on_edge(self, side):\n    ";
  switch (d.edgeRule) {
    case "Disappear":
      return start + "self.destroy()";
    case "Wrap":
      return (
        start +
        `if side == "left":
        self.right = level.right
    if side == "right":
        self.left = level.left
    if side == "top":
        self.bottom = level.bottom
    if side == "bottom":
        self.top = level.top`
      );
    default: {
      const stop = d.edgeRule === "Stop";
      return (
        start +
        `if side == "left" or side == "right":
        self.speed_x = ${stop ? "0" : "-self.speed_x"}
    if side == "top" or side == "bottom":
        self.speed_y = ${stop ? "0" : "-self.speed_y"}`
      );
    }
  }
}
export function ruleName(part: Part, d?: Definition) {
  if (part === "Player") return "Player - Platform";
  if (part === "Explorer") return "Player - Free Movement";
  if (part === "Fly towards player") return "Move towards player";
  if (part === "Drift") return "Drift - " + (d?.edgeRule ?? "Bounce");
  return part;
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
const oldLanding = "player.speed_y > 0 and player.y <= self.y - self.height + 10";
const checkpointTouch =
  touch +
  `level.respawn_x = self.x
    level.respawn_y = self.y
    play_sound("win")`;
const checkpointReturn = `def on_update(self):
    if player and player.y > level.bottom:
        player.move_to(level.respawn_x, level.respawn_y)
        player.speed_y = 0`;
const landing = "if player.is_falling() and player.bottom <= self.top + 10:";
const horizontal = `def on_key_pressed(self, key):
    if self is not player:
        return
    speed = {{speed}}
    if key == "left":
        self.speed_x = -speed
    if key == "right":
        self.speed_x = speed`;
const release = `

def on_key_up(self, key):
    if self is not player:
        return
    if key == "left" or key == "right":
        self.speed_x = 0`;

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
        release +
        `

def on_key_down(self, key):
    if self is not player:
        return
    if key == "up" and self.is_on_ground():
        self.speed_y = -{{jump_strength}}
        play_sound("jump")` +
        (/^def on_jump\(/m.test(d.code) ? "\n        on_jump(self)" : "")
      );
    case "Explorer":
      return (
        horizontal +
        `
    if key == "up":
        self.speed_y = -speed
    if key == "down":
        self.speed_y = speed` +
        release +
        `
    if key == "up" or key == "down":
        self.speed_y = 0`
      );
    case "Patrol":
      return `def on_start(self):
    # Split one second of walking into 60 small steps.
    self.step = {{speed}} / 60
    distance = {{range}}
    self.left_x = self.x - distance
    self.right_x = self.x + distance

def on_update(self):
    next_x = self.x + self.step
    outside = next_x < self.left_x or next_x > self.right_x
    wall = self.is_at_wall(self.step)
    gap = self.is_at_edge(self.step)

    if outside or wall or gap:
        self.step = -self.step
        self.flip()

    if not self.is_at_edge(self.step):
        self.move_by(self.step, 0)`;
    case "Walk towards player":
      return `def on_update(self):
    # Split one second of walking into 60 small steps.
    step = {{speed}} / 60
    if player.x < self.x:
        left = min(step, self.x - player.x)
        if not self.is_at_edge(-left):
            self.move_by(-left, 0)
    elif player.x > self.x:
        right = min(step, player.x - self.x)
        if not self.is_at_edge(right):
            self.move_by(right, 0)`;
    case "Fly towards player":
      return `def on_update(self):
    self.move_towards(player.x, player.y, {{speed}})`;
    case "Follow":
      return `def on_update(self):
    if player:
        gap_x = {{offset_x}}
        gap_y = {{offset_y}}
        x = player.x + gap_x
        y = player.y + gap_y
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
    if self.ready and key == {{fire}}:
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
        above_player = player.y - {{lift}}
        self.move_to(player.x, above_player)

def on_key_down(self, key):
    if key == {{drop}}:
        self.carried = False`;
    case "Stomp":
      return (
        touch +
        landing +
        `
        self.destroy()
        player.speed_y = -240
        play_sound("jump")`
      );
    case "Hazard":
      return (
        touch +
        (effectsOf(d).includes("Stomp") ||
        d.code.includes(landing) ||
        d.code.includes("if " + oldLanding + ":")
          ? landing + "\n        return\n    "
          : "") +
        `if player.immunity > 0:
        return

    # Flash and ignore hits for a moment
    player.flash(1.25)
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
      return checkpointTouch + "\n\n" + checkpointReturn;
    case "Exit":
      return touch + "game.load_level(self.target)";
    case "Button":
      return "def on_tap(self):\n    game.load_level(self.target)";
    case "Label":
      return "def on_start(self):\n    self.text = self.start_text";
    case "Drift":
      return drift(d);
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
    if (part === "Drift") d.scriptedEdges = true;
    d.props = { ...behaviorDefaults[part], ...d.props };
    if (part === "Label") d.props.start_text ??= d.props.text ?? "Hello!";
  } else remove(d, part);
  d.code = (part === "Drift" ? [python, d.code] : [d.code, python]).filter(Boolean).join("\n\n");
  delete d.contact;
  delete d.reward;
}
// Only the play copy is expanded. Keep old games on their original native
// path until the author edits a rule. Drift keeps its native edge callbacks.
export function prepareRules(game: Game) {
  const playerOnly = new Set<string>();
  for (const d of Object.values(game.objects)) {
    if (!d.pythonRules && !d.helpers) continue;
    // An earlier conversion emitted only the touch half. Keep those exact
    // saved flags playable without rewriting the author's project.
    if (d.code === checkpointTouch) d.code += "\n\n" + checkpointReturn;
    const code = d.code;
    // Presets only generate player contacts. Avoid checking every pair of
    // non-player instances for these automatically generated touch handlers.
    if (!code.includes("on_collision") && !/on_touch\b/.test(code)) playerOnly.add(d.id);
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
