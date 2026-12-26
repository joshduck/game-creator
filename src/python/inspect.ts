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

  const notes: Note[] = [];
  const initials = new Map<string, { value: string | number | boolean; block: number }>();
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
        handlers.push({ ...origin, name, params, decorator, to: n.to });
      }
      if (n.name === "AssignStatement" && n.parent?.parent?.name === "FunctionDefinition") {
        const block = handlers.at(-1);
        const key = read(n.firstChild).match(/^self\.([a-zA-Z]\w*)$/)?.[1];
        if (key && block?.name === "start" && block.from === n.parent.parent.from) {
          const raw = read(n.lastChild).trim();
          const prior = initials.get(key);
          if (prior && prior.block !== block.from)
            notes.push({
              from: n.from,
              line: number(n.from),
              message: "Two Start blocks set self." + key + ". The lower block runs last.",
            });
          const value =
            raw === "True" || raw === "False"
              ? raw === "True"
              : /^['"]/.test(raw)
                ? raw.slice(1, -1)
                : Number(raw);
          initials.set(key, { value, block: block.from });
        }
      }
      if (n.name !== "CallExpression") return;
      const callee = read(n.firstChild).replace(/\s/g, "");
      if (
        !/^(?:(?:self|level|game|player|other)\.\w+|broadcast_message|play_sound|is_pressed)$/.test(
          callee,
        )
      )
        return;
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
          message: "Add behaviours in Edit Code on the object type.",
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
  return { tree, initials, handlers, functions, messageNames, notes, literals, syntaxLine };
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
      if ((game.scriptVersion ?? 1) >= 5 && h.name !== "collect")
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
    if (h.name === "timer" && h.params === "(self)") continue;
    const expected = hint[2].split(", ").length;
    const explicit = args[0] === "self";
    if (
      ((game.scriptVersion ?? 1) >= 5 && !explicit) ||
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

// Keep line numbers stable for traceback navigation. Bind duplicate top-level
// events independently, leaving helpers, strings and nested definitions intact.
export function registered(source: string) {
  const handlers = inspect(source).handlers;
  const groups = new Map<string, string[]>();
  const edits: { at: number; size: number; name: string }[] = [];
  for (const h of handlers) {
    if (!Object.hasOwn(triggers, h.name)) continue;
    if (h.name === "touch") {
      if (!h.decorator && handlers.some((other) => other.name === "touch" && other !== h))
        edits.push({ at: h.from, size: 0, name: '@touch("*")\n' });
      continue;
    }
    if (h.name === "every" || h.decorator?.startsWith("@timer(")) continue;
    if (h.name === "timer" && h.params === "(self)") continue;
    const label = "on_" + h.name;
    const names = groups.get(label) ?? [];
    const alias = "__sheet_" + label + "_" + names.length;
    const pos = source.indexOf(label, h.from);
    if (pos < 0 || pos > h.to) continue;
    edits.push({ at: pos, size: label.length, name: alias });
    names.push(alias);
    groups.set(label, names);
  }
  let tail = "";
  for (const [key, names] of groups) {
    if (names.length === 1) continue;
    tail +=
      "\n" +
      key +
      " = " +
      names[names.length - 1] +
      "\n__events['" +
      key +
      "'] = [" +
      names.join(",") +
      "]";
  }
  for (const edit of edits.reverse()) {
    if (edit.size && groups.get(source.slice(edit.at, edit.at + edit.size))?.length === 1) continue;
    source = source.slice(0, edit.at) + edit.name + source.slice(edit.at + edit.size);
  }
  return source + tail;
}
