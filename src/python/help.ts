import type { Completion } from "@codemirror/autocomplete";
import { behaviorDefaults, effectsOf, roleOf } from "../editor/behaviors";
import {
  type Behavior,
  type Definition,
  type Effect,
  effects,
  type Game,
  type Level,
  type Props,
  type Scope,
} from "../editor/model";
import { inspect } from "./inspect";
import { type Trigger, triggers } from "./triggers";

export { type Trigger, triggers };
export const triggerNames = Object.keys(triggers) as Trigger[];
export function available(d?: Definition) {
  const hero = d && ["Player", "Explorer"].includes(d.behavior);
  return triggerNames.filter((k) => {
    if (k === "jump") return d?.behavior === "Player";
    if (k === "collect") return !d || hero;
    if (k === "tap" || k === "collision") return !!d;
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
    collect: 'log("Found", other.name)',
    message: "log(message, value)",
    second: 'log("Tick")',
    start: 'log("Ready", self.name)',
    jump: 'play_sound("win")',
    collision: 'log("Touched", other.name)',
  };
  return "def on_" + name + "(" + args + "):\n    " + (examples[name] ?? "pass");
}
export function contactCode(d: Definition, game: Game) {
  const action = d.contact ?? "Auto";
  const parts =
    action === "Hurt"
      ? ["Hazard"]
      : action === "Bounce"
        ? ["Bounce"]
        : action === "Ignore"
          ? []
          : effectsOf(d);
  const reward = game.rules.reward?.property;
  const effect =
    action === "Reward" && reward
      ? "game." + reward + " += " + (d.reward ?? 5) + '\n        play_sound("collect")'
      : parts.length
        ? "self.run_behavior(" + parts.map((p) => JSON.stringify(p)).join(", ") + ")"
        : 'log("Touched", other.name)';
  if (["Player", "Explorer"].includes(d.behavior)) return eventCode("collision");
  return "def on_collision(other):\n    if other is player:\n        " + effect;
}
export function activePlayer(game: Game, level: Level) {
  const candidate = level.items.find((i) => i.id === level.controller && !i.screen);
  const hero = (d?: Definition) => d && (d.behavior === "Player" || d.behavior === "Explorer");
  if (candidate && hero(game.objects[candidate.object])) return game.objects[candidate.object];
  const actor = level.items.find((i) => !i.screen && hero(game.objects[i.object]));
  return actor && game.objects[actor.object];
}
type Method = [string, string, string];
const common: Method[] = [
  ["send", 'send("hello")', "Deliver a name and optional value to my on_message event."],
  ["broadcast", 'broadcast("party")', "Send a message to objects in this level."],
  ["play_sound", 'play_sound("win")', "Pick a sound and play it once."],
  ["after", 'after(2, "alarm")', "Call my on_alarm() in 2 seconds."],
  ["spawn", 'spawn("Star", 120, 80)', "Place an object by name at x, y."],
  ["load_level", 'load_level("Next")', "Open the next level or use its name."],
  ["restart", "restart()", "Start this level again."],
  ["finish", "finish()", "Stop the game. Use show_message first to show a result."],
  ["show_message", 'show_message("Ready!")', "Show text for 3 seconds while play continues."],
];
const actor: Method[] = [
  ["has_behavior", 'has_behavior("Hazard")', "True if this copy has that behavior."],
  ["touching", 'touching("Door")', "Check contact between the player and this name."],
];
const moving: Method[] = [
  ["destroy", "destroy()", "Remove this copy until the level restarts."],
  ["add_behavior", 'add_behavior("Patrol")', "Attach Patrol or a touch behavior to this copy."],
  ["remove_behavior", 'remove_behavior("Hazard")', "Turn off one behavior on this copy."],
  [
    "run_behavior",
    'run_behavior("Bounce")',
    "Run Bounce, Stomp, Hazard, Collect, Checkpoint or Exit now.",
  ],
  ["fly", "fly(120, 0, 3)", "Move in pixels per second, then disappear after 3 seconds."],
];
const helpers: Method[] = [
  ["play_sound", 'play_sound("win")', "Pick a sound and play it once."],
  ["log", 'log("Hello")', "Show a value in What happened?"],
  ["is_pressed", 'is_pressed("right")', "True while that control is held down."],
];
export type Member = Completion & { origin?: string };
type Part = Behavior | Effect;
function membersOf(d: Definition) {
  const parts = new Map<Part, boolean>();
  const props: Props = { ...d.props };
  const origins = new Map<string, string>();
  const note = (part: Part, maybe = false) => (maybe ? "If " : "From ") + part;
  function include(part: Part, maybe: boolean, settings: { name: string; value: number }[] = []) {
    parts.set(part, maybe);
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
      if (key in props || fields[key] !== undefined) origins.set(key, note(part, maybe));
      const value = fields[key];
      if (value !== undefined) props[key] ??= value;
    }
    for (const setting of settings)
      if (Object.hasOwn(fields, setting.name)) props[setting.name] = setting.value;
  }
  include(roleOf(d), false);
  for (const part of effectsOf(d)) include(part, false);
  if (d.code.includes("_behavior")) {
    for (const r of inspect(d.code).rules) {
      if (!r.part || (r.part !== "Patrol" && !effects.includes(r.part as Effect))) continue;
      const part = r.part as Part;
      const maybe = r.conditional || r.event !== "on_start";
      if (r.verb === "Add") include(part, maybe && parts.get(part) !== false, r.settings);
      if (r.verb === "Remove" && parts.has(part)) {
        if (maybe) include(part, true);
        else parts.delete(part);
      }
    }
  }
  return { props, origins, parts };
}
function method([label, apply, detail]: Method, origin?: string): Member {
  return { label, apply, type: "function", detail, origin, info: apply + " — " + detail };
}
export const controls = "left · right · up · down · jump (Space) · action (Z) · extra (X)";
export function suggestions(
  game: Game,
  level: Level,
  scope: Scope,
  root: string,
  before: string,
): Member[] {
  const player = activePlayer(game, level),
    self = game.objects[scope.id];
  if (!root) {
    const names = [
      ["self", scope.name],
      ["game", game.name],
      ["level", level.name],
      ...(player ? [["player", player.name]] : []),
    ];
    if (/def on_(collision|collect)\(other\)/.test(before))
      names.push(["other", "The object that touched me"]);
    return [
      ...names.map(([name, title]) => ({ label: name ?? "", type: "variable", detail: title })),
      ...helpers.map((m) => method(m)),
      ...available(self).map((k) => ({
        label: "on_" + k,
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
  if (root === "self") targets = [scope];
  if (root === "game") targets = [game];
  if (root === "level") targets = [level];
  if (root === "player" && player) targets = [player];
  if (root === "other") {
    const lines = before.split("\n").reverse();
    let indent = lines[0]?.match(/^\s*/)?.[0].length ?? 0;
    for (const line of lines.slice(1)) {
      if (/^def\s/.test(line)) break;
      if (!line.trim()) continue;
      const spaces = line.match(/^\s*/)?.[0].length ?? 0;
      if (spaces >= indent) continue;
      indent = spaces;
      if (/if other is player\s*:/.test(line) && player) {
        targets = [player];
        break;
      }
      const name = line.match(/if other\.name\s*==\s*["']([^"']+)["']\s*:/)?.[1];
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
  // Parse each candidate once. A collision can involve settings added by startup code.
  const candidates = targets.map((obj) => {
    const d = game.objects[obj.id];
    return { obj, d, memberSet: d && membersOf(d) };
  });
  for (const { obj, d, memberSet } of candidates) {
    const hero = d && ["Player", "Explorer"].includes(roleOf(d));
    const fields = {
      ...(memberSet?.props ?? obj.props),
      ...(d ? { x: 0, y: 0 } : {}),
      name: obj.name,
    };
    const prefix = targets.length === 1 ? obj.name + " · " : "";
    for (const [label, value] of Object.entries(fields)) {
      if (result.has(label)) continue;
      let detail =
        prefix +
        (typeof value === "boolean" ? "yes/no" : typeof value === "number" ? "number" : "text");
      let origin = memberSet?.origins.get(label);
      if (label === "x") detail += " · across";
      else if (label === "y") detail += " · down";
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
      } else detail += " · " + String(value).slice(0, 25);
      result.set(label, {
        label,
        detail,
        type: "property",
        origin,
        info: "Use " + root + "." + label + ". " + detail,
      });
    }
    for (const entry of [...common, ...(d ? actor : []), ...(d && !hero ? moving : [])])
      result.set(entry[0], method(entry));
    if (d?.behavior === "Player")
      result.set(
        "jump",
        method(["jump", "jump(400)", "Launch a platform player upwards."], "From Player"),
      );
    if (memberSet?.parts.has("Patrol")) {
      const origin = memberSet.parts.get("Patrol") ? "If Patrol" : "From Patrol";
      result.set(
        "pause_patrol",
        method(["pause_patrol", "pause_patrol()", "Stop walking until resume_patrol()."], origin),
      );
      result.set(
        "resume_patrol",
        method(["resume_patrol", "resume_patrol()", "Continue walking from the pause."], origin),
      );
    }
  }
  return [...result.values()];
}
export const toolbox = helpers.map((m) => method(m));
