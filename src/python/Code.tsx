import {
  autocompletion,
  type Completion,
  closeCompletion,
  completionStatus,
  startCompletion,
} from "@codemirror/autocomplete";
import { indentWithTab } from "@codemirror/commands";
import { python } from "@codemirror/lang-python";
import { indentUnit, syntaxTree } from "@codemirror/language";
import { setDiagnostics } from "@codemirror/lint";
import { keymap, placeholder } from "@codemirror/view";
import { basicSetup, EditorView } from "codemirror";
import {
  Check,
  ChevronDown,
  CircleAlert,
  Keyboard,
  Lightbulb,
  Plus,
  Search,
  X,
} from "lucide-react";
import type { ReactNode } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { frameCount } from "../editor/art";
import type { Game, Level, Scope } from "../editor/model";
import { copyName, placedTypes } from "../editor/model";
import type { Edit } from "../editor/useProject";
import { CodeHint } from "./CodeHint";
import { CodeSearch, type Destination } from "./CodeSearch";
import { checkCalls } from "./callCheck";
import { feedback as scriptAdvice } from "./feedback";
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
import { libraryOptions } from "./modules";
import { type ArgumentHint, argumentHint } from "./parameters";
import { EventPicker } from "./SheetAdd";
import { SheetPicker } from "./SheetPicker";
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
  if (option.type === "variable")
    return {
      ...option,
      apply(view, _option, from, to) {
        const { doc } = view.state;
        const before = doc.sliceString(doc.lineAt(from).from, from).trimEnd();
        const after = doc.sliceString(to, doc.lineAt(to).to);
        const standalone =
          /(?:[=<>!,(:]|\b(?:is(?: not)?|return|in|as|not))$/.test(before) ||
          /^\s*[,):=\]]/.test(after);
        const dot = after.startsWith(".");
        const insert = option.label + (standalone || dot ? "" : ".");
        view.dispatch({
          changes: { from, to, insert },
          selection: { anchor: from + insert.length + Number(dot) },
          scrollIntoView: true,
        });
        if (!standalone || dot) startCompletion(view);
      },
    };
  const insert = option.apply;
  if (
    typeof insert !== "string" ||
    !/^(play_sound|load_level|draw_tile|create|get_object|get_objects|spawn|touching|is_pressed|is_key_down)\("/.test(
      insert,
    )
  )
    return option.type === "function" && typeof insert === "string" && insert.includes("(")
      ? {
          ...option,
          apply(view, _option, from, to) {
            view.dispatch({
              changes: { from, to, insert },
              selection: { anchor: from + insert.indexOf("(") + 1 },
              scrollIntoView: true,
            });
          },
        }
      : option;
  return {
    ...option,
    apply(view, _option, from, to) {
      view.dispatch({
        changes: { from, to, insert },
        selection: { anchor: from + insert.indexOf('"') + 1 },
        scrollIntoView: true,
      });
      startCompletion(view);
    },
  };
}

