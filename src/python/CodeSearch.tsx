import { ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import { copyName, type Game, type Item, type Level, type Scope } from "../editor/model";
import { type Member, suggestions, toolbox } from "./help";
import { inspect } from "./inspect";

export type Destination = {
  id: string;
  level?: string;
  copy?: Item;
  line?: number;
  member?: Member;
};
type Result = Destination & { owner: string; title: string; hint?: string };
function catalogue(game: Game, level: Level, active: Scope, sheet: boolean) {
  const used = new Set(game.levels.flatMap((l) => l.items.map((i) => i.object)));
  const owners = [active, game, level, ...game.levels, ...Object.values(game.objects)];
  const index = new Map<string, Result[]>();
  for (const owner of owners) {
    const id = owner.id;
    if (index.has(id)) continue;
    const d = game.objects[id];
    const kind =
      id === game.id
        ? "Game"
        : !d
          ? "Level"
          : used.has(id) || d.code || d.inGame || d.pixels
            ? "Object"
            : "Library";
    const title = kind + " · " + owner.name;
    const hits: Result[] = [];
    index.set(id, hits);
    if (owner.code) {
      for (const fn of inspect(owner.code).functions)
        hits.push({
          owner: title,
          id,
          title: fn.name + fn.params,
          line: fn.line,
          hint: "Line " + fn.line,
        });
    }
    const root = kind === "Game" ? "game" : kind === "Level" ? "level" : "self";
    for (const member of [
      ...suggestions(game, level, owner, "self", "", sheet),
      ...(owner === active ? toolbox : []),
    ]) {
      const text = member.displayLabel ?? member.label;
      hits.push({
        owner: title,
        id,
        member,
        title: (toolbox.includes(member) ? "" : root + ".") + text,
        hint:
          typeof member.apply === "string" && member.apply !== text
            ? "Try " + member.apply + " · " + member.detail
            : member.detail,
      });
    }
  }
  return index;
}
const clean = (s: string) =>
  s
    .toLowerCase()
    .replace(/[()._,·]+/g, " ")
    .trim();
function find(index: Map<string, Result[]>, game: Game, term: string) {
  const words = clean(term).split(/\s+/).filter(Boolean);
  const matches = (s: string) => words.every((word) => s.includes(word));
  const exact: Result[] = [],
    other: Result[] = [],
    copies: Result[] = [],
    library: Result[] = [];
  for (const hits of index.values()) {
    for (const hit of hits) {
      const member = clean(hit.member?.label ?? hit.title);
      const text = clean(hit.owner + " " + hit.title + " " + (hit.member?.origin ?? ""));
      const primary = matches(text);
      if (!primary && !matches(text + " " + clean(hit.hint ?? ""))) continue;
      const list = hit.owner.startsWith("Library ·")
        ? library
        : primary && words.some((w) => member.includes(w))
          ? exact
          : other;
      list.push(hit);
    }
  }
  // Reuse type metadata for copies, including on very large maps. Render results in batches.
  const byType = new Map<string, Result[]>();
  for (const l of game.levels) {
    for (const i of l.items) {
      const d = game.objects[i.object];
      if (!d) continue;
      const owner = copyName(i, d) + " · " + l.name;
      const key = clean(owner + " copy instance");
      const rest = words.filter((w) => !key.includes(w));
      if (!rest.length) {
        copies.push({
          id: d.id,
          copy: i,
          level: l.id,
          owner,
          title: copyName(i, d),
          hint: "Open shared code",
        });
        continue;
      }
      const cacheKey = JSON.stringify([i.object, ...rest]);
      let hits = byType.get(cacheKey);
      if (!hits) {
        hits = (index.get(i.object) ?? []).filter((hit) => {
          const text = clean(hit.title + " " + (hit.member?.origin ?? ""));
          return rest.every((word) => text.includes(word));
        });
        byType.set(cacheKey, hits);
      }
      for (const hit of hits) {
        const value = hit.member && i.props[hit.member.label];
        copies.push({
          ...hit,
          owner,
          level: l.id,
          copy: i,
          hint: value === undefined ? hit.hint : "Value · " + value,
        });
      }
    }
  }
  return { exact, other, copies, library };
}

export function CodeSearch({
  sheet = false,
  game,
  level,
  scope,
  query,
  open,
}: {
  sheet?: boolean;
  game: Game;
  level: Level;
  scope: Scope;
  query: string;
  open: (to: Destination) => void;
}) {
  const index = useMemo(() => catalogue(game, level, scope, sheet), [game, level, scope, sheet]);
  const groups = useMemo(() => find(index, game, query), [index, game, query]);
  const results = [
    ["Methods and code", groups.exact],
    ["Copies", groups.copies],
    ["More matches", groups.other],
    ["Library", groups.library],
  ] as const;
  return (
    <div className="searchResults">
      {results.every(([, rows]) => !rows.length) && <p>No matches. Try a name, speed or jump.</p>}
      {results.map(
        ([title, rows]) =>
          rows.length > 0 && <Results key={title + query} title={title} rows={rows} open={open} />,
      )}
    </div>
  );
}

function Results({
  title,
  rows,
  open,
}: {
  title: string;
  rows: Result[];
  open: (to: Destination) => void;
}) {
  const [limit, more] = useState(5);
  return (
    <>
      <h4>
        {title} · {rows.length}
      </h4>
      {rows.slice(0, limit).map((row, i) => (
        <button
          className="lesson match"
          key={[row.id, row.copy?.id, row.title, row.line, i].join(":")}
          type="button"
          onClick={() => open(row)}
        >
          <strong>
            {row.owner}
            <ChevronRight size={15} />
          </strong>
          <code>{row.title}</code>
          {row.member?.origin && <span className="provider">{row.member.origin}</span>}
          {row.hint && <small>{row.hint}</small>}
        </button>
      ))}
      {rows.length > limit && (
        <button type="button" className="soft wide" onClick={() => more(limit + 15)}>
          Show more {title.toLowerCase()}
        </button>
      )}
    </>
  );
}
