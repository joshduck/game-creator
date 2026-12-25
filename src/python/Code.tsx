import {
  autocompletion,
  type Completion,
  closeCompletion,
  startCompletion,
} from "@codemirror/autocomplete";
import { indentWithTab } from "@codemirror/commands";
import { python } from "@codemirror/lang-python";
import { indentUnit, syntaxTree } from "@codemirror/language";
import { setDiagnostics } from "@codemirror/lint";
import { keymap, placeholder } from "@codemirror/view";
import { basicSetup, EditorView } from "codemirror";
import { Check, ChevronDown, CircleAlert, Plus, Search } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { partsOf } from "../editor/behaviors";
import type { Game, Level, Scope } from "../editor/model";
import type { Edit } from "../editor/useProject";
import { CodeSearch, type Destination } from "./CodeSearch";
import {
  available,
  eventCode,
  type Member,
  suggestions,
  type Trigger,
  toolbox,
  triggers,
} from "./help";
import { check, inspect } from "./inspect";
import { eventSheet, setting, titles } from "./sheets";
import { quoted, type Slot, slot } from "./strings";
import { useSyntax } from "./syntax";
import "./code.css";

function choose(view: EditorView, target: Slot, value: string) {
  const insert = quoted(value, target.quote) + target.suffix;
  // Leave a finished call ready for the next tool. Stay inside an unfinished argument list.
  const doc = view.state.doc;
  const tail = doc.sliceString(target.to, doc.lineAt(target.to).to);
  const skip = /^\)+[ \t]*$/.test(tail) ? tail.length : 0;
  closeCompletion(view);
  view.dispatch({
    changes: { from: target.from, to: target.to, insert },
    selection: { anchor: target.from + insert.length + skip },
    scrollIntoView: true,
  });
  view.focus();
}

