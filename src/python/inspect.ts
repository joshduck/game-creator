import type { SyntaxNode } from "@lezer/common";
import { parser } from "@lezer/python";
import { effectsOf, roleOf } from "../editor/behaviors";
import type { Definition, Game } from "../editor/model";
import { choices } from "./choices";
import { type Trigger, triggers } from "./triggers";

type Origin = { from: number; line: number };
type Handler = Origin & { name: string; params: string; to: number };
type Setting = { name: string; value: number; from: number; to: number };
export type Rule = Origin & {
  key: string;
  verb: "Add" | "Remove" | "Run";
  part?: string;
  event: string;
  conditional: boolean;
  settings: Setting[];
};
type Note = Origin & { message: string; touch?: boolean };
const behaviorCalls = new Map<string, Rule["verb"]>([
  ["add_behavior", "Add"],
  ["remove_behavior", "Remove"],
  ["run_behavior", "Run"],
]);

// Only treat direct calls with simple literal arguments as known values.
// Never evaluate a script, import it, or infer that a branch must run.
export function inspect(source: string) {
  const tree = parser.parse(source);
  const handlers: Handler[] = [];
  const functions: Handler[] = [];
  const messageNames = new Set<string>();
  const seen = new Set<string>();
  const rules: Rule[] = [];
  const notes: Note[] = [];
  const literals: (Origin & { method: string; value: string; index: number })[] = [];
  let line = 1,
    offset = 0;
  function read(node: SyntaxNode | null) {
    return node ? source.slice(node.from, node.to) : "";
  }
  function number(at: number) {
    while (offset < at) if (source[offset++] === "\n") line++;
    return line;
  }
  tree.iterate({
    enter(ref) {
      const n = ref.node;
      if (n.type.isError) {
        if (!notes.length)
          notes.push({
            from: n.from,
            line: number(n.from),
            message: "Check the punctuation and indentation near here.",
          });
        return;
      }
      if (
        n.name === "BinaryExpression" &&
        read(n.firstChild) === "message" &&
        read(n.getChild("CompareOp")) === "=="
      ) {
        const value = read(n.lastChild).match(/^(['"])([^'"\\\n]+)\1$/)?.[2];
        if (value) messageNames.add(value);
      }
      if (n.name === "FunctionDefinition" && n.parent?.name === "Script") {
        const label = read(n.getChild("VariableName"));
        if (label)
          functions.push({
            name: label,
            params: read(n.getChild("ParamList")),
            line: number(n.from),
            from: n.from,
            to: n.to,
          });
        if (!label.startsWith("on_")) return;
        const name = label.slice(3),
          params = read(n.getChild("ParamList"));
        const origin = { from: n.from, line: number(n.from) };
        if (seen.has(name))
          notes.push({
            ...origin,
            message: "Two functions named " + label + ". Python uses the last one.",
          });
        seen.add(name);
        const hint = Object.hasOwn(triggers, name) ? triggers[name as Trigger] : undefined;
        if (
          hint &&
          /^\([\w,\s]*\)$/.test(params) &&
          params.split(/\w+/).length !== hint[2].split(/\w+/).length
        )
          notes.push({
            ...origin,
            message: "Try " + label + "(" + hint[2] + "). Check how many inputs this event takes.",
          });
        handlers.push({ ...origin, name, params, to: n.to });
      }
      if (n.name !== "CallExpression") return;
      const callee = read(n.firstChild).replace(/\s/g, "");
      if (!/^(?:(?:self|level|game|player|other)\.\w+|play_sound|is_pressed)$/.test(callee)) return;
      const method = callee.split(".").at(-1) ?? "";
      const args = n.getChild("ArgList");
      if (!args) return;
      const origin = { from: n.from, line: number(n.from) };
      if (method === "finish" && args.lastChild?.name === ")" && read(args).slice(1, -1).trim()) {
        notes.push({
          ...origin,
          message: 'Use game.show_message("You did it!") for text, then game.finish() to stop.',
        });
      }
      const verb = callee.startsWith("self.") ? behaviorCalls.get(method) : undefined;
      const settings: Setting[] = [];
      const parts: (string | undefined)[] = [];
      let index = 0;
      for (let token = args.firstChild; token; token = token.nextSibling) {
        if (token.name === ",") {
          index++;
          continue;
        }
        if (
          token.name === "String" &&
          ["(", ","].includes(token.prevSibling?.name ?? "") &&
          [")", ","].includes(token.nextSibling?.name ?? "")
        ) {
          const raw = read(token);
          const value = raw.match(/^(['"])([^\\\n]*?)\1$/)?.[2];
          if (value !== undefined) {
            literals.push({ ...origin, from: token.from + 1, method, value, index });
            parts[index] = value;
          }
        }
        if (
          verb === "Add" &&
          token.name === "Number" &&
          token.prevSibling?.name === "AssignOp" &&
          [",", ")"].includes(token.nextSibling?.name ?? "")
        ) {
          const value = Number(read(token)),
            name = read(token.prevSibling.prevSibling);
          if (name && Number.isFinite(value))
            settings.push({ name, value, from: token.from, to: token.to });
        }
      }
      if (!verb) return;
      let parent = n.parent,
        conditional = false;
      while (parent && parent.name !== "FunctionDefinition") {
        if (!["ExpressionStatement", "Body", "Script"].includes(parent.name)) conditional = true;
        parent = parent.parent;
      }
      const event = parent ? read(parent.getChild("VariableName")) : "top level";
      if (parent && parent.parent?.name !== "Script") return;
      for (const [slot, part] of (verb === "Run" && parts.length ? parts : [parts[0]]).entries())
        rules.push({
          ...origin,
          key: origin.from + "-" + slot,
          verb,
          event,
          part,
          settings,
          conditional,
        });
    },
  });
  return { handlers, functions, messageNames, rules, notes, literals };
}
export type Scan = ReturnType<typeof inspect>;

export function check(scan: Scan, game: Game, object?: Definition) {
  const warnings = [...scan.notes];
  const active = object ? effectsOf(object) : [];
  const contact = object?.contact ?? "Auto";
  const collision = scan.handlers.find((h) => h.name === "collision");
  if (collision && contact !== "Auto" && contact !== "Script")
    warnings.push({
      ...collision,
      touch: true,
      message: "The " + contact + " touch setting pauses this event. Choose Python only to use it.",
    });
  const sets = new Map<string, ReturnType<typeof choices>>();
  for (const literal of scan.literals) {
    const { method, value, index } = literal;
    const key = method + index;
    if (!sets.has(key)) sets.set(key, choices(method, index, game));
    const set = sets.get(key);
    if (
      set &&
      set.strict &&
      !set.options.some((o) => o.name === value) &&
      !(method === "load_level" && game.levels.some((l) => l.id === value))
    )
      warnings.push({
        ...literal,
        message: "Unknown " + set.kind + " “" + value + "”. Tap the name to pick one.",
      });
  }
  for (const r of scan.rules) {
    if (!object || !["Still", "Patrol"].includes(roleOf(object))) {
      warnings.push({ ...r, message: "Use this on a world object with Still or Patrol movement." });
    } else if (
      r.verb === "Run" &&
      r.event === "on_collision" &&
      contact === "Auto" &&
      active.some((part) => part === r.part)
    ) {
      warnings.push({
        ...r,
        touch: true,
        message: r.part + " can run twice. Choose Python only to run it here.",
      });
    }
  }
  return warnings.sort((a, b) => a.from - b.from);
}
