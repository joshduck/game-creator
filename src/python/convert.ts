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

// Physics supplies the motion. The four visible comparisons decide what
// happens at a boundary. Check speed too, so wrapping does not loop.
function drift(d: Definition) {
  const lines = ["def on_update(self):"];
  for (const side of ["left", "right", "top", "bottom"] as const) {
    const negative = side === "left" || side === "top";
    const speed = side === "left" || side === "right" ? "self.speed_x" : "self.speed_y";
    const sign = negative ? "<" : ">";
    const opposite = { left: "right", right: "left", top: "bottom", bottom: "top" }[side];
    lines.push(
      "    if self." + side + " " + sign + "= level." + side + " and " + speed + " " + sign + " 0:",
    );
    const action =
      d.edgeRule === "Disappear"
        ? "self.destroy()"
        : d.edgeRule === "Wrap"
          ? "self." + opposite + " = level." + opposite
          : speed + " = " + (d.edgeRule === "Stop" ? "0" : "-" + speed);
    lines.push("        " + action);
    if (d.edgeRule === "Disappear") lines.push("        return");
  }
  return lines.join("\n");
}
export function ruleName(part: Part, d?: Definition) {
  if (part === "Patrol") return "Patrol - " + (d?.patrolMode ?? "Side to side");
  if (part === "Navigate" || part === "Button") return "Go to level";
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
    // Text renders from instance properties. Only legacy buttons have built-in navigation.
    ...(!d.scriptedRole && role !== "Still" && role !== "Label" ? [role] : []),
    ...effects,
    ...extras.filter((e) => d.helpers?.[e]),
  ];
}
export function defaults(part: Extra, game: Game): Props {
  switch (part) {
    case "Slide around obstacles":
    case "Navigate":
      return {};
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
const horizontal = `def on_start(self):
    if not level.player:
        level.player = self

def on_key_pressed(self, key):
    speed = {{speed}}
    if key == "left":
        self.speed_x = -speed
    if key == "right":
        self.speed_x = speed`;
const release = `

def on_key_up(self, key):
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
    if key == "up" and self.is_on_ground():
        self.speed_y = -{{jump_strength}}
        play_sound("jump")` +
        (/^def on_jump\(/m.test(d.code) ? "\n        on_jump(self)" : "")
      );
    case "Slide around obstacles":
      return `def on_start(self):
    self.slide_around_obstacles()`;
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
      if (d.patrolMode === "Up and down")
        return `def on_start(self):
    self.step = {{speed}} / 60
    distance = {{range}}
    self.top_limit = self.y - distance
    self.bottom_limit = self.y + distance

def on_update(self):
    next_y = self.y + self.step
    if next_y < self.top_limit or next_y > self.bottom_limit:
        self.step = -self.step
    elif not self.can_move_by(0, self.step):
        self.step = -self.step
    self.move_by(0, self.step)`;
      if (d.patrolMode === "All directions")
        return `def on_start(self):
    self.start_y = self.y
    self.way = 0

def on_update(self):
    step = {{speed}} / 60
    distance = {{range}}
    right = (step, 0)
    down = (0, step)
    left = (-step, 0)
    up = (0, -step)
    directions = [right, down, left, up]
    across, downwards = directions[self.way]
    next_x = self.x + across
    next_y = self.y + downwards
    if abs(next_x - self.start_x) > distance or abs(next_y - self.start_y) > distance:
        self.way = (self.way + 1) % 4
    elif not self.can_move_by(across, downwards):
        self.way = (self.way + 1) % 4
    else:
        self.move_by(across, downwards)`;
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
    step = {{speed}} / 60
    if player.x <= self.x - step:
        if self.can_move_by(-step, 0) and not self.is_at_edge(-step):
            self.move_by(-step, 0)
    elif player.x >= self.x + step:
        if self.can_move_by(step, 0) and not self.is_at_edge(step):
            self.move_by(step, 0)`;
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
        `if level.time < player.safe_until:
        return

    # Flash and ignore hits for a moment
    player.flash(1.25)
    player.safe_until = level.time + 1.25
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
    case "Navigate":
    case "Button":
      return "def on_tap(self):\n    game.load_level(self.target)";
    case "Drift":
      return drift(d);
    case "Label":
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
  if (part === "Button") d.scriptedRole = true;
  else if (extra(part)) delete d.helpers?.[part];
  else togglePart(d, part, false);
}
export function convert(game: Game, d: Definition, part: Part, python = source(d, part, game)) {
  setup(game, d, part);
  if (part === roleOf(d)) {
    d.scriptedRole = true;
    if (part === "Player" || part === "Explorer") d.assignsPlayer = true;
    if (part === "Drift") d.scriptedEdges = true;
    d.props = { ...behaviorDefaults[part], ...d.props };
  } else remove(d, part);
  d.code = (part === "Drift" ? [python, d.code] : [d.code, python]).filter(Boolean).join("\n\n");
  delete d.contact;
  delete d.reward;
}
// Only the play copy is expanded. Keep old games on their original native
// path until the author edits a rule. Drift keeps its native edge callbacks.
export type RuleRange = { first: number; last: number; part: Part };
export function prepareRules(game: Game, ranges?: Map<string, RuleRange[]>) {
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
      (!d.patrolMode || d.patrolMode === "Side to side") &&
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
    if (ranges && cards.length) {
      let first = 1;
      ranges.set(
        d.id,
        cards.map(({ part, python }) => {
          const last = first + python.split("\n").length - 1;
          const range = { part, first, last };
          first = last + 2;
          return range;
        }),
      );
    }
    d.code = "";
    for (const { part, python } of cards) convert(game, d, part, python);
    d.code = [d.code, code].filter(Boolean).join("\n\n");
  }
  return playerOnly;
}
