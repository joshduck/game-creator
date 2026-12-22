import {
  autocompletion,
  type Completion,
  closeCompletion,
  startCompletion,
} from "@codemirror/autocomplete";
import { python } from "@codemirror/lang-python";
import { indentUnit, syntaxTree } from "@codemirror/language";
import { placeholder } from "@codemirror/view";
import { basicSetup, EditorView } from "codemirror";
import { Check, ChevronRight, CircleAlert, Lightbulb, Plus } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { effectsOf, roleOf } from "../editor/behaviors";
import type { Game, Level, Scope } from "../editor/model";
import type { Edit } from "../editor/useProject";
import { CodeSearch, type Destination } from "./CodeSearch";
import {
  available,
  contactCode,
  controls,
  eventCode,
  type Member,
  suggestions,
  type Trigger,
  toolbox,
  triggers,
} from "./help";
import { check, inspect } from "./inspect";
import { quoted, type Slot, slot } from "./strings";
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
    !/^(play_sound|load_level|spawn|touching|is_pressed|\w+_behavior)\("/.test(insert)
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

const recipes = [
  {
    name: "More starting points",
    text: "def on_start():\n    game.score += 10",
    hint: "What happens if you change 10 to 50?",
  },
  {
    name: "Collect a surprise",
    text: 'def on_collect(other):\n    game.score += 5\n    play_sound("win")',
    hint: "Try this on Game. Each pickup now earns five extra points.",
  },
  {
    name: "Points for jumping",
    text: "def on_jump():\n    game.score += 2",
    hint: "Try this on the player. Can you make three jumps worth 15?",
  },
  {
    name: "Send a message",
    text: 'def on_start():\n    self.send("points", 4)\n\ndef on_message(message, value):\n    if message == "points":\n        game.score += value',
    hint: "The message arrives on the next tick.",
  },
  {
    name: "Make a star",
    text: 'def on_tap():\n    level.spawn("Star", 150, 80)',
    hint: "Attach to an object and tap it while playing.",
  },
  {
    name: "Build a collectible",
    needs: "still",
    text: "def on_collision(other):\n    if other is player:\n        game.score += 1\n        self.destroy()",
    hint: "Give a Still object these rules to make your own collectible.",
  },
  {
    name: "Play your own tune",
    text: 'def on_jump():\n    play_sound("win")',
    hint: "Pick a different sound for your jump.",
  },
  {
    name: "A safe moving object",
    needs: "mobile",
    text: 'def on_start():\n    self.add_behavior("Patrol", speed=28, range=40)',
    hint: "Try on a Still object. Change range to move farther.",
  },
  {
    name: "Press Z to fire",
    needs: "player",
    text: 'def on_key_press(key):\n    if key == "action":\n        level.spawn("Rocket", self.x + 18, self.y)',
    hint: "Put this on a player. Give Rocket the Flying object recipe.",
  },
  {
    name: "Flying object",
    needs: "mobile",
    text: "def on_start():\n    self.fly(150, 0, 3)",
    hint: "Use on a Rocket. It travels right for 3 seconds.",
  },
  {
    name: "Timer",
    text: 'def on_start():\n    self.after(3, "alarm")\n\ndef on_alarm():\n    play_sound("win")',
    hint: "Hear the win sound after three seconds.",
  },
];
function Writer({
  scope,
  game,
  level,
  save,
  edit,
  line,
  open,
  match,
}: {
  open: (to: Destination) => void;
  match?: Destination;
  scope: Scope;
  game: Game;
  level: Level;
  save: (v: string, convert: boolean) => void;
  edit: Edit;
  line: number;
}) {
  const object = game.objects[scope.id];
  const screenOnly =
    object &&
    !level.items.some((i) => i.object === object.id && !i.screen) &&
    (level.items.some((i) => i.object === object.id && i.screen) ||
      ["Label", "Button"].includes(object.behavior));
  const events = available(object).filter((name) => !(screenOnly && name === "collision"));
  const scan = useMemo(() => inspect(scope.code), [scope.code]);
  const warnings = useMemo(() => check(scan, game, object), [scan, game, object]);
  const [place, prompt] = useState<Slot>();
  const [tools, show] = useState("Events");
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
    show(label ? "Tools" : "Events");
    if (label) setTip(match.member?.detail ?? "Tap a tool to insert it.");
    if (right.current) right.current.scrollTop = 0;
  }, [match, scope.id]);
  const el = useRef<HTMLDivElement>(null);
  const ref = useRef<EditorView | null>(null);
  const [tip, setTip] = useState(
    scope.code.includes("on_collision")
      ? "self is " + scope.name + ". other is what touched it. Try changing the number."
      : "Pick an event or recipe to add real Python. Tap Run to test.",
  );
  const converting = useRef(false);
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
            options: suggestions(
              game,
              level,
              scope,
              part !== undefined ? (root ?? "") : "",
              before,
            ).map(withPicker),
          };
        },
      ],
    });
    const view = new EditorView({
      parent: el.current,
      doc: scope.code,
      extensions: [
        basicSetup,
        indentUnit.of("    "),
        EditorView.lineWrapping,
        placeholder("Choose an event to get started →"),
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
            if (update.docChanged && source !== initial.current.scope.code)
              initial.current.save(source, converting.current);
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
  }, []);
  useEffect(() => {
    const view = ref.current;
    if (view && view.state.doc.toString() !== scope.code) {
      const anchor = Math.min(view.state.selection.main.head, scope.code.length);
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: scope.code },
        selection: { anchor },
      });
    }
  }, [scope.code]);
  useEffect(() => {
    const view = ref.current;
    if (!view || !line) return;
    show("Events");
    const target = view.state.doc.line(Math.min(line, view.state.doc.lines));
    // Highlight the active line without selecting text that the next tap could overwrite.
    view.dispatch({
      selection: { anchor: target.to },
      effects: EditorView.scrollIntoView(target.from, { y: "center" }),
    });
    setTip("Go to line " + line + ". Check the highlighted code.");
  }, [line]);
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
    const statement = method && !/^(is_pressed|\w+\.(has_behavior|touching))\(/.test(text);
    const code = statement ? text : "log(" + text + ")";
    if (text.startsWith("other.") && !/def on_(collect|collision)\(other\)/.test(before)) {
      add("def on_collision(other):\n    " + code);
      return;
    }
    if (!doc.toString().trim()) {
      add("def on_start():\n    " + code);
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
    const existing = scan.handlers.find((h) => h.name === name);
    if (existing) {
      reveal(existing.from, triggers[name][1]);
      return;
    }
    setTip(triggers[name][1]);
    converting.current =
      name === "collision" && !!object && !["Player", "Explorer"].includes(object.behavior);
    add(name === "collision" && object ? contactCode(object, game) : eventCode(name));
    converting.current = false;
  }
  const defined = new Set(scan.handlers.map((h) => h.name));
  const parts = object ? [roleOf(object), ...effectsOf(object)].filter((x) => x !== "Still") : [];
  const methods =
    tools === "Tools"
      ? [...suggestions(game, level, scope, root, scope.code.slice(0, cursor)), ...toolbox]
      : [];
  if (highlight)
    methods.sort((a, b) => Number(b.label === highlight) - Number(a.label === highlight));
  return (
    <>
      <div className="codeTools">
        <select
          aria-label="Add event"
          value=""
          onChange={(e) => {
            if (e.target.value) addEvent(e.target.value as Trigger);
          }}
        >
          <option value="">＋ Event</option>
          {events.map((name) => (
            <option key={name} value={name}>
              {defined.has(name) ? "✓ " : ""}
              {triggers[name][0]} · on_{name}
            </option>
          ))}
        </select>
        <select
          aria-label="Try a recipe"
          value=""
          onChange={(e) => {
            if (!e.target.value) return;
            const recipe = recipes[Number(e.target.value)];
            if (recipe) {
              const reward = game.rules.reward?.property ?? "score";
              const text = recipe.text.replaceAll("game.score", "game." + reward);
              if (text.includes("game." + reward) && game.props[reward] === undefined)
                edit((g) => {
                  g.props[reward] = 0;
                  if (!g.rules.reward) g.rules.reward = { property: "score", icon: "★" };
                });
              setTip(recipe.hint);
              add(text);
            }
          }}
        >
          <option value="">＋ Recipe</option>
          {recipes.map((r, i) => {
            const trigger = r.text.match(/^def on_(\w+)/)?.[1] as Trigger;
            const compatible =
              events.includes(trigger) &&
              (r.needs !== "mobile" ||
                (!!object && !screenOnly && ["Still", "Patrol"].includes(roleOf(object)))) &&
              (r.needs !== "player" ||
                object?.behavior === "Player" ||
                object?.behavior === "Explorer") &&
              (r.needs !== "still" || object?.behavior === "Still");
            return compatible ? (
              <option key={r.name} value={i}>
                {r.name}
              </option>
            ) : null;
          })}
        </select>
        <span>
          <Lightbulb size={18} />
          {tip}
        </span>
      </div>
      <div className="workshop">
        <div className="notebook">
          {(parts.length > 0 || scan.rules.length > 0) && (
            <div className="ownerTitle">
              {parts.length > 0 && <span>{parts.join(" + ")}</span>}
              {scan.rules.slice(0, 4).map((rule) => (
                <button
                  className="ruleChip"
                  type="button"
                  key={rule.key}
                  onClick={() =>
                    reveal(rule.from, "Python · " + rule.event + " · line " + rule.line)
                  }
                >
                  {rule.part ?? "Behavior"} · line {rule.line}
                </button>
              ))}
              {object && effectsOf(object).length > 0 && !defined.has("collision") && (
                <button type="button" className="soft" onClick={() => addEvent("collision")}>
                  Edit touch in Python
                </button>
              )}
            </div>
          )}
          <div className="source" ref={el} />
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
        </div>
        <div className="reference" ref={right}>
          <div className="referenceHead">
            <input
              type="search"
              placeholder="Search all code"
              aria-label="Search all code"
              value={query}
              onChange={(e) => {
                search(e.target.value);
                if (right.current) right.current.scrollTop = 0;
              }}
            />
            <div className="pair">
              {["Events", "Tools"].map((name) => (
                <button
                  key={name}
                  type="button"
                  className="soft"
                  aria-label={"Show " + name.toLowerCase()}
                  aria-pressed={tools === name}
                  onClick={() => {
                    search("");
                    highlightTool("");
                    show(name);
                    if (right.current) right.current.scrollTop = 0;
                  }}
                >
                  {name}
                  {name === "Events" && warnings.length > 0 && (
                    <span title="Check your script">!</span>
                  )}
                </button>
              ))}
            </div>
          </div>
          {query.trim() ? (
            <CodeSearch
              game={game}
              level={level}
              scope={scope}
              query={query}
              open={(to) => {
                if (to.id === scope.id && to.line)
                  reveal(ref.current?.state.doc.line(to.line).from ?? 0, "Line " + to.line);
                open(to);
              }}
            />
          ) : tools === "Events" ? (
            <>
              {warnings.map((w) => (
                <button
                  className="lesson note"
                  type="button"
                  key={w.from + w.message}
                  onClick={() => reveal(w.from, w.message, true)}
                >
                  <strong>
                    <CircleAlert size={16} /> Check line {w.line}
                  </strong>
                  <small>{w.message}</small>
                </button>
              ))}
              {object && warnings.some((w) => w.touch) && (
                <button
                  type="button"
                  className="wide"
                  onClick={() =>
                    edit((g) => {
                      const d = g.objects[object.id];
                      if (d) d.contact = "Script";
                    })
                  }
                >
                  Use Python only
                </button>
              )}
              <h4>My events · {scan.handlers.length}</h4>
              {!scan.handlers.length && <p>Choose an event below to write your first rule.</p>}
              {scan.handlers.map((h) => {
                const hint = Object.hasOwn(triggers, h.name)
                  ? triggers[h.name as Trigger]
                  : undefined;
                const title = hint?.[0] ?? "Message or timer";
                const tip = hint?.[1] ?? "Runs when this script receives “" + h.name + "”.";
                return (
                  <button
                    type="button"
                    key={h.from}
                    className="lesson written"
                    onClick={() => reveal(h.from, tip)}
                  >
                    <strong>
                      <Check size={16} />
                      {title}
                      <span>Line {h.line}</span>
                    </strong>
                    <code>
                      on_{h.name}
                      {h.params}
                    </code>
                    <small>{tip}</small>
                  </button>
                );
              })}
              <h4>Add an event</h4>
              {events
                .filter((name) => !defined.has(name))
                .map((name) => (
                  <button
                    type="button"
                    key={name}
                    className="lesson"
                    onClick={() => addEvent(name)}
                  >
                    <strong>
                      <Plus size={16} />
                      {triggers[name][0]}
                    </strong>
                    <code>
                      on_{name}({triggers[name][2]})
                    </code>
                    <small>{triggers[name][1]}</small>
                  </button>
                ))}
              {scan.rules.length > 0 && <h4>Behavior calls</h4>}
              {scan.rules.map((r) => (
                <button
                  key={r.key}
                  className="lesson"
                  type="button"
                  onClick={() => reveal(r.from, "Called from " + r.event)}
                >
                  <strong>
                    {r.verb} {r.part ?? "a behavior"}
                    <ChevronRight size={14} />
                  </strong>
                  <small>
                    {r.event} · line {r.line}
                  </small>
                </button>
              ))}
              <p>{controls}</p>
            </>
          ) : (
            <>
              <select
                aria-label="Code tools for"
                value={root}
                onChange={(e) => setRoot(e.target.value)}
              >
                {["self", "other", "player", "game", "level"].map((s) => (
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
              <p>
                Tap to insert at the cursor.{" "}
                {root === "other" ? "Use other inside on_collision or on_collect." : ""}
              </p>
              {methods.map((m) => {
                const text =
                  (toolbox.includes(m) ? "" : root + ".") +
                  (typeof m.apply === "string" ? m.apply : m.label);
                return (
                  <button
                    type="button"
                    className={m.label === highlight ? "lesson highlight" : "lesson"}
                    key={text}
                    onClick={() => {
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
                    }}
                  >
                    {m.origin && <span className="provider">{m.origin}</span>}
                    <code>{text}</code>
                    <small>{m.detail}</small>
                  </button>
                );
              })}
              <p>{controls}</p>
            </>
          )}
        </div>
      </div>
      <div className="codeKeys">
        <button
          type="button"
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
  game,
  level,
  target,
  line,
  edit,
  instance,
  navigate,
}: {
  navigate: (to: Destination) => void;
  game: Game;
  level: Level;
  target: string;
  line: number;
  edit: Edit;
  instance?: string;
}) {
  const [match, focus] = useState<Destination>();
  const scope = game.levels.find((l) => l.id === target) ?? game.objects[target] ?? game;
  const count = game.levels.reduce(
    (n, l) => n + l.items.filter((i) => i.object === scope.id).length,
    0,
  );
  return (
    <section className="codeSheet" aria-label="Python">
      <div className="codeBar">
        <strong className="scriptTitle">
          {game.objects[scope.id]
            ? scope.name
            : (scope.id === game.id ? "Game · " : "Level · ") + scope.name}
        </strong>
        {game.objects[scope.id] && (
          <span>
            {instance ? instance + " · " : ""}
            {count > 1 ? "Shared by " + count + " copies" : "Object type"}
          </span>
        )}
      </div>
      <Writer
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
        edit={edit}
        save={(value, convert) =>
          edit((g) => {
            const s = g.objects[scope.id] ?? g.levels.find((l) => l.id === scope.id) ?? g;
            const d = g.objects[scope.id];
            if (convert && d) d.contact = "Script";
            s.code = value.slice(0, 100000);
          })
        }
      />
    </section>
  );
}
