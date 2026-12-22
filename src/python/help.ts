import type { Completion } from "@codemirror/autocomplete";
import { effectsOf, roleOf } from "../editor/behaviors";
import type { Definition, Game, Level, Scope } from "../editor/model";

export const triggers = {
  start: ["When I start", "Set things up before playing.", ""],
  collision: ["When we touch", "other is the object that touched me.", "other"],
  tap: ["When I’m tapped", "Tap this picture in Play.", ""],
  key_press: ["When a key goes down", "Try Z or tap Z. The key is called action.", "key"],
  key_release: ["When a key goes up", "Run once when a button is released.", "key"],
  second: ["Every second", "Make a countdown or a repeating surprise.", ""],
  screen_tap: ["Tap the screen", "Get pixel coordinates anywhere on the screen.", "x, y"],
  jump: ["When I jump", "Runs when the player leaves the ground.", ""],
  hurt: ["When I get hurt", "React to damage or a fall.", ""],
  collect: ["When I collect", "other is the prize the player picked up.", "other"],
  update: ["Every game step", "Runs up to 60 times a second. Keep it short.", ""],
  bonus: ["Get a message", 'Use self.send("bonus", 4) to send this.', "amount"],
} as const;
export type Trigger = keyof typeof triggers;
export const triggerNames = Object.keys(triggers) as Trigger[];
export function available(d?: Definition) {
  const hero = d && ["Player", "Explorer"].includes(d.behavior);
  return triggerNames.filter((k) => {
    if (k === "jump") return d?.behavior === "Player";
    if (k === "hurt") return hero;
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
    bonus: 'log("Bonus", amount)',
    second: 'log("Tick")',
    start: 'log("Ready", self.name)',
    hurt: 'play_sound("hurt")',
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
  ["send", 'send("bonus", 4)', "Call my on_bonus(amount) next step."],
  ["broadcast", 'broadcast("party")', "Tell all objects with on_party() in this level."],
  ["play_sound", 'play_sound("win")', "Play win, jump, hurt or collect."],
  ["after", 'after(2, "alarm")', "Call my on_alarm() in 2 seconds."],
  ["spawn", 'spawn("Star", 120, 80)', "Place an object by name at x, y."],
  ["load_level", 'load_level("Next")', "Open the next level or use its name."],
  ["restart", "restart()", "Start this level again."],
  ["finish", 'finish("You did it!")', "End the game with a message."],
];
const actor: Method[] = [
  ["has_behavior", 'has_behavior("Hazard")', "True if this copy has that behavior."],
  ["touching", 'touching("Door")', "Check contact between the player and this name."],
];
const moving: Method[] = [
  ["destroy", "destroy()", "Remove this copy until the level restarts."],
  [
    "add_behavior",
    'add_behavior("Patrol", speed=28, range=30)',
    "Attach Patrol or a touch behavior to this copy.",
  ],
  ["remove_behavior", 'remove_behavior("Hazard")', "Turn off one behavior on this copy."],
  [
    "run_behavior",
    'run_behavior("Bounce")',
    "Run Bounce, Stomp, Hazard, Collect, Checkpoint or Exit now.",
  ],
  ["fly", "fly(120, 0, 3)", "Move in pixels per second, then disappear after 3 seconds."],
];
const helpers: Method[] = [
  ["play_sound", 'play_sound("win")', "Play win, jump, hurt or collect."],
  ["log", 'log("Hello")', "Show a value in What happened?"],
  ["is_pressed", 'is_pressed("right")', "True while that control is held down."],
];
function method([label, apply, detail]: Method): Completion {
  return { label, apply, type: "function", detail, info: apply + " — " + detail };
}
export const controls = "left · right · up · down · jump (Space) · action (Z) · extra (X)";
export function suggestions(
  game: Game,
  level: Level,
  scope: Scope,
  root: string,
  before: string,
): Completion[] {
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
      ...helpers.map(method),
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
  const result = new Map<string, Completion>();
  for (const obj of targets) {
    const d = game.objects[obj.id],
      hero = d && ["Player", "Explorer"].includes(roleOf(d));
    const fields = { ...obj.props, ...(d ? { x: 0, y: 0 } : {}), name: obj.name };
    const prefix = targets.length === 1 ? obj.name + " · " : "";
    for (const [label, value] of Object.entries(fields)) {
      if (result.has(label)) continue;
      let detail =
        prefix +
        (typeof value === "boolean" ? "yes/no" : typeof value === "number" ? "number" : "text");
      if (label === "x") detail += " · across";
      else if (label === "y") detail += " · down";
      else if (label === "name") detail += " · read only";
      else if (targets.length > 1) {
        const owners = targets.filter((t) => label in t.props);
        detail +=
          " · " +
          (owners.length === targets.length
            ? "all"
            : owners
                .slice(0, 2)
                .map((d) => d.name)
                .join(", ") + " only");
      } else detail += " · " + String(value).slice(0, 25);
      result.set(label, {
        label,
        detail,
        type: "property",
        info: "Use " + root + "." + label + ". " + detail,
      });
    }
    for (const entry of [...common, ...(d ? actor : []), ...(d && !hero ? moving : [])])
      result.set(entry[0], method(entry));
    if (d?.behavior === "Player")
      result.set("jump", method(["jump", "jump(400)", "Launch a platform player upwards."]));
  }
  return [...result.values()];
}
export const toolbox = helpers.map(method);
