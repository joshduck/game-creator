import type { SyntaxNode, Tree } from "@lezer/common";
import type { Game, Level, Scope } from "../editor/model";
import { choices, type Menu } from "./choices";
import { activePlayer, triggers } from "./help";
import { inspect } from "./inspect";

function messages(
  method: string,
  root: string,
  game: Game,
  level: Level,
  scope: Scope,
  doc: string,
): Menu | undefined {
  if (["timer", "start_timer", "stop_timer"].includes(method)) {
    const names = new Set(
      inspect(doc)
        .literals.filter((l) => l.method === "start_timer" && l.index === 0)
        .map((l) => l.value),
    );
    for (const m of doc.matchAll(/\btimer\s*==\s*["']([^"']+)["']/g)) if (m[1]) names.add(m[1]);
    if (!names.size) return;
    return {
      kind: "timer",
      strict: false,
      options: [...names].map((name) => ({ name, hint: scope.name + " · on_timer" })),
    };
  }
  const timer = ["after", "every", "cancel_timer"].includes(method);
  const player = activePlayer(game, level);
  const owners: Scope[] = [];
  if (["broadcast", "broadcast_message"].includes(method) || root === "other") {
    if (["broadcast", "broadcast_message"].includes(method) && (game.scriptVersion ?? 1) >= 6)
      owners.push(game, level);
    const ids = new Set(level.items.map((item) => item.object));
    for (const id of ids) {
      const obj = game.objects[id];
      if (obj && (obj.code || id === scope.id)) owners.push(obj);
    }
  } else {
    const owner =
      root === "self" ? scope : root === "game" ? game : root === "level" ? level : player;
    if (owner) owners.push(owner);
  }
  const names = new Map<string, string>();
  for (const owner of owners) {
    const scan = inspect(owner.id === scope.id ? doc : owner.code);
    if (timer || method === "message") {
      for (const l of scan.literals)
        if (l.receiver === "self" && ["after", "every"].includes(l.method) && l.index === 1)
          names.set(l.value, owner.name + " · Timer");
    }
    if (scan.handlers.some((h) => h.name === "message")) {
      for (const name of scan.messageNames) names.set(name, owner.name + " · on_message");
      continue;
    }
    if ((game.scriptVersion ?? 1) >= 5) continue;
    for (const h of scan.handlers) {
      if (!h.name || Object.hasOwn(triggers, h.name)) continue;
      if (timer && !/^\(\s*\)$/.test(h.params)) continue;
      names.set(h.name, owner.name + " · on_" + h.name + h.params);
    }
  }
  if (!names.size) return;
  return {
    kind: timer ? "timer" : "message",
    strict: false,
    options: Array.from(names, ([name, hint]) => ({ name, hint })),
  };
}

export type Slot = {
  suffix: string;
  from: number;
  to: number;
  quote: string;
  menu: Menu;
  prefix: number;
};
export function slot(
  tree: Tree,
  doc: string,
  pos: number,
  game: Game,
  level: Level,
  scope: Scope,
): Slot | undefined {
  let node: SyntaxNode | null = tree.resolveInner(pos, -1);
  while (node && node.name !== "ArgList") {
    if (node.name === "Comment") return;
    if (node.name === "String") {
      const member = doc
        .slice(doc.lastIndexOf("\n", node.from) + 1, node.from)
        .match(/\b(self|game|level)\.(\w+)\s*(?:==|!=|=)\s*$/);
      if (member) {
        const owner = member[1] === "game" ? game : member[1] === "level" ? level : scope;
        const kind = owner.propertySettings?.[member[2]!]?.kind;
        const menu =
          kind && ["level", "instance", "object"].includes(kind) && choices(kind, 0, game, level);
        const quote = doc[node.from];
        if (menu && (quote === "'" || quote === '"'))
          return { menu, from: node.from, to: node.to, quote, prefix: node.from + 1, suffix: "" };
      }
    }
    if (
      node.name === "String" &&
      /(?:^|\s)[a-zA-Z_]\w*\.direction\s*(?:==|!=|=)\s*$/.test(
        doc.slice(doc.lastIndexOf("\n", node.from) + 1, node.from),
      )
    ) {
      const quote = doc[node.from];
      const menu = choices("direction", 0, game);
      if (menu && (quote === "'" || quote === '"'))
        return { menu, from: node.from, to: node.to, quote, prefix: node.from + 1, suffix: "" };
    }
    if (
      node.name === "String" &&
      node.parent?.name === "BinaryExpression" &&
      node.prevSibling?.name === "CompareOp"
    ) {
      const subject = doc.slice(node.parent.from, node.prevSibling.from).trim();
      const method =
        subject === "side"
          ? "edge"
          : subject === "key"
            ? "is_pressed"
            : subject === "other.name" || subject === "other.type_name"
              ? "touching"
              : "";
      const menu =
        subject === "message" || subject === "timer"
          ? messages(subject, "self", game, level, scope, doc)
          : choices(method, 0, game);
      const quote = doc[node.from];
      if (menu && (quote === "'" || quote === '"'))
        return { menu, from: node.from, to: node.to, quote, prefix: node.from + 1, suffix: "" };
    }
    node = node.parent;
  }
  if (!node || node.parent?.name !== "CallExpression") return;
  const fn = node.parent.firstChild;
  if (!fn) return;
  const callee = doc.slice(fn.from, fn.to).replace(/\s/g, "");
  if (
    !/^\w+\.rotate_to$/.test(callee) &&
    !/^(?:(?:self|level|game|player|other|controls)\.\w+|broadcast_message|play_sound|is_pressed)$/.test(
      callee,
    )
  )
    return;
  let start = node.from + 1,
    end = node.to,
    index = 0;
  for (let child = node.firstChild; child; child = child.nextSibling) {
    if (child.name === ")" && child.to <= pos) return;
    if (child.name !== "," && child.name !== ")") continue;
    if (child.from >= pos) {
      end = child.from;
      break;
    }
    index++;
    start = child.to;
  }
  if (start > pos) return;
  const method = callee.split(".").at(-1) ?? "";
  const menu =
    (["broadcast", "broadcast_message", "start_timer", "stop_timer", "cancel_timer"].includes(
      method,
    ) &&
      index === 0) ||
    ((method === "after" || method === "every") && index === 1)
      ? messages(method, callee.split(".")[0] ?? "", game, level, scope, doc)
      : choices(method, index, game, level);
  if (!menu) return;
  const arg = doc.slice(start, end),
    value = arg.trim();
  const from = value ? start + arg.indexOf(value) : pos;
  const quote = value.match(/^['"]/)?.[0];
  if (quote) {
    if (!/^(['"])(?:\\.|(?!\1)[^\\\n])*\1?$/.test(value)) return;
  } else if (!/^\w*$/.test(value)) return;
  const last = node.lastChild;
  const more = end < node.to && doc[end] === ",";
  const close = !more && last?.name !== ")" && !doc.slice(end).trimStart().startsWith(")");
  return {
    suffix:
      ((method === "draw_tile" || method === "create" || method === "spawn") && !more
        ? ", 120, 80"
        : "") +
      (method === "start_timer" && !more ? ", 1" : "") +
      (close ? ")" : ""),
    from,
    to: from + value.length,
    quote: quote ?? '"',
    menu,
    prefix: Math.min(pos, from + (quote ? 1 : 0)),
  };
}

export function quoted(name: string, quote: string) {
  const content = JSON.stringify(name).slice(1, -1);
  return quote + (quote === "'" ? content.replaceAll("'", "\\'") : content) + quote;
}
