import type { Completion } from "@codemirror/autocomplete";
import {
  behaviorDefaults,
  effectsOf,
  levelPlayer,
  motionDefaults,
  roleOf,
} from "../editor/behaviors";
import type { Behavior, Definition, Effect, Game, Level, Props, Scope } from "../editor/model";
import { copyName } from "../editor/model";
import { forOwner, type Method } from "./catalogue";
import { ruleName } from "./convert";
import { inspect } from "./inspect";
import { signature } from "./parameters";
import { type Trigger, triggers } from "./triggers";

export { type Trigger, triggers };
export const triggerNames = Object.keys(triggers) as Trigger[];
export function available(d?: Definition) {
  return triggerNames.filter((k) => {
    if (k === "edge") return d?.behavior === "Drift";
    if (k === "land" || k === "touch_wall") return !!d;
    if (k === "jump") return d?.behavior === "Player";
    if (k === "tap" || k === "collision" || k === "touch") return !!d;
    return true;
  });
}
export function eventCode(name: Trigger) {
  const args = triggers[name][2];
  const examples: Partial<Record<Trigger, string>> = {
    key_press: 'if key == "action":\n        play_sound("win")',
    key_release: 'log("Released", key)',
    screen_tap: 'log("Tapped", x, y)',
    tap: 'play_sound("collect")',
    message: 'if message == "hello":\n        log(message, value)',
    second: 'log("Tick")',
    start: 'log("Ready", self.name)',
    edge: 'log("Reached the", side, "edge")',
    jump: 'play_sound("win")',
    every: 'log("Tick")',
    timer: 'if timer == "reload":\n        log("Ready")',
    key_down: 'if key == "a":\n        log(key)',
    key_pressed: 'if key == "right":\n        log(key)',
    key_up: "log(key)",
    touch_wall: 'log("Wall on the", side)',
    land: 'log("Landed")',
    touch: 'log("Touched", other.name)',
    collision: 'log("Touched", other.name)',
  };
  return "def on_" + name + "(" + args + "):\n    " + (examples[name] ?? "pass");
}
export function activePlayer(game: Game, level: Level) {
  const actor = levelPlayer(game, level);
  return actor && game.objects[actor.object];
}

