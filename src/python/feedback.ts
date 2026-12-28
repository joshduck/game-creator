import { copyName, type Game, type Level, type Scope } from "../editor/model";
import { catalogue } from "./catalogue";
import { suggestions } from "./help";
import type { Scan } from "./inspect";

export type Advice = { from: number; to: number; line: number; message: string; fix?: string };

// Only suggest a spelling change when one candidate differs by a single edit.
function nearby(word: string, names: string[]) {
  const matches = names.filter((name) => {
    if (Math.abs(name.length - word.length) > 1 || word.length < 3) return false;
    let at = 0;
    while (at < word.length && word[at] === name[at]) at++;
    return (
      name.slice(at + Number(name.length >= word.length)) ===
      word.slice(at + Number(word.length >= name.length))
    );
  });
  return matches.length === 1 ? matches[0] : undefined;
}

export function feedback(scan: Scan, game: Game, level: Level, scope: Scope) {
  const warnings: Advice[] = [];
  const source = scope.code;
  const shared =
    scope === game
      ? game.levels
      : game.levels.filter((l) => l.id === scope.id || l.items.some((i) => i.object === scope.id));
  const levels = shared.length ? shared : [level];
  const lists = new Map<string, ReturnType<typeof suggestions>>();
  const members = (root: string, at: number, l = level) => {
    const key = l.id + "." + root;
    if (!lists.has(key) || root === "other")
      lists.set(key, suggestions(game, l, scope, root, source.slice(0, at), true));
    return lists.get(key)!;
  };
  for (const lit of scan.literals) {
    if (
      lit.method !== "get_object" ||
      lit.index !== 0 ||
      !(lit.receiver === "level" || (lit.receiver === "self" && scope === level))
    )
      continue;
    const missing: string[] = [],
      duplicate: string[] = [];
    const names = new Set<string>();
    for (const l of levels) {
      let count = 0;
      for (const i of l.items) {
        const def = game.objects[i.object];
        if (!def) continue;
        const name = copyName(i, def);
        names.add(name);
        if (name === lit.value) count++;
      }
      if (count === 0) missing.push(l.name);
      if (count > 1) duplicate.push(l.name);
    }
    const spelling = missing.length === levels.length ? nearby(lit.value, [...names]) : undefined;
    const fix = spelling && !/['"\\]/.test(spelling) ? spelling : undefined;
    if (duplicate.length || missing.length)
      warnings.push({
        ...lit,
        to: lit.from + lit.value.length,
        fix,
        message: duplicate.length
          ? "More than one “" +
            lit.value +
            "” in " +
            duplicate.join(", ") +
            ". Give each instance a different name."
          : "No “" +
            lit.value +
            "” in " +
            missing.join(", ") +
            ". " +
            (fix ? "Did you mean “" + fix + "”?" : "Check for None before using it."),
      });
  }
  scan.tree.iterate({
    enter(ref) {
      const n = ref.node;
      if (
        n.name !== "MemberExpression" ||
        n.lastChild?.name !== "PropertyName" ||
        n.firstChild?.name !== "VariableName"
      )
        return;
      const root = source.slice(n.from, n.firstChild.to),
        field = n.lastChild;
      if (!["self", "player", "other", "game", "level", "controls"].includes(root)) return;
      const key = source.slice(field.from, field.to);
      const parent = n.parent;
      const call = parent?.name === "CallExpression" && parent.firstChild?.from === n.from;
      const items = members(root, n.from);
      const member = items.find((m) => m.label === key);
      const line = source.slice(0, n.from).split("\n").length;
      const span = { from: field.from, to: n.to, line };
      if (!member) {
        if (
          !items.length ||
          ["name", "vx", "vy", "ax", "ay", "speed", "direction", "grounded", "immunity"].includes(
            key,
          ) ||
          (call && catalogue.some((m) => m.name === key))
        )
          return;
        if (root === "player" && items[0]?.detail?.startsWith("No player.")) return;
        if (
          (root === "player" || root === "level") &&
          levels.some((l) => members(root, n.from, l).some((m) => m.label === key))
        ) {
          const without = levels.filter(
            (l) => !members(root, n.from, l).some((m) => m.label === key),
          );
          if (without.length)
            warnings.push({
              ...span,
              message:
                root + "." + key + " is missing in " + without.map((l) => l.name).join(", ") + ".",
            });
          return;
        }
        const fix = nearby(
          key,
          items.map((m) => m.label),
        );
        warnings.push({
          ...span,
          fix,
          message:
            root +
            " has no " +
            key +
            ". " +
            (fix
              ? "Did you mean " + fix + "?"
              : "Tap Suggest after the dot to see what you can use."),
        });
        return;
      }
      if (root === "level" && levels.length > 1 && member.type === "property") {
        const missing = levels.filter(
          (l) => !members(root, n.from, l).some((m) => m.label === key),
        );
        if (missing.length)
          warnings.push({
            ...span,
            message:
              "level." + key + " is missing in " + missing.map((l) => l.name).join(", ") + ".",
          });
      }
      if (member.type === "function") {
        if (
          parent?.name === "ExpressionStatement" ||
          parent?.name === "IfStatement" ||
          parent?.name === "WhileStatement"
        ) {
          const empty = catalogue.some((m) => m.name === key && !m.params);
          warnings.push({
            ...span,
            fix: empty ? key + "()" : undefined,
            message: "Use parentheses to run " + (member.displayLabel ?? key + "()") + ".",
          });
        }
        return;
      }
      if (call) {
        const empty = /^\(\s*\)$/.test(source.slice(n.to, parent.to));
        warnings.push({
          ...span,
          to: parent.to,
          fix: empty ? key : undefined,
          message: key + " is a property. Use " + root + "." + key + " without parentheses.",
        });
      }
      if (
        parent?.name === "BinaryExpression" &&
        parent.parent?.name === "ExpressionStatement" &&
        parent.firstChild?.from === n.from
      ) {
        const op = parent.getChild("CompareOp");
        if (op && source.slice(op.from, op.to) === "==")
          warnings.push({
            line,
            from: op.from,
            to: op.to,
            message: "== checks a value. To change it, use =.",
            fix: "=",
          });
      }
      if (
        parent?.name === "AssignStatement" &&
        parent.firstChild?.from === n.from &&
        parent.lastChild
      ) {
        const value = parent.lastChild;
        const owner =
          root === "self" ? scope : root === "level" ? level : root === "game" ? game : undefined;
        const kind = owner?.propertySettings?.[key]?.kind;
        if (game.objects[owner?.id ?? ""] || root === "player" || root === "other") {
          if (
            ([
              "x",
              "y",
              "z",
              "speed_x",
              "speed_y",
              "scale",
              "opacity",
              "rotation",
              "frame",
            ].includes(key) &&
              ["String", "Boolean"].includes(value.name)) ||
            (["gravity", "visible", "flipped"].includes(key) &&
              ["Number", "String"].includes(value.name))
          ) {
            warnings.push({
              from: value.from,
              to: value.to,
              line,
              message:
                key +
                " needs " +
                (["gravity", "visible", "flipped"].includes(key)
                  ? "True or False."
                  : "a number, like 10."),
            });
          }
        }
        if (kind && ["instance", "level", "object"].includes(kind) && value.name === "Number") {
          warnings.push({
            from: value.from,
            to: value.to,
            line,
            message: "Use a name in quotes here.",
          });
        }
      }
    },
  });
  return warnings;
}
