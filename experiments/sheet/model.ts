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
export type Row = {
  place?: string;
  a: Kind;
  b: Kind;
  when: "collision" | "tap" | "jump" | "start";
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
    place: places[0],
    when: "tap",
    code: 'level.cat_1.jump(400)\nshow_message("Up you go!")',
  });
  const motion = {} as Project["motion"];
  for (const t of types)
    motion[t] = {
      jump: 320,
      speed: t === "Cat" ? 120 : t === "Slime" ? 32 : 0,
      left: false,
      range: 24,
    };
  return { place: places[0], rows, motion, overrides: {} };
}
export const art = fresh(false);
export function locals(r: Row) {
  return (r.when === "collision" ? [r.a, r.b] : [r.a]).map((t) => t.toLowerCase());
}
export function label(r: Row) {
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
    // All placed receivers register before the first start event.
    const lines = ["level._props[self._id] = self"];
    const map: Record<number, string> = {};
    sourceMap[t] = map;
    const handlers = new Map<string, string[]>();
    project.rows.forEach((r, i) => {
      if (r.off || r.a !== t || (r.place && r.place !== project.place)) return;
      const pair = r.when === "collision";
      const names = locals(r);
      lines.push("def rule_" + i + "(" + names.join(", ") + "):");
      const body = r.code.split("\n");
      body.forEach((line, n) => {
        map[lines.length + 1] = "Event " + (i + 1) + " · line " + (n + 1);
        lines.push("    " + line);
      });
      lines.push("    pass");
      const calls = handlers.get(r.when) ?? [];
      const match = r.only ? 'other._id == "' + r.only + '"' : 'other.name == "' + r.b + '"';
      const prefix = pair ? "        " : "    ";
      if (pair) calls.push("    if " + match + ":");
      calls.push(
        prefix + 'log("Event ' + (i + 1) + '", self._id' + (pair ? ', "+", other._id' : "") + ")",
        prefix + "rule_" + i + (pair ? "(self, other)" : "(self)"),
      );
      handlers.set(r.when, calls);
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
