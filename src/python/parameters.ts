import type { SyntaxNode, Tree } from "@lezer/common";
import { libraryEntry } from "./modules";

// The learner sees the parameter names. Autocomplete still inserts a runnable example.
export const parameters: Record<string, string> = {
  restart: "",
  pause_animation: "",
  play_animation: "",
  flip: "",
  is_falling: "",
  is_on_ground: "",
  destroy: "",
  pause_patrol: "",
  resume_patrol: "",
  start_timer: "name, seconds",
  stop_timer: "name",
  after: "seconds, message",
  every: "seconds, message",
  cancel_timer: "event",
  load_level: "name",
  rotate_by: "degrees",
  rotate_to: "direction",
  is_touching: "obj",
  go_to_frame: "num",
  flash: "seconds=1",
  move_by: "x, y",
  can_move_by: "x, y",
  is_at_wall: "step=1",
  is_at_edge: "step=1",
  move_to: "x, y",
  distance_to: "x, y",
  touching: "name",
  fly: "vx, vy, seconds=3",
  broadcast_message: "message, *values",
  show_message: "text",
  play_sound: "sound",
  log: "*values",
  is_pressed: "key",
  is_key_down: "key",
  create: "name, x, y",
  broadcast: "message, *values",
  move_towards: "x, y, speed=None",
  jump: "power=None",
  set_velocity: "vx, vy",
};
export function signature(name: string) {
  return name + "(" + (Object.hasOwn(parameters, name) ? parameters[name] : "") + ")";
}

const across = "Pixels across. Positive goes right, negative goes left.";
const down = "Pixels down. Negative goes up.";
const tips: Record<string, string> = {
  "can_move_by.x": across,
  "can_move_by.y": down,
  "move_by.x": across,
  "move_by.y": down,
  "create.name": "The object type to make.",
  "go_to_frame.num": "Frame number in Edit Pixels. Start at 1.",
  "load_level.name": "The level to open.",
  "touching.name": "The object type to check.",
  "randint.a": "Smallest whole number you can get.",
  "randint.b": "Largest whole number you can get.",
  "uniform.a": "Start of the range.",
  "uniform.b": "End of the range.",
  name: "Give the timer a name so you can recognise it.",
  seconds: "How long to wait, in seconds.",
  "flash.seconds": "How many seconds to blink.",
  key: 'A button name, like "left" or "a".',
  degrees: "How far to turn clockwise. Use 90 for a quarter turn.",
  direction: 'Try "up", "right", "down" or "left".',
  obj: "Which object to check. Try player or other.",
  step: "Use 1 for right or -1 for left.",
  x: "X position, measured from the left.",
  y: "Y position, measured from the top.",
  speed: "Pixels per second. Leave this out to use the usual speed.",
  vx: "Pixels per second across.",
  vy: "Pixels per second down.",
  power: "A bigger number makes a higher jump.",
  message: "The message name to listen for.",
  text: "The words to show.",
  values: "One or more values, separated by commas.",
  sound: "Pick a sound to play.",
  event: "The timer to stop.",
};
export type ArgumentHint = {
  name: string;
  params: string[];
  index: number;
  tip: string;
  example?: string;
};

export function argumentHint(
  tree: Tree,
  doc: string,
  pos: number,
  exampleFor: (root: string, method: string) => string | undefined,
): ArgumentHint | undefined {
  // Only count commas belonging to this call. Strings, lists and nested calls own their commas.
  for (let node: SyntaxNode | null = tree.resolveInner(pos, -1); node; node = node.parent) {
    if (node.name === "Comment") return;
    if (node.name !== "ArgList" || node.parent?.name !== "CallExpression") continue;
    const fn = node.parent.firstChild;
    if (!fn || node.from >= pos || (node.lastChild?.name === ")" && node.to <= pos)) continue;
    const name = doc.slice(fn.from, fn.to).replace(/\s/g, "");
    const match = /^(?:(\w+)\.)?(\w+)$/.exec(name);
    if (!match) return;
    const root = match[1] ?? "",
      method = match[2]!;
    const entry = libraryEntry(tree, doc, root, method, pos);
    if (!entry && !Object.hasOwn(parameters, method)) return;
    const example = entry?.[2] ?? exampleFor(root, method)?.slice(method.length + 1, -1);
    if (example === undefined) return;
    const params = (entry?.[1] ?? parameters[method] ?? "").split(", ");
    let index = 0;
    let start = node.from + 1;
    for (let part = node.firstChild; part && part.to <= pos; part = part.nextSibling) {
      if (part.name === ",") {
        index++;
        start = part.to;
      }
    }
    const keyword = doc.slice(start, pos).match(/^\s*(\w+)\s*=(?!=)/)?.[1];
    if (keyword) index = params.findIndex((param) => param.split("=")[0] === keyword);
    if (params.at(-1)?.startsWith("*")) index = Math.min(index, params.length - 1);
    const key = params[index]?.replace(/^\*/, "").split("=")[0];
    if (!key) return;
    const tip = tips[(entry?.[0] ?? method) + "." + key] ?? entry?.[3] ?? tips[key] ?? "";
    return { name, params, index, tip, example: example ? name + "(" + example + ")" : undefined };
  }
}