const common: Method[] = [
  [
    "start_timer",
    'start_timer("reload", 2)',
    "Run on_timer in two seconds. Starting again restarts the countdown.",
  ],
  ["stop_timer", 'stop_timer("reload")', "Cancel the named timer."],
  ["after", 'after(2, "alarm")', "Wait 2 seconds, then send alarm to my on_message event once."],
  [
    "every",
    'every(0.5, "drop")',
    "Send drop to my on_message event every half second. Start once in on_start. Reusing the same name restarts the timer.",
  ],
  [
    "cancel_timer",
    'cancel_timer("drop")',
    "Stop my timer named drop, whether I used after() or every().",
  ],

  ["load_level", 'load_level("Next")', "Open the next level or use its name."],
  ["restart", "restart()", "Start this level again."],
  ["finish", "finish()", "Stop the game. Use show_message first to show a result."],
];
const actor: Method[] = [
  [
    "rotate_by",
    "rotate_by(90)",
    "Turn my picture clockwise by this many degrees. Try -90 for a left turn.",
  ],
  [
    "rotate_to",
    'rotate_to("up")',
    "Point my picture up, down, left or right. Zero degrees points up. This leaves movement alone.",
  ],
  ["flip", "flip()", "Mirror my picture left to right. Call again to undo."],
  [
    "is_touching",
    "is_touching(player)",
    "True if I overlap this particular object. Try other inside a touch event.",
  ],
  ["pause_animation", "pause_animation()", "Hold the picture I’m showing now. I can still move."],
  [
    "go_to_frame",
    "go_to_frame(1)",
    "Show this picture and pause. Use the numbers in Edit Pixels, starting at 1.",
  ],
  ["play_animation", "play_animation()", "Keep playing my pictures from the frame I’m on."],
  ["flash", "flash(1)", "Blink for one second. This only changes how I look."],
  ["is_falling", "is_falling()", "True while I am moving down."],
  ["is_on_ground", "is_on_ground()", "True when my feet are resting on a platform."],
  ["move_by", "move_by(2, 0)", "Move this many pixels across and down once. Walls stop the move."],
  ["can_move_by", "can_move_by(2, 0)", "Can I move this many pixels without hitting a wall?"],
  ["is_at_wall", "is_at_wall(1)", "Is a wall one pixel to the right? Use -1 for left."],
  ["is_at_edge", "is_at_edge(1)", "Would a step take me off the platform? Use -1 for left."],
  ["move_to", "move_to(120, 80)", "Set my position immediately, even across walls."],
  ["distance_to", "distance_to(120, 80)", "How far am I from this point, in pixels?"],
  ["touching", 'touching("Door")', "True if I’m touching an object with this name."],
];
const moving: Method[] = [
  ["destroy", "destroy()", "Remove this copy until the level restarts."],
  [
    "fly",
    "fly(120, 0, 3)",
    "Move right 120 pixels per second, move down 0, then disappear after 3 seconds.",
  ],
];
const helpers: Method[] = [
  [
    "broadcast_message",
    'broadcast_message("hello")',
    "Send a message to the game, level and every object here.",
  ],
  ["show_message", 'show_message("Ready!")', "Show text for 3 seconds while play continues."],
  ["play_sound", 'play_sound("win")', "Pick a sound and play it once."],
  ["log", 'log("Hello")', "Write a clue in Replay. Open Replay during play to see it."],
  ["is_pressed", 'is_pressed("right")', "True while that control is held down."],
];
const fieldTips: Record<string, string> = {
  frame: "The frame showing now. Use go_to_frame to change it.",
  frame_count: "Number of pictures in my animation.",
  opacity: "100 is fully visible and 0 is transparent.",
  scale: "1 is normal size. 2 doubles the picture and hitbox. Choose 0.1 to 8.",
  time: "Seconds since entering the level, excluding pauses.",
  safe_until: "Hazards skip hits until this time in the level.",
  grounded: "True when my feet are on a platform.",
  flipped: "True when my picture is mirrored left to right.",
  direction: 'Where I move next. Use "left", "right", "up" or "down".',
  blocked: "True when a wall or gap stopped my last move.",
  start_x: "My x position when I first appeared.",
  immunity: "Seconds left to ignore hits. Set to 0 to stop.",
  respawn_x: "Where to return after falling, measured from the left.",
  respawn_y: "Where to return after falling, measured from the top.",
  top_down: "True when the player can move in four directions.",

  solid: "True stops the player passing through me.",
  visible: "False hides the picture. My code keeps running.",
  gravity: "True makes me fall until I land.",
  speed_x: "Pixels across per second. Positive goes right, negative goes left.",
  speed_y: "Pixels down per second. Negative goes up.",
  ax: "How much speed_x changes each second. A positive number pushes right.",
  ay: "How much speed_y changes each second. Try 80 to pull me down.",
  speed: "How many pixels I move each second.",
  range: "How far I walk from my starting point before turning back.",
  jump_strength: "A bigger number makes me jump higher.",
  power: "A bigger number bounces the player higher.",
  points: "How much to add to game.stars when picked up.",
  healing: "How much to add to game.shields when picked up.",
  persistent: "Keep my values when I enter another level.",
  target: "The level to open from a button or door. Next opens the next level.",
  width: "How many pixels wide.",
  height: "How many pixels tall.",
  size: "How big the letters are.",
  fill: "The colour behind the text.",
  color: "The colour of the letters.",
  text: "The words to show on screen.",
};
export type Member = Completion & { origin?: string };
type Part = Behavior | Effect;
function membersOf(d: Definition) {
  const props: Props = { ...d.props };
  const origins = new Map<string, string>();
  function include(part: Part) {
    const fields = behaviorDefaults[part] ?? {};
    const extra =
      part === "Collect"
        ? ["healing"]
        : part === "Label" || part === "Button"
          ? ["size", "color", "width", "height", "fill"]
          : part === "Player" || part === "Explorer"
            ? ["persistent"]
            : [];
    for (const key of [...Object.keys(fields), ...extra]) {
      if (key === "points" && props.healing !== undefined) continue;
      if (part !== "Label" && part !== "Button" && (key in props || fields[key] !== undefined))
        origins.set(key, "From " + ruleName(part, d));
      const value = fields[key];
      if (value !== undefined) props[key] ??= value;
    }
  }
  include(roleOf(d));
  for (const part of effectsOf(d)) include(part);
  return { props: { ...motionDefaults, ...props } as Props, origins };
}
function method([label, apply, detail]: Method, origin?: string): Member {
  return {
    label,
    displayLabel: signature(label),
    apply,
    type: "function",
    detail,
    origin,
    boost: origin ? 5 : 0,
    info: apply + " — " + detail,
  };
}
export const controls = "left · right · up · down · a · b";
export function suggestions(
  game: Game,
  level: Level,
  scope: Scope,
  root: string,
  before: string,
  sheet = false,
): Member[] {
  const player = activePlayer(game, level),
    self = game.objects[scope.id];
  if (root === "controls" && sheet) return forOwner("controls").map((m) => method(m));
  if (root === "controls")
    return [
      method(["is_key_down", 'is_key_down("right")', "True while this button is held down."]),
    ];
  if (!root) {
    const names = [
      ["self", scope.name],
      ["controls", "Check which buttons are held down"],
      ["game", game.name],
      ["level", level.name],
      ["player", player?.name ?? "Add a Player behaviour or set level.player in Start."],
    ];
    if (/def on_(?:collision|touch)\((?:self,\s*)?other\)/.test(before))
      names.push(["other", "The object that touched me"]);
    return [
      ...names.map(([name, title]) => ({ label: name ?? "", type: "variable", detail: title })),
      ...(sheet ? forOwner("global") : helpers).map((m) => method(m)),
      ...available(self)
        .filter((k) =>
          sheet
            ? !["key_press", "key_release", "collision", "second", "every", "edge"].includes(k)
            : k !== "timer" && k !== "touch",
        )
        .map((k) => ({
          label: "on_" + k,
          displayLabel: "on_" + k + "(" + triggers[k][2] + ")",
          detail: triggers[k][0],
          info: triggers[k][1],
          type: "function",
          apply: eventCode(k).slice(4),
        })),
      ...["def", "if", "else", "return", "True", "False"].map((label) => ({
        label,
        type: "keyword",
        detail: "Python",
      })),
    ];
  }
  let targets: Scope[] = [];
  const link = root.match(/^(game|level|self)\.(\w+)$/);
  if (link) {
    const owner = link[1] === "game" ? game : link[1] === "level" ? level : scope;
    const key = link[2]!;
    if (owner.propertySettings?.[key]?.kind === "reference") {
      const target = level.items.find((i) => i.id === owner.props[key]);
      if (target && game.objects[target.object]) targets = [game.objects[target.object]!];
    }
  }
  if (root === "self") targets = [scope];
  if (root === "game") targets = [game];
  if (root === "level") targets = [level];
  if (root === "player") {
    if (!player)
      return ["x", "y", "left", "right", "top", "bottom", "speed_x", "speed_y"].map((label) => ({
        label,
        type: "property",
        detail: "Add a Player behaviour or set level.player in Start.",
      }));
    targets = [player];
  }
  if (!targets.length && /^[a-zA-Z_]\w*$/.test(root) && root !== "other") {
    // A simple local assignment in this handler is enough to know the type.
    for (const line of before.split("\n").reverse()) {
      if (/^def\s/.test(line)) break;
      const loop = line.match(/^\s*for\s+(\w+)\s+in\s+level\.get_objects\((.*)\)\s*:/);
      const assignment = line.match(/^\s*(\w+)\s*=(?!=)\s*(.*)$/);
      if (loop?.[1] !== root && assignment?.[1] !== root) continue;
      const call = loop ? "level.get_objects(" + loop[2] + ")" : assignment?.[2];
      const match = call?.match(/^level\.(create|get_object|get_objects)\(\s*(['"])(.*?)\2\s*[,)]/);
      const name = match?.[3];
      const item =
        match?.[1] === "get_object" &&
        level.items.find(
          (i) => game.objects[i.object] && copyName(i, game.objects[i.object]!) === name,
        );
      const type = item
        ? game.objects[item.object]
        : Object.values(game.objects).find((d) => d.name === name);
      if (type) targets = [type];
      break;
    }
  }
  if (root === "other") {
    const lines = before.split("\n").reverse();
    let indent = lines[0]?.match(/^\s*/)?.[0].length ?? 0;
    for (const [i, line] of lines.entries()) {
      if (!i) continue;
      if (/^def\s/.test(line)) {
        const target = Object.values(game.objects).find(
          (d) => lines[i + 1] === "@touch(" + JSON.stringify(d.id) + ")",
        );
        if (target) targets = [target];
        else if (player && lines[i + 1] === '@touch("@player")') targets = [player];
        break;
      }
      if (!line.trim()) continue;
      const spaces = line.match(/^\s*/)?.[0].length ?? 0;
      if (spaces >= indent) continue;
      indent = spaces;
      if (/if other is player\s*:/.test(line) && player) {
        targets = [player];
        break;
      }
      const name = line.match(/if other\.(?:type_name|name)\s*==\s*["']([^"']+)["']\s*:/)?.[1];
      if (name) {
        targets = Object.values(game.objects).filter((d) => d.name === name);
        break;
      }
    }
    if (!targets.length)
      targets = Array.from(
        new Set(level.items.filter((i) => !i.screen).map((i) => i.object)),
      ).flatMap((k) => {
        const d = game.objects[k];
        return d ? [d] : [];
      });
  }
  if (!targets.length) return [];
  const result = new Map<string, Member>();
  // A collision can involve several types that share a property name.
  const candidates = targets.map((obj) => {
    const d = game.objects[obj.id];
    return { obj, d, memberSet: d && membersOf(d) };
  });
  for (const { obj, d, memberSet } of candidates) {
    const hero = d && (d === player || ["Player", "Explorer"].includes(roleOf(d)));
    const starts = inspect(obj.code).initials;
    const fields = {
      ...(d || obj === level ? { left: 0, right: 0, top: 0, bottom: 0 } : {}),
      ...(d?.helpers?.Shoot ? { ready: true } : {}),
      ...(d?.helpers?.Carry ? { carried: false } : {}),
      ...(d?.pythonRules && !d.scriptedRole && d.behavior === "Patrol" ? { step: 0 } : {}),
      ...Object.fromEntries([...starts].map(([key, entry]) => [key, entry.value])),
      ...(hero
        ? { vx: 0, vy: 0, grounded: false, safe_until: 0, ...(sheet ? {} : { immunity: 0 }) }
        : {}),
      ...(d
        ? {
            ...(sheet ? { speed_x: 0, speed_y: 0 } : {}),
            gravity: false,
            blocked: false,
            start_x: 0,
            width: 24,
            height: 24,
          }
        : {}),
      ...(obj === level
        ? {
            time: 0,
            width: level.width,
            height: level.height,
            top_down: false,
            player: "",
            respawn_x: 0,
            respawn_y: 0,
          }
        : {}),
      ...(memberSet?.props ?? obj.props),
      ...(d ? { x: 0, y: 0, rotation: 0, frame: 1, frame_count: 1, instance_name: "" } : {}),
      ...(sheet && d ? { type_name: obj.name } : { name: obj.name }),
    };
    const prefix = targets.length === 1 ? obj.name + " · " : "";
    for (const [label, value] of Object.entries(fields)) {
      if (
        result.has(label) ||
        (d &&
          (["vx", "vy", "direction"].includes(label) ||
            (sheet && ["ax", "ay"].includes(label) && d.behavior === "Drift") ||
            (label === "speed" && (sheet || !memberSet?.origins.get(label)))))
      )
        continue;
      let detail =
        prefix +
        (typeof value === "boolean" ? "yes/no" : typeof value === "number" ? "number" : "text");
      if (obj === level && label === "player")
        detail = "The object you control. In Start, write level.player = self.";
      let origin = starts.has(label) ? "From Start" : memberSet?.origins.get(label);
      if (starts.has(label) && Number.isNaN(value)) detail = prefix + "calculated in Start";
      if ((d || obj === level) && ["left", "right", "top", "bottom"].includes(label))
        detail +=
          " · " +
          (label === "left" || label === "right" ? "X" : "Y") +
          " position of the " +
          label +
          " edge." +
          (d ? " Moving this edge moves the object." : " Read only.");
      else if (label === "x" && d) detail += " · Pixels from the left. Increase to move right.";
      else if (label === "y" && d) detail += " · Pixels from the top. Increase to move down.";
      else if (d && label === "z")
        detail += " · Depth. Higher numbers draw me in front of others on my layer.";
      else if (label === "rotation") detail += " · Clockwise degrees from the original artwork.";
      else if (label === "instance_name") detail += " · This copy’s name, like Bunny 2";
      else if (label === "type_name") detail += " · Shared object type, like Bunny.";
      else if (label === "name") detail += " · read only";
      else if (targets.length > 1) {
        const owners = candidates.filter(({ obj, memberSet }) =>
          Object.hasOwn(memberSet?.props ?? obj.props, label),
        );
        const providers = new Set(
          owners.map(({ memberSet }) => memberSet?.origins.get(label)).filter(Boolean),
        );
        origin = [...providers].join(" · ") || undefined;
        detail +=
          " · " +
          (owners.length === targets.length
            ? "all"
            : owners
                .slice(0, 2)
                .map(({ obj }) => obj.name)
                .join(", ") + (owners.length > 2 ? " and more" : " only"));
      } else if (!Number.isNaN(value))
        detail +=
          " · Starts at " +
          (typeof value === "boolean" ? (value ? "True" : "False") : String(value).slice(0, 25));
      const kind = obj.propertySettings?.[label]?.kind;
      if (kind === "list")
        detail = prefix + "list · Add an item with .append() or look at the first with [0].";
      if (kind === "dictionary")
        detail = prefix + 'dictionary · Read a value with .get("keys", 0).';
      if (kind === "reference")
        detail = prefix + "object reference · Check for None before using it.";
      if (kind === "level" || kind === "instance" || kind === "object")
        detail = prefix + kind + " name · text";
      if (kind === "colour") detail = prefix + 'colour · text like "#224466"';
      if (fieldTips[label]) detail += " · " + fieldTips[label];
      result.set(label, {
        label,
        detail,
        type: "property",
        origin,
        info: "Use " + root + "." + label + ". " + detail,
      });
    }
    if (d?.behavior === "Drift")
      result.set(
        "set_velocity",
        method(
          [
            "set_velocity",
            "set_velocity(60, -30)",
            "Set both speeds. Move 60 pixels right and 30 up each second.",
          ],
          "From Drift",
        ),
      );
    if (sheet) {
      for (const entry of forOwner(d ? "object" : obj === game ? "game" : "level")) {
        if (hero && entry[0] === "destroy") continue;
        result.set(entry[0], method(entry));
      }
      continue;
    }
    for (const entry of [...common, ...(d ? actor : []), ...(d && !hero ? moving : [])])
      if (!sheet || !["after", "every", "cancel_timer", "fly"].includes(entry[0]))
        result.set(entry[0], method(entry));
    if (obj === level)
      result.set(
        "create",
        method([
          "create",
          'create("Star", 120, 80)',
          "Make a new instance at x, y. Keep it with star = level.create(...) to change it right away.",
        ]),
      );
    if (!sheet && obj === level)
      result.set(
        "broadcast",
        method([
          "broadcast",
          'broadcast("hello")',
          (game.scriptVersion ?? 1) >= 6
            ? "Tell the game, this level and every object here. Listen with on_message."
            : "Tell the objects in this level. Listen with on_message.",
        ]),
      );
    if (d) {
      result.set(
        "move_towards",
        method([
          "move_towards",
          "move_towards(120, 80)",
          "Fly a step toward x and y, even through walls. Try move_towards(player.x, player.y, 60).",
        ]),
      );
    }
    if (!sheet && d?.behavior === "Player")
      result.set(
        "jump",
        method(
          ["jump", "jump(400)", "Make the player jump. A bigger number goes higher."],
          "From Player",
        ),
      );
    if (!sheet && d && !d.scriptedRole && !d.pythonRules && roleOf(d) === "Patrol") {
      const origin = "From Patrol";
      result.set(
        "pause_patrol",
        method(["pause_patrol", "pause_patrol()", "Stop walking until resume_patrol()."], origin),
      );
      result.set(
        "resume_patrol",
        method(
          ["resume_patrol", "resume_patrol()", "Start walking again after pause_patrol()."],
          origin,
        ),
      );
    }
  }
  return [...result.values()];
}
export const toolbox = forOwner("global").map((m) => method(m));