// Put the caret inside the example name so touch users can swap it immediately.
function withPicker(option: Completion): Completion {
  const insert = option.apply;
  if (
    typeof insert !== "string" ||
    !/^(play_sound|load_level|create|spawn|touching|is_pressed|is_key_down)\("/.test(insert)
  )
    return option;
  return {
    ...option,
    apply(view, _option, from, to) {
      view.dispatch({
        changes: { from, to, insert },
        selection: { anchor: from + insert.indexOf('"') + 1 },
        scrollIntoView: true,
      });
    },
  };
}

function Writer({
  behaviours,
  sheet,
  scope,
  game,
  level,
  save,
  active,
  line,
  open,
  match,
}: {
  behaviours?: ReactNode;
  sheet: boolean;
  open: (to: Destination) => void;
  match?: Destination;
  scope: Scope;
  game: Game;
  level: Level;
  save: (v: string) => void;
  active: boolean;
  line: number;
}) {
  const object = game.objects[scope.id];
  const screenOnly =
    object &&
    !level.items.some((i) => i.object === object.id && !i.screen) &&
    (level.items.some((i) => i.object === object.id && i.screen) ||
      ["Label", "Button"].includes(object.behavior));
  const events = available(object).filter(
    (name) =>
      !(screenOnly && (name === "collision" || name === "touch")) &&
      (sheet ? name !== "collision" && name !== "second" : name !== "touch" && name !== "timer"),
  );
  const used = new Set(game.levels.flatMap((l) => l.items.map((i) => i.object)));
  const optionsKey = JSON.stringify({
    events,
    objects: Object.values(game.objects)
      .filter((d) => d.id === scope.id || used.has(d.id) || d.pixels || d.code || d.inGame)
      .map((d) => [d.id, d.name]),
  });
  const example = sheet
    ? ""
    : events.includes("collision")
      ? "Choose + Event, then on_collision to run code when objects touch."
      : "Choose + Event, then on_start to set things up.";
  const scan = useMemo(() => inspect(scope.code), [scope.code]);
  const destinations = useMemo(() => {
    if (!sheet) return [];
    const sent = new Set(
      scan.literals.filter((l) => l.index === 0 && l.method === "broadcast").map((l) => l.value),
    );
    if (!sent.size) return [];
    const targets: Scope[] = (game.scriptVersion ?? 1) >= 6 ? [game, level] : [];
    for (const id of new Set(level.items.map((i) => i.object))) {
      const d = game.objects[id];
      if (d?.code) targets.push(d);
    }
    return targets.flatMap((receiver) => {
      if (scope === receiver) return [];
      const target = inspect(receiver.code);
      const handler = target.handlers.find((h) => h.name === "message");
      if (!handler) return [];
      const messages = [...sent].filter((m) => target.messageNames.has(m));
      if (!messages.length) return [];
      return [
        <button
          key={receiver.id}
          className="messageLink"
          type="button"
          onClick={() => open({ id: receiver.id, line: handler.line })}
        >
          {messages.map((v) => "“" + v + "”").join(", ")} →{" "}
          {receiver === game ? "Game" : receiver === level ? "Level" : receiver.name} · on_message
        </button>,
      ];
    });
  }, [sheet, game, level, scope, scan, open]);
  const warnings = useMemo(() => check(scan, game, object), [scan, game, object]);
  const [place, prompt] = useState<Slot>();
  const [menu, show] = useState<"events" | "methods">();
  const syntax = useSyntax(scope.code, active, scan.syntaxLine);
  const problem = syntax ?? warnings[0];
  const toolbar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!sheet) return;
    const field = toolbar.current?.querySelector<HTMLInputElement>(".methodSearch");
    const find = () => {
      show("methods");
    };
    field?.addEventListener("search-methods", find);
    return () => field?.removeEventListener("search-methods", find);
  }, [sheet]);
  useEffect(() => {
    if (!menu) return;
    if (sheet && menu === "methods") {
      const field = toolbar.current?.querySelector<HTMLInputElement>(".methodSearch");
      field?.focus();
      field?.select();
    }
    function outside(e: Event) {
      if (!toolbar.current?.contains(e.target as Node)) show(undefined);
    }
    function closeMenu(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        show(undefined);
        ref.current?.focus();
      }
    }
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", closeMenu, true);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", closeMenu, true);
    };
  }, [menu, sheet]);
  useEffect(() => {
    if (!active) show(undefined);
  }, [active]);
  const [root, setRoot] = useState("self");
  const [query, search] = useState("");
  const [highlight, highlightTool] = useState("");
  const [cursor, point] = useState(0);
  const right = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!match || match.id !== scope.id) return;
    search("");
    const label = match.member?.label ?? "";
    highlightTool(label);
    setRoot("self");
    show(label ? "methods" : undefined);
    if (label) setTip(match.member?.detail ?? "Tap a tool to insert it.");
    if (right.current) right.current.scrollTop = 0;
  }, [match, scope.id]);
  const el = useRef<HTMLDivElement>(null);
  const ref = useRef<EditorView | null>(null);
  const [tip, setTip] = useState("");
  const initial = useRef({ scope, game, level, save });
  useEffect(() => {
    initial.current = { scope, game, level, save };
  }, [scope, game, level, save]);
  useEffect(() => {
    const { scope } = initial.current;
    if (!el.current) return;
    const completion = autocompletion({
      addToOptions: [
        {
          position: 60,
          render(option) {
            const origin = (option as Member).origin;
            if (!origin) return null;
            const badge = document.createElement("span");
            badge.className = "provider";
            badge.textContent = origin;
            return badge;
          },
        },
      ],
      override: [
        (ctx) => {
          const { game, level, scope } = initial.current;
          const tree = syntaxTree(ctx.state);
          const target = slot(tree, ctx.state.doc.toString(), ctx.pos, game, level, scope);
          if (target)
            return {
              from: target.prefix,
              options: target.menu.options.map(({ name, hint }) => ({
                label: name,
                type: "constant",
                detail: hint,
                apply: (view) => choose(view, target, name),
              })),
            };
          if (["String", "Comment"].includes(tree.resolveInner(ctx.pos, -1).name)) return null;
          const word = ctx.matchBefore(/[A-Za-z_0-9.]+/);
          if (!word && !ctx.explicit) return null;
          const [root, part] = word?.text.split(".") ?? [];
          const before = ctx.state.doc.sliceString(0, ctx.pos);
          return {
            from: part === undefined ? (word?.from ?? ctx.pos) : ctx.pos - part.length,
            options: suggestions(game, level, scope, part !== undefined ? (root ?? "") : "", before)
              .filter((m) => !sheet || !["on_collision", "on_second"].includes(m.label))
              .map(withPicker),
          };
        },
      ],
    });
    const view = new EditorView({
      parent: el.current,
      doc: scope.code,
      extensions: [
        keymap.of([indentWithTab]),
        basicSetup,
        sheet
          ? eventSheet(JSON.parse(optionsKey), () =>
              setTip("Choose the event above to change this line. Write your code underneath."),
            )
          : [],
        indentUnit.of("    "),
        example ? placeholder(example) : [],
        python(),
        completion,
        EditorView.contentAttributes.of({
          "aria-label": "Python script",
          autocorrect: "off",
          autocapitalize: "off",
          spellcheck: "false",
        }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged || update.selectionSet) {
            const source = update.state.doc.toString();
            point(update.state.selection.main.head);
            if (update.docChanged) setTip("");
            if (update.docChanged && source !== initial.current.scope.code)
              initial.current.save(source);
            prompt(
              slot(
                syntaxTree(update.state),
                source,
                update.state.selection.main.head,
                initial.current.game,
                initial.current.level,
                initial.current.scope,
              ),
            );
          }
        }),
      ],
    });
    ref.current = view;
    return () => view.destroy();
  }, [example, sheet, optionsKey]);
  useEffect(() => {
    const view = ref.current;
    if (view && view.state.doc.toString() !== scope.code) {
      const anchor = Math.min(view.state.selection.main.head, scope.code.length);
      view.dispatch({
        filter: false,
        changes: { from: 0, to: view.state.doc.length, insert: scope.code },
        selection: { anchor },
      });
    }
  }, [scope.code]);
  useEffect(() => {
    const view = ref.current;
    if (!view) return;
    const line = problem && view.state.doc.line(Math.min(view.state.doc.lines, problem.line));
    const issue =
      problem && line
        ? [
            {
              from: Math.min(Math.max(problem.from, line.from), Math.max(line.from, line.to - 1)),
              to: line.to,
              severity: syntax ? ("error" as const) : ("warning" as const),
              message: problem.message,
            },
          ]
        : [];
    view.dispatch(setDiagnostics(view.state, issue));
  }, [problem, syntax]);
  useEffect(() => {
    const view = ref.current;
    if (!view || !line) return;
    show(undefined);
    const target = view.state.doc.line(Math.min(line, view.state.doc.lines));
    // Highlight the active line without selecting text that the next tap could overwrite.
    view.dispatch({
      selection: { anchor: target.to },
      effects: EditorView.scrollIntoView(target.from, { y: "center" }),
    });
    if (!sheet) setTip("Go to line " + line + ". Check the highlighted code.");
  }, [line, sheet]);
  function reveal(from: number, message: string, exact = false) {
    const view = ref.current;
    if (!view) return;
    const line = view.state.doc.lineAt(Math.min(from, view.state.doc.length));
    view.dispatch({
      selection: { anchor: exact ? from : line.to },
      effects: EditorView.scrollIntoView(line.from, { y: "center" }),
    });
    setTip(message);
    view.focus();
  }
  function insert(text: string) {
    const view = ref.current;
    if (!view) return;
    view.dispatch(view.state.replaceSelection(text));
    view.focus();
    if (text.endsWith(".")) startCompletion(view);
  }
  function add(text: string) {
    const view = ref.current;
    if (!view) return;
    const body = view.state.doc.toString();
    const name = text.split("(")[0] ?? text;
    const index = scan.handlers.find((h) => "def on_" + h.name === name)?.from ?? -1;
    if (index >= 0) {
      view.dispatch({ selection: { anchor: index }, scrollIntoView: true });
      setTip("That event is already here. Add your new lines inside it.");
    } else {
      const extra = (body ? "\n\n" : "") + text;
      view.dispatch({
        changes: { from: body.length, insert: extra },
        selection: { anchor: body.length + extra.length },
        scrollIntoView: true,
      });
    }
    view.focus();
  }
  function insertTool(text: string, method: boolean) {
    const view = ref.current;
    if (!view) return;
    const cursor = view.state.selection.main;
    const doc = view.state.doc;
    const before = doc.sliceString(0, cursor.from);
    const statement = method && !/^(is_pressed|\w+\.touching)\(/.test(text);
    const code = statement ? text : "log(" + text + ")";
    if (
      text.startsWith("other.") &&
      !/def on_(?:touch|collision)\((?:self,\s*)?other\)/.test(before)
    ) {
      add(
        (sheet
          ? setting("touch") + "def on_touch(self, other):"
          : "def on_collision(self, other):") +
          "\n    " +
          code,
      );
      return;
    }
    if (!doc.toString().trim()) {
      add("def on_start(self):\n    " + code);
      return;
    }
    const line = doc.lineAt(cursor.from);
    if (cursor.empty && /^def\s+on_\w+\(.*\):\s*$/.test(line.text)) {
      view.dispatch({ selection: { anchor: line.to } });
      insert("\n    " + code);
      return;
    }
    if (
      cursor.empty &&
      cursor.from === line.to &&
      line.text.trim() &&
      /^\s+/.test(line.text) &&
      !/[=(,+*/.-]$/.test(line.text.trim())
    ) {
      const spaces = line.text.match(/^\s*/)?.[0] ?? "    ";
      insert("\n" + spaces + (line.text.endsWith(":") ? "    " : "") + code);
    } else insert(text);
  }
  function addEvent(name: Trigger) {
    show(undefined);
    const existing = scan.handlers.find((h) => h.name === name);
    if (existing && name !== "touch" && name !== "timer") {
      reveal(existing.from, triggers[name][1]);
      return;
    }
    if (!sheet) setTip(triggers[name][1]);
    const example =
      setting(name) +
      (sheet && name === "key_press"
        ? 'def on_key_press(self, key):\n    if key == "a":\n        log(key)'
        : eventCode(name));
    const timer = scan.literals.find(
      (l) => l.receiver === "self" && ["after", "every"].includes(l.method) && l.index === 1,
    );
    add(
      name === "message" && timer
        ? example.replace('"hello"', () => JSON.stringify(timer.value))
        : example,
    );
  }
  const defined = new Set(scan.handlers.map((h) => h.name));
  const methods =
    menu === "methods"
      ? [...suggestions(game, level, scope, root, scope.code.slice(0, cursor)), ...toolbox]
      : [];
  if (highlight)
    methods.sort((a, b) => Number(b.label === highlight) - Number(a.label === highlight));
  function insertMember(m: Member, text: string) {
    show(undefined);
    search("");
    insertTool(text, m.type === "function");
    const view = ref.current;
    if (view && text.includes('"')) {
      const end = view.state.selection.main.head;
      const start = view.state.doc.sliceString(0, end).lastIndexOf(text);
      const anchor = start + text.indexOf('"') + 1;
      if (start >= 0 && end - start <= text.length + 1) {
        view.dispatch({ selection: { anchor }, scrollIntoView: true });
        startCompletion(view);
      }
    }

    setTip(m.detail ?? "");
  }
  const terms = query
    .trim()
    .toLowerCase()
    .split(/[ ._()]+/)
    .filter(Boolean);
  const choices = methods.flatMap((m) => {
    const text =
      (toolbox.includes(m) ? "" : root + ".") + (typeof m.apply === "string" ? m.apply : m.label);
    const searchable = [text, m.origin ?? "", m.detail ?? ""].join(" ").toLowerCase();
    return terms.every((t) => searchable.includes(t)) ? [{ m, text }] : [];
  });
  return (
    <>
      <div
        hidden={sheet && menu !== "methods"}
        role="toolbar"
        aria-label="Code tools"
        className="codeTools"
        ref={toolbar}
        onKeyDown={(e) => {
          if (!menu || !["ArrowDown", "ArrowUp", "Enter"].includes(e.key)) return;
          const buttons = Array.from(
            toolbar.current?.querySelectorAll<HTMLButtonElement>(".reference button") ?? [],
          );
          if (!buttons.length) return;
          if (e.key === "Enter") {
            if (e.target instanceof HTMLInputElement) {
              e.preventDefault();
              buttons[0]?.click();
            }
            return;
          }
          if (e.target instanceof HTMLSelectElement) return;
          e.preventDefault();
          const index = buttons.indexOf(e.target as HTMLButtonElement);
          buttons[
            index < 0
              ? e.key === "ArrowDown"
                ? 0
                : buttons.length - 1
              : (index + (e.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length
          ]?.focus();
        }}
      >
        <button
          type="button"
          hidden={sheet}
          className="soft addEvent"
          aria-label="Add event"
          aria-expanded={menu === "events"}
          onClick={() => {
            show(menu === "events" ? undefined : "events");
            search("");
          }}
        >
          <Plus size={17} />
          Event
          <ChevronDown size={16} />
        </button>
        <label className="search">
          <Search size={17} />
          <input
            className="methodSearch"
            type="search"
            value={query}
            aria-label="Search methods"
            placeholder="Search methods"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            onFocus={() => {
              show("methods");
              highlightTool("");
            }}
            onClick={() => show("methods")}
            onChange={(e) => {
              show("methods");
              search(e.target.value);
              highlightTool("");
              if (right.current) right.current.scrollTop = 0;
            }}
          />
        </label>
        {menu && (
          <div className="reference" ref={right} key={menu}>
            {menu === "events" ? (
              <>
                {scan.handlers.length > 0 && <h4>In this script</h4>}
                {scan.handlers.map((h) => {
                  const known = Object.hasOwn(triggers, h.name)
                    ? triggers[h.name as Trigger]
                    : undefined;
                  return (
                    <button
                      key={h.from}
                      type="button"
                      className="lesson written"
                      onClick={() => {
                        show(undefined);
                        reveal(h.from, known?.[1] ?? "Use on_message for messages and timers.");
                      }}
                    >
                      <code>
                        on_{h.name}
                        {h.params}
                      </code>
                      <small>
                        <Check size={16} /> {known?.[0] ?? "Custom function"} · Line {h.line}
                      </small>
                    </button>
                  );
                })}
                <h4>Add an event</h4>
                {events
                  .filter((name) => !defined.has(name) || name === "timer" || name === "touch")
                  .map((name) => (
                    <button
                      key={name}
                      type="button"
                      className="lesson"
                      onClick={() => addEvent(name)}
                    >
                      <code>
                        on_{name}({triggers[name][2]})
                      </code>
                      <strong>{sheet ? titles[name] : triggers[name][0]}</strong>
                      <small>{triggers[name][1]}</small>
                    </button>
                  ))}
              </>
            ) : (
              <>
                <select
                  aria-label="Code tools for"
                  value={root}
                  onChange={(e) => {
                    setRoot(e.target.value);
                    highlightTool("");
                  }}
                >
                  {[
                    "self",
                    ...(object && !screenOnly ? ["other"] : []),
                    "player",
                    "game",
                    "level",
                  ].map((s) => (
                    <option key={s} value={s}>
                      {s} ·{" "}
                      {s === "self"
                        ? scope.name
                        : s === "other"
                          ? "what touched me"
                          : s === "game"
                            ? game.name
                            : s === "level"
                              ? level.name
                              : "who I control"}
                    </option>
                  ))}
                </select>
                {choices.length > 0 && (
                  <h4>
                    Tap to insert
                    {root === "other"
                      ? sheet
                        ? " in on_touch(self, other)"
                        : " in on_collision(self, other)"
                      : ""}
                  </h4>
                )}
                {choices.map(({ m, text }) => (
                  <button
                    type="button"
                    className={m.label === highlight ? "lesson highlight" : "lesson"}
                    key={text}
                    onClick={() => insertMember(m, text)}
                  >
                    <code>{text}</code>
                    {m.origin && <span className="provider">{m.origin}</span>}
                    <small>{m.detail}</small>
                  </button>
                ))}
                {!!query.trim() && (
                  <CodeSearch
                    game={game}
                    level={level}
                    scope={scope}
                    query={query}
                    open={(to) => {
                      show(undefined);
                      search("");
                      if (to.id === scope.id && to.line)
                        reveal(ref.current?.state.doc.line(to.line).from ?? 0, "Line " + to.line);
                      open(to);
                    }}
                  />
                )}
              </>
            )}
          </div>
        )}
      </div>
      {problem ? (
        <button
          type="button"
          aria-live="polite"
          className="note"
          onClick={() => reveal(problem.from, problem.message, true)}
        >
          <CircleAlert size={18} />
          <span>
            <b>Check line {problem.line}</b> · {problem.message}
          </span>
        </button>
      ) : (
        tip && (
          <div className="codeHint" role="status">
            {tip}
          </div>
        )
      )}
      <div className={sheet ? "sheetScroll" : "classicScroll"}>
        {behaviours}
        <div className="source" ref={el} data-empty={!scope.code} />
        {destinations}
        {sheet && (
          <div className="newEventBlock">
            <div className="eventHeader">
              <select
                aria-label="New Event"
                value=""
                onChange={(e) => {
                  if (e.target.value) addEvent(e.target.value as Trigger);
                }}
              >
                <option value="" disabled>
                  New Event…
                </option>
                {events
                  .filter((name) => !defined.has(name) || name === "timer" || name === "touch")
                  .map((name) => (
                    <option key={name} value={name}>
                      {titles[name]}
                    </option>
                  ))}
              </select>
            </div>
            <div className="emptyBody" aria-hidden="true" />
          </div>
        )}
      </div>
      {place && (
        <div className="choiceBar">
          <label>
            Choose {place.menu.kind}
            <select
              aria-label={"Choose " + place.menu.kind}
              value=""
              onChange={(e) => {
                if (ref.current && e.target.value) choose(ref.current, place, e.target.value);
              }}
            >
              <option value="">Pick a name…</option>
              {place.menu.options.map(({ name, hint, id }) => (
                <option key={id ?? name} value={name}>
                  {name} · {hint}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      <div className="codeKeys">
        <button
          type="button"
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => {
            if (ref.current) {
              ref.current.focus();
              startCompletion(ref.current);
            }
          }}
        >
          Suggest
        </button>
        {[
          "    ",
          "self.",
          "other.",
          "game.",
          "player.",
          "level.",
          "(",
          ")",
          ":",
          "=",
          "+",
          "-",
          '"',
          "_",
          ",",
        ].map((s) => (
          <button
            type="button"
            key={s}
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => insert(s)}
          >
            {s.trim() || "Indent"}
          </button>
        ))}
      </div>
    </>
  );
}

export function Code({
  behaviours,
  sheet = false,
  game,
  level,
  target,
  line,
  edit,
  active,
  instance,
  navigate,
}: {
  behaviours?: ReactNode;
  sheet?: boolean;
  navigate: (to: Destination) => void;
  game: Game;
  level: Level;
  target: string;
  line: number;
  edit: Edit;
  active: boolean;
  instance?: string;
}) {
  const [match, focus] = useState<Destination>();
  const scope = game.levels.find((l) => l.id === target) ?? game.objects[target] ?? game;
  const owners = useMemo(() => {
    if (!sheet) return [];
    const ids = new Set(level.items.map((i) => i.object));
    if (game.objects[scope.id]) ids.add(scope.id);
    const objects = Object.values(game.objects)
      .filter((d) => ids.has(d.id))
      .sort((a, b) => a.name.localeCompare(b.name));
    return [game, level, ...objects].map((o) => {
      const builtIn = "behavior" in o ? partsOf(o).length - Number(!!o.scriptedRole) : 0;
      const n = inspect(o.code).handlers.length + Math.max(0, builtIn);
      const kind = o === game ? "Game" : o === level ? "Level" : "Object type";
      return (
        <option key={o.id} value={o.id}>
          {kind} · {o.name} · {n} {n === 1 ? "event" : "events"}
        </option>
      );
    });
  }, [sheet, game, level, scope.id]);
  const count = game.levels.reduce(
    (n, l) => n + l.items.filter((i) => i.object === scope.id).length,
    0,
  );
  return (
    <section className="codeSheet" aria-label="Python">
      <div className="codeBar">
        {sheet ? (
          <select
            className="sheetOwner"
            aria-label="Event sheet"
            value={scope.id}
            onChange={(e) => navigate({ id: e.target.value })}
          >
            {owners}
          </select>
        ) : (
          <>
            <strong className="scriptTitle">
              {game.objects[scope.id]
                ? scope.name
                : (scope.id === game.id ? "Game · " : "Level · ") + scope.name}
            </strong>
            {game.objects[scope.id] && (
              <span>
                {instance ? instance + " · " : ""}
                {!sheet && count > 1 ? "Shared by " + count + " copies" : "Object type"}
              </span>
            )}
          </>
        )}
      </div>
      <Writer
        behaviours={behaviours}
        sheet={sheet}
        key={scope.id}
        match={match}
        open={(to) => {
          focus(to);
          navigate(to);
        }}
        line={line}
        game={game}
        level={level}
        scope={scope}
        active={active}
        save={(value) =>
          edit((g) => {
            const s = g.objects[scope.id] ?? g.levels.find((l) => l.id === scope.id) ?? g;
            if ("behavior" in s && s.code !== value) {
              delete s.contact;
              delete s.reward;
            }
            s.code = value.slice(0, 100000);
          })
        }
      />
    </section>
  );
}
