import { behaviorDefaults, effectsOf, roleOf, setParts } from "../editor/behaviors";
import { type Definition, type Game, linkedProperty, type Props } from "../editor/model";
import { inspect } from "./inspect";
import { setting } from "./sheets";
import { type Trigger, triggers } from "./triggers";

function append(code: string, event: Trigger, body: string) {
  const handler = inspect(code).handlers.find((h) => h.name === event);
  if (event !== "touch" && handler) {
    const end = code.indexOf("\n", handler.from);
    if (end < 0 || !/^def on_\w+\(.*\):\s*(?:#.*)?$/.test(code.slice(handler.from, end))) return;
    const indent = code.slice(end + 1).match(/^[ \t]+/)?.[0] ?? "    ";
    return (
      code.slice(0, end + 1) +
      body
        .split("\n")
        .map((line) => indent + line)
        .join("\n") +
      "\n" +
      code.slice(end + 1)
    );
  }
  return (
    code +
    (code ? "\n\n" : "") +
    setting(event) +
    "def on_" +
    event +
    "(" +
    triggers[event][2] +
    "):\n    " +
    body.replaceAll("\n", "\n    ")
  );
}

function drift(d: Definition) {
  const lines = [
    "self.vx += self.ax / 60",
    "self.vy += self.ay / 60",
    "self.x += self.vx / 60",
    "self.y += self.vy / 60",
  ];
  const edge = inspect(d.code).handlers.some((h) => h.name === "edge");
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
        lines.push("    self.v" + axis + " = " + (d.edgeRule === "Stop" ? "0" : "-self.v" + axis));
      }
      if (edge) lines.push('    on_edge(self, "' + (left ? a : b) + '")');
      if (d.edgeRule === "Disappear") lines.push("    return");
    }
  }
  return lines.join("\n");
}

const horizontal = `self.vx = 0
if controls.is_key_down("left"):
    self.vx -= self.speed
if controls.is_key_down("right"):
    self.vx += self.speed`;

export function conversion(d: Definition, kind: "contact" | "movement", game: Game) {
  const role = roleOf(d),
    effects = effectsOf(d);
  if (inspect(d.code).syntaxLine) return;
  const events: [Trigger, string][] = [];
  const state: Props = {};
  let addPoints = false;
  const players = Object.values(game.objects).filter((o) =>
    ["Player", "Explorer"].includes(o.behavior),
  );
  if (kind === "contact") {
    const lines: string[] = [];
    if (effects.includes("Stomp"))
      lines.push(
        "if player.vy > 0 and player.y <= self.y - self.height + 10:",
        "    self.destroy()",
        "    player.vy = -240",
        '    play_sound("jump")',
        "    return",
      );
    const health =
      linkedProperty(game, "damage") ??
      (typeof game.props.shields === "number" ? "shields" : undefined);
    const local = players.find((o) => linkedProperty(o, "damage"));
    const hp = health
      ? "game." + health
      : local
        ? "player." + linkedProperty(local, "damage")
        : undefined;
    for (const effect of effects) {
      switch (effect) {
        case "Collect": {
          const score =
            linkedProperty(game, "reward") ??
            (typeof game.props.stars === "number" ? "stars" : undefined);
          if (d.props.healing !== undefined) {
            if (hp) lines.push(hp + " += self.healing");
          } else {
            if (!score) addPoints = true;
            lines.push((score ? "game." + score : "player.points") + " += self.points");
          }
          lines.push('play_sound("collect")', "self.destroy()");
          break;
        }
        case "Bounce":
          lines.push("player.vy = -self.power", 'play_sound("jump")');
          break;
        case "Exit":
          lines.push("game.load_level(self.target)");
          break;
        case "Checkpoint":
          lines.push("level.respawn_x = self.x", "level.respawn_y = self.y", 'play_sound("win")');
          break;
        case "Hazard":
          lines.push(
            "if player.immunity <= 0:",
            "    player.immunity = 1.25",
            "    player.vy = -170",
            '    play_sound("hurt")',
          );
          if (hp)
            lines.push(
              "    " + hp + " -= 1",
              "    if " + hp + " <= 0:",
              '        show_message("Try again!")',
              "        game.finish()",
            );
      }
    }
    events.push(["touch", "if other == player:\n    " + lines.join("\n    ")]);
  } else
    switch (role) {
      case "Player":
        events.push(
          ["update", horizontal],
          [
            "key_press",
            `if key in ("up", "jump") and self.grounded:
    self.vy = -self.jump_strength
    play_sound("jump")` +
              (inspect(d.code).handlers.some((h) => h.name === "jump")
                ? "\n    on_jump(self)"
                : ""),
          ],
        );
        break;
      case "Explorer":
        events.push([
          "update",
          horizontal +
            "\n" +
            horizontal
              .replaceAll("vx", "vy")
              .replace('"left"', '"up"')
              .replace('"right"', '"down"'),
        ]);
        break;
      case "Patrol":
        state.direction = 1;
        events.push([
          "update",
          `if self.blocked or abs(self.x - self.start_x) >= self.range:
    self.direction = -self.direction
step = self.direction * self.speed / 60
self.move(step, 0,\n          gravity=not level.top_down,\n          avoid_gaps=True)`,
        ]);
        break;
      case "Fly towards player":
        events.push([
          "update",
          `if player:
    self.move_towards(player.x, player.y)`,
        ]);
        break;
      case "Walk towards player":
        events.push([
          "update",
          `if player:
    dx = player.x - self.x
    step = self.speed / 60
    dx = max(-step, min(step, dx))
    if level.top_down:
        dy = player.y - self.y
        self.move(dx, max(-step, min(step, dy)))
    else:
        self.move(dx, 0, gravity=True, avoid_gaps=True)`,
        ]);
        break;
      case "Drift":
        events.push(["update", drift(d)]);
        break;
      case "Button":
        events.push(["tap", "game.load_level(self.target)"]);
        break;
      case "Label":
        events.push(["start", "self.text = self.start_text"]);
        break;
      default:
        return;
    }
  let code = d.code;
  for (const [event, body] of events) {
    const result = append(code, event, body);
    if (!result || result.length > 100000) return;
    code = result;
  }
  return (draft: Game) => {
    const obj = draft.objects[d.id]!;
    if (kind === "contact") {
      for (const part of effects) {
        if (part === "Collect" && obj.props.healing !== undefined) continue;
        obj.props = { ...behaviorDefaults[part], ...obj.props };
      }
      setParts(obj, role, []);
    } else {
      obj.scriptedRole = true;
      obj.props = { ...behaviorDefaults[role], ...state, ...obj.props };
    }
    if (addPoints) for (const p of players) draft.objects[p.id]!.props.points ??= 0;
    obj.code = code;
    delete obj.contact;
    delete obj.reward;
  };
}