function Writer({
  picker,
  close,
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
  close?: () => void;
  behaviours?: { blocks: ReactNode; picker: ReactNode };
  sheet: boolean;
  picker?: ReactNode;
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
  const screenOnly = useMemo(
    () =>
      object &&
      !level.items.some((i) => i.object === object.id && !i.screen) &&
      (level.items.some((i) => i.object === object.id && i.screen) ||
        ["Label", "Button"].includes(object.behavior)),
    [object, level.items],
  );
  const events = useMemo(
    () =>
      available(object).filter(
        (name) =>
          !(screenOnly && (name === "collision" || name === "touch" || name === "touch_wall")) &&
          (sheet
            ? !["collision", "second", "key_press", "key_release", "edge"].includes(name)
            : name !== "touch" && name !== "timer"),
      ),
    [object, screenOnly, sheet],
  );
  const used = useMemo(() => placedTypes(game.levels), [game.levels]);
  const optionsKey = useMemo(
    () =>
      JSON.stringify({
        events,
        objects: Object.values(game.objects)
          .filter((d) => d.id === scope.id || used.has(d.id) || d.pixels || d.code || d.inGame)
          .map((d) => [d.id, d.name]),
      }),
    [events, game.objects, scope.id, used],
  );
  const example = sheet
    ? ""
    : events.includes("collision")
      ? "Choose + Event, then on_collision to run code when objects touch."
      : "Choose + Event, then on_start to set things up.";
  const scan = useMemo(() => inspect(scope.code), [scope.code]);
  const destinations = useMemo(() => {
    if (!sheet) return [];
    const sent = new Set(
      scan.literals
        .filter((l) => l.index === 0 && ["broadcast", "broadcast_message"].includes(l.method))
        .map((l) => l.value),
    );
    if (!sent.size && !scan.handlers.some((h) => h.name === "message")) return [];
    const targets: Scope[] = [
      game,
      ...game.levels,
      ...Object.values(game.objects).filter((d) => d.inGame || used.has(d.id)),
    ];
    const receives = scan.handlers.some((h) => h.name === "message");
    return targets.flatMap((target) => {
      if (!target.code) return [];
      const remote = target === scope ? scan : inspect(target.code);
      const name = target === game ? "Game" : target.name;
      const link = (label: string, line: number) => (
        <button
          key={target.id + line + label}
          className="messageLink"
          type="button"
          onClick={() => open({ id: target.id, line })}
        >
          {label}
        </button>
      );
      const links = [];
      for (const handler of remote.handlers.filter((h) => h.name === "message")) {
        const names = inspect(target.code.slice(handler.from, handler.to)).messageNames;
        const matches = [...sent].filter((m) => !names.size || names.has(m));
        if (matches.length)
          links.push(
            link(
              matches.map((v) => "“" + v + "”").join(", ") + " → " + name + " · on_message",
              handler.line,
            ),
          );
      }
      if (receives)
        for (const l of remote.literals) {
          if (
            l.index === 0 &&
            ["broadcast", "broadcast_message"].includes(l.method) &&
            (!scan.messageNames.size || scan.messageNames.has(l.value))
          )
            links.push(link("“" + l.value + "” sent by " + name + " · line " + l.line, l.line));
        }
      return links;
    });
  }, [sheet, game, scope, scan, open, used]);
  const frames = object && frameCount(object);
  const calls = useMemo(
    () =>
      sheet
        ? checkCalls(
            scan,
            scope.code,
            frames,
            object ? "object" : scope === game ? "game" : "level",
            fieldTypes(game, level, scope),
          )
        : [],
    [scan, scope, sheet, frames, game, level, object],
  );
  const warnings = useMemo(
    () =>
      [
        ...check(scan, game, object),
        ...calls,
        ...(sheet ? scriptAdvice(scan, game, level, scope) : []),
      ].sort((a, b) => a.from - b.from),
    [scan, game, object, calls, sheet, level, scope],
  );
  const [keys, setKeys] = useState(false);
  const [menu, show] = useState<"events" | "methods">();
  const syntax = useSyntax(scope.code, active, scan.syntaxLine);
  const [cursor, point] = useState(0);
  const currentLine = warnings.length > 1 ? scope.code.slice(0, cursor).split("\n").length : 0;
  const problem = syntax ?? warnings.find((w) => w.line === currentLine) ?? warnings[0];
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
  const [hint, setHint] = useState<ArgumentHint>();
  const [tip, setTip] = useState("");
  const here = useMemo(() => placedTypes([level]), [level]);
  const initial = useRef({ scope, game, level, save, here, used });
  const currentProblem = useRef(problem);
  useEffect(() => {
    currentProblem.current = problem;
    initial.current = { scope, game, level, save, here, used };
  }, [scope, game, level, save, here, used, problem]);
  const suggestName = useCallback((view: EditorView) => {
    const { game, level, scope } = initial.current;
    const { state } = view;
    const cursor = state.selection.main;
    if (!cursor.empty || completionStatus(state)) return;
    const target = slot(syntaxTree(state), state.doc.toString(), cursor.head, game, level, scope);
    if (target && cursor.head >= target.from && cursor.head <= target.to) startCompletion(view);
  }, []);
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
              // Tapping a name or asking for suggestions replaces the whole
              // argument. Only filter by a prefix when typing a new name.
              from: ctx.explicit ? ctx.pos : target.prefix,
              options: target.menu.options.map(({ name, hint, id }) => {
                // Show the learner’s own objects before the full library.
                const type = target.menu.kind === "object" && id ? game.objects[id] : undefined;
                const local = type && initial.current.here.has(type.id);
                const inGame =
                  type &&
                  (type.inGame || type.code || type.pixels || initial.current.used.has(type.id));
                return {
                  label: name,
                  type: "constant",
                  boost: local ? 8 : inGame ? 4 : 0,
                  detail: local
                    ? "In this level"
                    : inGame
                      ? "In this game"
                      : type
                        ? "Library"
                        : hint,
                  apply: (view) => choose(view, target, name),
                };
              }),
            };
          // Repairs, like name changes, are confirmed in the editor, never in the hint.
          const repair = currentProblem.current;
          if (
            ctx.explicit &&
            repair &&
            "fix" in repair &&
            typeof repair.fix === "string" &&
            "to" in repair &&
            typeof repair.to === "number" &&
            ctx.pos === repair.from &&
            ctx.state.doc.toString() === scope.code
          ) {
            const { from, to, fix } = repair;
            return {
              from,
              to,
              filter: false,
              options: [{ label: "Use " + fix, apply: fix }],
            };
          }
          if (["String", "Comment"].includes(tree.resolveInner(ctx.pos, -1).name)) return null;
          const word = ctx.matchBefore(/[A-Za-z_0-9.]+/);
          if (!word && !ctx.explicit) return null;
          const pieces = word?.text.split(".") ?? [];
          if (pieces.length > 3) return null;
          const root = pieces.slice(0, -1).join("."),
            part = pieces.length > 1 ? pieces.at(-1) : undefined;
          const before = ctx.state.doc.sliceString(0, ctx.pos);
          const receiver = part === undefined ? "" : (root ?? "");
          const modules = libraryOptions(
            tree,
            ctx.state.doc.toString(),
            receiver,
            ctx.pos,
            fieldTypes(game, level, scope),
          );
          const importing = /^\s*(?:from|import)\s+/.test(
            before.slice(before.lastIndexOf("\n") + 1),
          );
          return {
            from: part === undefined ? (word?.from ?? ctx.pos) : ctx.pos - part.length,
            options: importing
              ? modules
              : [
                  ...suggestions(game, level, scope, receiver, before, sheet)
                    .filter((m) => !sheet || !["on_collision", "on_second"].includes(m.label))
                    .map(withPicker),
                  ...modules,
                ],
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
        EditorView.domEventHandlers({
          click(event, view) {
            if (event.target instanceof Element && event.target.closest(".cm-line"))
              requestAnimationFrame(() => {
                if (ref.current === view && view.hasFocus) suggestName(view);
              });
          },
        }),
        EditorView.contentAttributes.of({
          "aria-label": "Python script",
          autocorrect: "off",
          autocapitalize: "off",
          spellcheck: "false",
        }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged || update.selectionSet) {
            const source = update.state.doc.toString();
            const pos = update.state.selection.main.head;
            point(pos);
            // Touch WebKit can deliver the caret change after the tap.
            if (
              update.selectionSet &&
              update.transactions.some((t) => t.isUserEvent("select.pointer"))
            ) {
              queueMicrotask(() => {
                if (ref.current === update.view && update.view.hasFocus) suggestName(update.view);
              });
            }
            if (sheet) {
              const { game, level, scope } = initial.current;
              setHint(
                argumentHint(
                  syntaxTree(update.state),
                  source,
                  pos,
                  (root, name) => {
                    const member = suggestions(
                      game,
                      level,
                      scope,
                      root,
                      source.slice(0, pos),
                      true,
                    ).find((m) => m.type === "function" && m.label === name);
                    return typeof member?.apply === "string" ? member.apply : undefined;
                  },
                  fieldTypes(game, level, scope),
                ),
              );
            }
            if (update.docChanged) setTip("");
            if (update.docChanged && source !== initial.current.scope.code)
              initial.current.save(source);
          }
        }),
      ],
    });
    ref.current = view;
    return () => view.destroy();
  }, [example, sheet, optionsKey, suggestName]);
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
    const issue = (syntax ? [syntax] : warnings).map((warning) => {
      const line = view.state.doc.line(Math.min(view.state.doc.lines, warning.line));
      const from = Math.min(Math.max(warning.from, line.from), Math.max(line.from, line.to - 1));
      const end = "to" in warning && typeof warning.to === "number" ? warning.to : line.to;
      return {
        from,
        to: Math.min(line.to, Math.max(from + 1, end)),
        severity: syntax ? ("error" as const) : ("warning" as const),
        message: warning.message,
      };
    });
    // A background check should never pull a scrolled sheet back to the caret.
    view.dispatch({
      ...setDiagnostics(view.state, issue),
      scrollIntoView: !sheet && !!problem && view.hasFocus,
    });
  }, [problem, syntax, sheet, warnings]);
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
    if (exact) {
      // WebKit finishes moving focus and the caret at the end of the tap.
      requestAnimationFrame(() => {
        if (ref.current !== view || !view.hasFocus || view.state.selection.main.head !== from)
          return;
        if (currentProblem.current && "fix" in currentProblem.current && currentProblem.current.fix)
          startCompletion(view);
        else suggestName(view);
      });
    }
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
    if (!sheet && index >= 0) {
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
    if (!sheet && existing && name !== "touch" && name !== "timer") {
      reveal(existing.from, triggers[name][1]);
      return;
    }
    if (!sheet) setTip(triggers[name][1]);
    const example =
      setting(name) +
      (sheet && object
        ? eventCode(name)
            .replace("self.name", "self.type_name")
            .replace("other.name", "other.type_name")
        : eventCode(name));
    const timer = scan.literals.find(
      (l) => l.receiver === "self" && ["after", "every"].includes(l.method) && l.index === 1,
    );
    const named = scan.literals.find((l) => l.method === "start_timer" && l.index === 0);
    add(
      name === "timer" && named
        ? example.replace('"reload"', () => JSON.stringify(named.value))
        : name === "message" && timer
          ? example.replace('"hello"', () => JSON.stringify(timer.value))
          : example,
    );
  }
  const defined = new Set(scan.handlers.map((h) => h.name));
  const methods =
    menu === "methods"
      ? [...suggestions(game, level, scope, root, scope.code.slice(0, cursor), sheet), ...toolbox]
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
    const searchable = [text, m.displayLabel, m.origin ?? "", m.detail ?? ""]
      .join(" ")
      .toLowerCase();
    return terms.every((t) => searchable.includes(t)) ? [{ m, text }] : [];
  });
  const messages = (
    <>
      {hint && (
        <div className="argumentHint" role="status">
          <code>
            {hint.name}(
            {hint.params.map((param, i) => (
              <span key={param}>
                {i > 0 && ", "}
                {i === hint.index ? <mark>{param}</mark> : param}
              </span>
            ))}
            )
          </code>
          <div>{hint.tip}</div>
          {hint.example && (
            <small>
              Try <code>{hint.example}</code>
            </small>
          )}
        </div>
      )}
      {problem ? (
        <button
          type="button"
          aria-live="polite"
          className="note"
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => reveal(problem.from, problem.message, true)}
        >
          <CircleAlert size={18} />
          <span>
            <b>Check line {problem.line}</b> · {problem.message}
          </span>
        </button>
      ) : (
        !hint &&
        tip && (
          <div className="codeHint" role="status">
            {tip}
          </div>
        )
      )}
    </>
  );
  const suggest = (
    <button
      type="button"
      className="suggest"
      aria-label="Suggest"
      title="Suggest Python"
      onPointerDown={(e) => e.preventDefault()}
      onClick={() => {
        if (ref.current) {
          ref.current.focus();
          if (completionStatus(ref.current.state) !== "active") startCompletion(ref.current);
        }
      }}
    >
      {sheet && <Lightbulb size={17} />}
      <span>Suggest</span>
    </button>
  );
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
                  .filter(
                    (name) => sheet || !defined.has(name) || name === "timer" || name === "touch",
                  )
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
                    <code>
                      {m.displayLabel
                        ? (toolbox.includes(m) ? "" : root + ".") + m.displayLabel
                        : text}
                    </code>
                    {m.displayLabel && !text.endsWith("()") && <small>Try {text}</small>}
                    {m.origin && <span className="provider">{m.origin}</span>}
                    <small>{m.detail}</small>
                  </button>
                ))}
                {!!query.trim() && (
                  <CodeSearch
                    sheet={sheet}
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
      <div className={sheet ? "sheetScroll" : "classicScroll"}>
        {sheet && (
          <div className="codeBar">
            {picker}
            {suggest}
            <button
              type="button"
              className="keysToggle"
              title="Extra keys"
              aria-label="Extra keys"
              aria-pressed={keys}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => setKeys(!keys)}
            >
              <Keyboard size={20} />
            </button>
            {close && (
              <button
                type="button"
                className="plain square"
                aria-label="Close editor"
                title="Back to map"
                onClick={close}
              >
                <X size={20} />
              </button>
            )}
          </div>
        )}
        {behaviours?.blocks}
        <div
          className="source"
          ref={el}
          hidden={sheet && !scope.code.trim()}
          data-empty={!scope.code.trim()}
        />
        {destinations}
        {sheet && (
          <div className="newEventBlock">
            {behaviours?.picker}
            <EventPicker events={events} choose={addEvent} />
          </div>
        )}
      </div>
      {!sheet
        ? messages
        : (problem || hint || tip) && (
            <CodeHint
              warning={!!problem}
              key={JSON.stringify([problem?.line, problem?.message, hint?.name, hint?.index, tip])}
            >
              {messages}
            </CodeHint>
          )}
      {(!sheet || keys) && (
        <div className="codeKeys">
          {sheet ? (
            <button
              type="button"
              aria-label="Hide extra keys"
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => setKeys(false)}
            >
              <X size={18} />
            </button>
          ) : (
            suggest
          )}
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
      )}
    </>
  );
}

