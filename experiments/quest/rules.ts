import { pythonLanguage } from "@codemirror/lang-python";
export const places = ["Orchard", "Moon Gate"];
export const types = ["Cat", "Key", "Guard", "Door", "Sword", "Keypad"];
export const keys = ["Left", "Right", "Up", "Down", "A", "B"];
export const triggers = {
  key: ["Key pressed", "on_key_press"],
  touch: ["Touches", "on_touch"],
  enter: ["Code entered", "on_code_entered"],
  start: ["Level starts", "on_level_start"],
};
export const events = {
  ...triggers,
  inputPress: ["Key pressed", "on_key_press"],
  inputHold: ["Key held", "on_key_held"],
  inputRelease: ["Key released", "on_key_release"],
  pressed: ["Pressed", "on_key_press"],
  held: ["Held", "on_key_held"],
  released: ["Released", "on_key_release"],
  update: ["Every frame", "on_update"],
  interval: ["Every few seconds", "on_timer"],
  game: ["Starts", "on_game_start"],
  created: ["Created", "on_create"],
  tapped: ["Tapped", "on_tap"],
};
export type Trigger = keyof typeof events;
export type Rule = {
  id: string;
  when: Trigger;
  target: string;
  other: string;
  key: string;
  code: string;
  seconds?: number;
};
export function parameter(r: Rule) {
  return r.when === "start" ? "level" : r.target.toLowerCase();
}
export function args(r: Rule) {
  if (r.when.startsWith("input")) {
    if (r.target === "Controls") return ["key"];
    return [r.target === "Key" ? "item" : parameter(r), "key"];
  }
  if (!["key", "touch", "enter", "start", "created", "tapped"].includes(r.when)) return [];
  return [
    parameter(r),
    ...(r.when === "touch" ? [r.other.toLowerCase()] : r.when === "enter" ? ["code"] : []),
  ];
}
export function header(r: Rule) {
  return "def " + events[r.when][1] + "(" + args(r).join(", ") + "):";
}
export function make(when: Trigger, body = "pass", target = "Cat", other = "Key", key = "A"): Rule {
  const r = {
    id: crypto.randomUUID(),
    when,
    target: when === "enter" ? "Keypad" : target,
    other,
    key,
    code: "",
  };
  r.code = header(r) + "\n    " + body.replaceAll("\n", "\n    ");
  return r;
}
export function title(r: Rule) {
  return r.when === "key"
    ? r.key + " → " + r.target
    : r.when === "touch"
      ? r.target + " touches " + r.other
      : r.when === "enter"
        ? "Keypad · Code entered"
        : "Level starts";
}
export function defaults() {
  return [
    make(
      "key",
      `if cat.is_on_platform():
    cat.jump(9)`,
      "Cat",
    ),
    make(
      "key",
      `sword = level.create_object("Sword", cat.x, cat.y)
sword.follow(cat, 20, 0)
sword.swing()`,
      "Cat",
      "Key",
      "B",
    ),
    make("touch", `guard.destroy()`, "Sword", "Guard"),
    make(
      "touch",
      `cat.health -= 1
cat.bounce_back()
if cat.health <= 0:
    game.restart_level()`,
      "Cat",
      "Guard",
    ),
    make(
      "touch",
      `if cat.carrying is None:
    cat.carrying = key
    key.follow(cat, 0, -28)`,
    ),
    make(
      "key",
      `if cat.carrying is not None:
    cat.carrying.stop_following()
    cat.carrying = None`,
      "Cat",
      "Key",
      "Down",
    ),
    make(
      "enter",
      `if code == level.pin:
    level.door_1.locked = False
    show_message("Unlocked! Walk to the door.")
else:
    show_message("Try again")`,
    ),
    make(
      "touch",
      `if not cat.carrying:
    show_message("Bring the key")
elif door.locked:
    show_message("Use the keypad first")
else:
    door.open()
    cat.enter(door)
    game.next_level()`,
      "Cat",
      "Door",
    ),
  ];
}
export function initial() {
  return [defaults(), defaults().filter((r) => r.when !== "enter"), defaults()];
}

export function issue(r: Rule) {
  const root = pythonLanguage.parser.parse(r.code).topNode;
  const fn = root.getChild("FunctionDefinition");
  const id = fn?.getChild("VariableName");
  const params = fn?.getChild("ParamList");
  const names =
    params?.getChildren("VariableName").map((node) => r.code.slice(node.from, node.to)) ?? [];
  for (let n = root.firstChild; n; n = n.nextSibling)
    if (n.name !== "Comment" && n.from !== fn?.from) return "Keep one function in this event.";
  if (
    !id ||
    !params ||
    r.code.slice(id.from, id.to) !== events[r.when][1] ||
    names.length !== args(r).length ||
    new Set(names).size !== names.length ||
    r.code.slice(params.from, params.to).replace(/\s/g, "") !== "(" + names.join(",") + ")"
  )
    return "Try " + header(r);
  return "";
}
export function rename(r: Rule, n: Rule) {
  const names = args(n);
  let code = header(n) + r.code.slice(header(r).length);
  const edits: { from: number; to: number; name: string }[] = [];
  pythonLanguage.parser.parse(code).iterate({
    enter(node) {
      if (node.name !== "VariableName" || node.from < header(n).length) return;
      const name = names[args(r).indexOf(code.slice(node.from, node.to))];
      if (name) edits.push({ from: node.from, to: node.to, name });
    },
  });
  for (const e of edits.reverse()) code = code.slice(0, e.from) + e.name + code.slice(e.to);
  return code;
}
