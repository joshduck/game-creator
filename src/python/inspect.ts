import type { SyntaxNode } from "@lezer/common";
import { parser } from "@lezer/python";
import type { Definition, Game } from "../editor/model";
import { choices } from "./choices";
import { type Trigger, triggers } from "./triggers";

type Origin = { from: number; line: number };
type Handler = Origin & { decorator?: string; name: string; params: string; to: number };
type Note = Origin & { message: string };
// Only treat direct calls with simple literal arguments as known values.
// Never evaluate a script, import it, or infer that a branch must run.
export function inspect(source: string) {
  const tree = parser.parse(source);
  const handlers: Handler[] = [];
  const functions: Handler[] = [];
  const messageNames = new Set<string>();
  const seen = new Set<string>();
  const notes: Note[] = [];
  const literals: (Origin & { method: string; receiver: string; value: string; index: number })[] =
    [];
  let syntaxLine: number | undefined;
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
        syntaxLine ??= number(n.from);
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
      if (
        n.name === "FunctionDefinition" &&
        (n.parent?.name === "Script" ||
          (n.parent?.name === "DecoratedStatement" && n.parent.parent?.name === "Script"))
      ) {
        const decorator =
          n.parent.name === "DecoratedStatement"
            ? source.slice(n.parent.from, n.from).trim()
            : undefined;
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
        if (seen.has(name) && !(name === "timer" || name === "touch"))
          notes.push({
            ...origin,
            message: "Two functions named " + label + ". Python uses the last one.",
          });
        seen.add(name);
        handlers.push({ ...origin, name, params, decorator, to: n.to });
      }
      if (n.name !== "CallExpression") return;
      const callee = read(n.firstChild).replace(/\s/g, "");
      if (!/^(?:(?:self|level|game|player|other)\.\w+|play_sound|is_pressed)$/.test(callee)) return;
      const method = callee.split(".").at(-1) ?? "";
      const args = n.getChild("ArgList");
      if (!args) return;
      const origin = { from: n.from, line: number(n.from) };
      if (callee.includes(".") && (method === "show_message" || method === "play_sound"))
        notes.push({
          ...origin,
          message: "Use " + method + "() on its own. Remove " + callee.split(".")[0] + ".",
        });
      if (method === "finish" && args.lastChild?.name === ")" && read(args).slice(1, -1).trim()) {
        notes.push({
          ...origin,
          message: 'Use show_message("You did it!") for text, then game.finish() to stop.',
        });
      }
      if (["add_behavior", "remove_behavior", "run_behavior", "has_behavior"].includes(method))
        notes.push({
          ...origin,
          message:
            "Choose Add behaviour in the object’s settings to set up movement and touch actions.",
        });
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
            literals.push({
              ...origin,
              from: token.from + 1,
              method,
              receiver: callee.split(".")[0] ?? "",
              value,
              index,
            });
          }
        }
      }
    },
  });
  return { handlers, functions, messageNames, notes, literals, syntaxLine };
}
export type Scan = ReturnType<typeof inspect>;

export function check(scan: Scan, game: Game, object?: Definition) {
  const warnings = [...scan.notes];
  const edge = scan.handlers.find((h) => h.name === "edge");
  if (edge && object && object.behavior !== "Drift")
    warnings.push({
      ...edge,
      message: "Choose Drift in Behaviours to run on_edge(self, side) at a level edge.",
    });
  const collision = scan.handlers.find((h) => h.name === "collision");
  if (collision && object?.contact)
    warnings.push({
      ...collision,
      message:
        "This older object uses its saved touch rule. Editing the code or behaviours switches to this event.",
    });
  for (const h of scan.handlers) {
    const hint = Object.hasOwn(triggers, h.name) ? triggers[h.name as Trigger] : undefined;
    if (!hint) {
      if (game.scriptVersion === 5 && h.name !== "collect")
        warnings.push({
          ...h,
          message:
            "For “" +
            h.name +
            '”, use on_message(self, message, value) and check if message == "' +
            h.name +
            '". Or call a function directly.',
        });
      continue;
    }
    if (!/^\([\w,\s]*\)$/.test(h.params)) continue;
    const args = h.params.match(/\w+/g) ?? [];
    const expected = hint[2].split(", ").length;
    const explicit = args[0] === "self";
    if (
      (game.scriptVersion === 5 && !explicit) ||
      args.length !== (explicit ? expected : expected - 1)
    )
      warnings.push({
        ...h,
        message:
          "Try on_" +
          h.name +
          "(" +
          hint[2] +
          "). self is the object, level or game running this code.",
      });
  }
  if ((game.scriptVersion ?? 1) >= 4) {
    const old = scan.handlers.find((h) => h.name === "collect");
    if (old)
      warnings.push({
        ...old,
        message:
          "Use on_collision(self, other) on the object or player to run code when they touch.",
      });
  }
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
  return warnings.sort((a, b) => a.from - b.from);
}