function fieldTypes(game: Game, level: Level, scope: Scope) {
  const types = new Map<string, string>();
  for (const [root, owner] of Object.entries({ game, level, self: scope })) {
    for (const [key, value] of Object.entries(owner.props)) {
      if (typeof value !== "string") continue;
      const kind = owner.propertySettings?.[key]?.kind;
      if (kind !== "reference")
        types.set(root + "." + key, kind === "list" || kind === "dictionary" ? kind : "text");
    }
    types.set(root + ".name", "text");
  }
  for (const key of ["self.type_name", "self.instance_name", "key", "message", "timer"])
    types.set(key, "text");
  return types;
}
export function Code({
  close,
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
  close?: () => void;
  behaviours?: { blocks: ReactNode; picker: ReactNode };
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
  const item = level.items.find((i) => i.id === target);
  const def = item && game.objects[item.object];
  const scope =
    item && def
      ? { ...def, code: item.script ?? "", props: { ...def.props, ...item.props } }
      : (game.levels.find((l) => l.id === target) ?? game.objects[target] ?? game);
  const owners = useMemo(() => {
    if (!sheet) return [];
    const ids = new Set(level.items.map((i) => i.object));
    if (game.objects[scope.id]) ids.add(scope.id);
    const objects = Object.values(game.objects)
      .filter((d) => ids.has(d.id))
      .sort((a, b) => a.name.localeCompare(b.name));
    return [
      game,
      level,
      ...objects,
      ...level.items.flatMap((i) => {
        const d = game.objects[i.object];
        return d &&
          (d.instanceCode ?? d.behavior === "Button") &&
          (i.script?.trim() || i.id === target)
          ? [{ ...d, id: i.id, name: copyName(i, d), code: i.script ?? "", local: true }]
          : [];
      }),
    ];
  }, [sheet, game, level, scope.id, target]);
  const count = sheet
    ? 0
    : game.levels.reduce((n, l) => n + l.items.filter((i) => i.object === scope.id).length, 0);
  return (
    <section className="codeSheet" aria-label="Python">
      {!sheet && (
        <div className="codeBar">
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
        </div>
      )}
      <Writer
        close={close}
        picker={
          sheet && (
            <SheetPicker
              current={owners.find((o) => o.id === target) ?? scope}
              owners={owners}
              choose={(id) => navigate({ id })}
            />
          )
        }
        behaviours={behaviours}
        sheet={sheet}
        key={target}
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
            if (item) {
              const dest = g.levels
                .find((l) => l.id === level.id)
                ?.items.find((i) => i.id === target);
              if (dest) dest.script = value.slice(0, 100000);
              return;
            }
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
