import { pythonLanguage } from "@codemirror/lang-python";
import { cell, createItem, fresh } from "../../src/editor/model";

export const types = ["Cat", "Coin", "Spring", "Slime", "Door"] as const;
export type Kind = (typeof types)[number];
export const pieces = (
  [
    ["Cat", 30],
    ["Coin", 82],
    ["Coin", 126],
    ["Coin", 170],
    ["Spring", 216],
    ["Slime", 276],
    ["Door", 354],
  ] as [Kind, number][]
).map(([type, x], i) => ({ type, x, id: type.toLowerCase() + "_" + (type === "Coin" ? i : 1) }));

export const places = ["Orchard Lane", "Moon Bridge"] as const;
// Example properties for the level picker, shared by the hint and the playable scene.
export const common = { goal: 3 };
export const extras: Record<string, Record<string, number>> = {
  "Orchard Lane": { apples: 5 },
  "Moon Bridge": { moonlight: 8 },
};
export function fields(place?: string) {
  return { ...common, ...(place ? extras[place] : {}) };
}
export type Row = {
  target?: string;
  a: Kind;
  b: Kind;
  when: "level" | "collision" | "tap" | "jump" | "start";
  only: string;
  code: string;
  off?: boolean;
};
export type Motion = { jump: number; speed: number; left: boolean; range: number };
export type Project = {
  place: string;
  rows: Row[];
  motion: Record<Kind, Motion>;
  overrides: Record<string, Motion>;
};

export function row(a: Kind, b: Kind): Row {
  return { a, b, when: "collision", only: "", code: 'show_message("Hello!")' };
}
export function initial(): Project {
  const rows: Row[] = types.slice(1).map((b, i) => ({
    ...row("Cat", b),
    code: [
      'game.coins += 1\ncoin.destroy()\nshow_message("Got one!")',
      'cat.jump(340)\nshow_message("Boing!")',
      'cat.health -= 1\nif cat.health <= 0:\n    show_message("Try again!")\n    game.finish()',
      'if game.coins >= 3:\n    show_message("You made it!")\n    game.finish()\nelse:\n    show_message("Find three coins")',
    ][i]!,
  }));
  rows.push({
    ...row("Spring", "Cat"),
    when: "tap",
    code: 'level.cat_1.jump(400)\nshow_message("Up you go!")',
  });
  rows.push({ ...row("Cat", "Coin"), when: "level", code: "show_message(level.name)" });
  const motion = {} as Project["motion"];
  for (const t of types)
    motion[t] = {
      jump: 320,
      speed: t === "Cat" ? 120 : t === "Slime" ? 32 : 0,
      left: false,
      range: 24,
    };
  return upgrade({ place: places[0], rows, motion, overrides: {} });
}
export const art = fresh(false);
export function locals(r: Row) {
  if (r.when === "level") return ["level"];
  return (r.when === "collision" ? [r.a, r.b] : [r.a]).map((t) => t.toLowerCase());
}
export const triggers = {
  level: ["Level starts", "on_level_start"],
  collision: ["Touches", "on_touch"],
  tap: ["Tapped", "on_tap"],
  start: ["Appears", "on_start"],
  jump: ["Jumps", "on_jump"],
} as const;
export function header(r: Row, names = locals(r)) {
  return "def " + triggers[r.when][1] + "(" + names.join(", ") + "):";
}
export function wrap(r: Row) {
  return {
    ...r,
    code:
      header(r) +
      "\n" +
      (r.code.trim() ? r.code : "pass")
        .split("\n")
        .map((l) => "    " + l)
        .join("\n"),
  };
}
export function upgrade(p: Project) {
  return { ...p, rows: p.rows.map(wrap) };
}

// Keep the editor's positional parameter names. Only the event name and arity
// belong to the trigger. A single function keeps separate rows independent.
export function inspect(r: Row) {
  const root = pythonLanguage.parser.parse(r.code).topNode;
  const defs = root.getChildren("FunctionDefinition");
  const fn = defs[0];
  const id = fn?.getChild("VariableName");
  const params = fn?.getChild("ParamList");
  const names = params?.getChildren("VariableName").map((n) => r.code.slice(n.from, n.to)) ?? [];
  const expected = locals(r);
  const plain =
    params &&
    r.code.slice(params.from, params.to).replace(/\s/g, "").replace(/,\)$/, ")") ===
      "(" + names.join(",") + ")";
  const ok =
    id &&
    defs.length === 1 &&
    r.code.slice(id.from, id.to) === triggers[r.when][1] &&
    plain &&
    names.length === expected.length &&
    new Set(names).size === names.length;
  let extra = false;
  for (let n = root.firstChild; n; n = n.nextSibling)
    if (n.name !== "Comment" && n.name !== "FunctionDefinition") extra = true;
  const problem =
    ok && !extra
      ? ""
      : "Use one " +
        triggers[r.when][0] +
        " function with " +
        expected.length +
        (r.when === "level" ? " level" : expected.length === 1 ? " object" : " different objects") +
        ". Try " +
        header(r);
  return { names, problem, id, params };
}
export function configure(r: Row, patch: Partial<Row>) {
  const next = { ...r, ...patch };
  if (next.when === "jump") next.a = "Cat";
  if (next.a === next.b) next.b = next.a === "Cat" ? "Coin" : "Cat";
  const { names, problem, id, params } = inspect(r);
  if (problem || !id || !params) return next;
  const before = locals(r);
  const after = locals(next);
  const args = after.map((name, i) => (names[i] && names[i] !== before[i] ? names[i]! : name));
  const renames = new Map(names.map((n, i) => [n, args[i]]));
  let code = r.code;
  const edits: { from: number; to: number; word: string }[] = [];
  pythonLanguage.parser.parse(code).iterate({
    enter(node) {
      if (node.from < params.to || node.name !== "VariableName") return;
      const word = renames.get(code.slice(node.from, node.to));
      if (word) edits.push({ from: node.from, to: node.to, word });
    },
  });
  for (const { from, to, word } of edits.reverse())
    code = code.slice(0, from) + word + code.slice(to);
  next.code =
    code.slice(0, id.from) +
    triggers[next.when][1] +
    "(" +
    args.join(", ") +
    ")" +
    code.slice(params.to);
  return next;
}
export function label(r: Row) {
  if (r.when === "level") return "Level starts · " + (r.target || "Any level");
  return r.when === "collision"
    ? r.a + " touches " + (r.only || r.b)
    : r.when === "tap"
      ? "Tap " + r.a
      : r.when === "jump"
        ? "Cat jumps"
        : "Start with " + r.a;
}
export function build(project: Project) {
  const game = structuredClone(art);
  game.props = { coins: 0 };
  const level = game.levels[0]!;
  level.name = project.place;
  level.props = fields(project.place);
  level.theme = project.place === places[0] ? "Village" : "Twilight";
  for (let x = 0; x < 384; x += 16)
    for (let y = 176; y < 216; y += 16) level.ground[cell(x, y)] = "Grass";
  level.items = pieces.map(({ type, x, id }) => ({ ...createItem(type, x, 176), id }));
  const sourceMap: Record<string, Record<number, string>> = {};
  for (const t of types) {
    const d = game.objects[t]!;
    const { speed, left, range, jump } = project.overrides[project.place + t] ?? project.motion[t];
    d.name = t;
    d.behavior = t === "Cat" ? "Player" : speed ? "Patrol" : "Still";
    d.contact = "Script";
    d.effects = [];
    d.orientation = { turns: 0, flipY: false, flipX: left };
    d.props =
      t === "Cat"
        ? { speed, jump_strength: jump, health: 3 }
        : { speed: left ? -speed : speed, range };
  }
  for (const t of [...types, "Level"] as const) {
    const d = t === "Level" ? level : game.objects[t]!;
    // All placed receivers register before the first start event.
    const lines = t === "Level" ? [] : ["level._props[self._id] = self"];
    const map: Record<number, string> = {};
    sourceMap[d.name] = map;
    const handlers = new Map<string, string[]>();
    project.rows.forEach((r, i) => {
      if (
        r.off ||
        (r.when === "level" ? "Level" : r.a) !== t ||
        (r.when === "level" && r.target && r.target !== project.place)
      )
        return;
      const pair = r.when === "collision";
      const { problem, id } = inspect(r);
      if (problem || !id) return;
      // Give each handler a private name, even when several touch events share a type.
      const body = (r.code.slice(0, id.from) + "rule_" + i + r.code.slice(id.to)).split("\n");
      body.forEach((line, n) => {
        map[lines.length + 1] = "Event " + (i + 1) + " · line " + (n + 1);
        lines.push(line);
      });
      const hook = r.when === "level" ? "start" : r.when;
      const calls = handlers.get(hook) ?? [];
      const match = r.only ? 'other._id == "' + r.only + '"' : 'other.name == "' + r.b + '"';
      const prefix = pair ? "        " : "    ";
      if (pair) calls.push("    if " + match + ":");
      calls.push(
        prefix + 'log("Event ' + (i + 1) + '", self._id' + (pair ? ', "+", other._id' : "") + ")",
        prefix + "rule_" + i + (pair ? "(self, other)" : "(self)"),
      );
      handlers.set(hook, calls);
    });
    for (const [event, calls] of handlers)
      lines.push(
        "def on_" + event + (event === "collision" ? "(self, other):" : "(self):"),
        ...calls,
      );
    d.code = lines.join("\n");
  }
  return { game, sourceMap };
}
