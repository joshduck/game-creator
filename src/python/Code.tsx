import { autocompletion, startCompletion } from "@codemirror/autocomplete";
import { python } from "@codemirror/lang-python";
import { indentUnit } from "@codemirror/language";
import { placeholder } from "@codemirror/view";
import { basicSetup, EditorView } from "codemirror";
import { Lightbulb, Play, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { effectsOf, roleOf } from "../editor/behaviors";
import type { Game, Level, Scope } from "../editor/model";
import type { Edit } from "../editor/useProject";
import {
  available,
  contactCode,
  controls,
  eventCode,
  suggestions,
  type Trigger,
  toolbox,
  triggers,
} from "./help";
import "./code.css";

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
    name: "A jump bonus",
    text: "def on_jump():\n    game.score += 2",
    hint: "Try this on the player. Can you make three jumps worth 15?",
  },
  {
    name: "Send a message",
    text: 'def on_start():\n    self.send("bonus", 4)\n\ndef on_bonus(amount):\n    game.score += amount',
    hint: "The bonus arrives on the next tick. Try changing the amount.",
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
    hint: "Try jump, hurt and collect in place of win.",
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
  selectOwner,
  edit,
  line,
}: {
  scope: Scope;
  game: Game;
  level: Level;
  save: (v: string) => void;
  selectOwner: (v: string) => void;
  edit: Edit;
  line: number;
}) {
  const object = game.objects[scope.id];
  const screenOnly =
    object &&
    level.items.some((i) => i.object === object.id && i.screen) &&
    !level.items.some((i) => i.object === object.id && !i.screen);
  const events = available(object).filter((name) => !(screenOnly && name === "collision"));
  const scripts = [game, ...game.levels, ...Object.values(game.objects)].filter((o) =>
    o.code.trim(),
  );
  const [tools, show] = useState("Events");
  const [root, setRoot] = useState("self");
  const [query, search] = useState("");
  const el = useRef<HTMLDivElement>(null);
  const ref = useRef<EditorView | null>(null);
  const [tip, setTip] = useState(
    scope.code.includes("on_collision")
      ? "self is " + scope.name + ". other is what touched it. Try changing the number."
      : "Pick an event or recipe to add real Python. Tap Run to test.",
  );
  const initial = useRef({ scope, game, level, save });
  useEffect(() => {
    initial.current = { scope, game, level, save };
  }, [scope, game, level, save]);
  useEffect(() => {
    const { scope, save } = initial.current;
    if (!el.current) return;
    const completion = autocompletion({
      override: [
        (ctx) => {
          const word = ctx.matchBefore(/[A-Za-z_0-9.]+/);
          if (!word && !ctx.explicit) return null;
          const [root, part] = word?.text.split(".") ?? [];
          const before = ctx.state.doc.sliceString(0, ctx.pos);
          const { game, level, scope } = initial.current;
          return {
            from: part === undefined ? (word?.from ?? ctx.pos) : ctx.pos - part.length,
            options: suggestions(
              game,
              level,
              scope,
              part !== undefined ? (root ?? "") : "",
              before,
            ),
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
          if (update.docChanged) save(update.state.doc.toString());
        }),
      ],
    });
    ref.current = view;
    return () => view.destroy();
  }, []);
  useEffect(() => {
    const view = ref.current;
    if (!view || !line) return;
    const target = view.state.doc.line(Math.min(line, view.state.doc.lines));
    view.dispatch({ selection: { anchor: target.from, head: target.to }, scrollIntoView: true });
    setTip("Python stopped at line " + line + ". Check the highlighted code.");
  }, [line]);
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
    const index = body.indexOf(name + "(");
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
    setTip(triggers[name][1]);
    add(name === "collision" && object ? contactCode(object, game) : eventCode(name));
  }
  const parts = object ? [roleOf(object), ...effectsOf(object)].filter((x) => x !== "Still") : [];
  const methods = [...suggestions(game, level, scope, root, scope.code), ...toolbox];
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
          <div className="ownerTitle">
            <strong>{scope.name}</strong> {parts.length > 0 && <span> · {parts.join(" + ")}</span>}
            {object && effectsOf(object).length > 0 && !/def\s+on_collision/.test(scope.code) && (
              <button type="button" className="soft" onClick={() => addEvent("collision")}>
                Edit touch in Python
              </button>
            )}
          </div>
          <div className="source" ref={el} />
          <div className="allScripts">
            <strong>All scripts · {scripts.length}</strong>
            {scripts.length === 0 && <span> Add an event to start your first script.</span>}
            {scripts
              .filter((o) => scope.id !== o.id)
              .map((o) => (
                <button
                  type="button"
                  key={o.id}
                  className="scriptCard"
                  aria-label={"Edit script for " + o.name}
                  onClick={() => selectOwner(o.id)}
                >
                  <strong>{o.name} · Edit</strong>
                  <code>{o.code}</code>
                </button>
              ))}
          </div>
        </div>
        <div className="reference">
          <div className="pair">
            {["Events", "Tools"].map((name) => (
              <button
                key={name}
                type="button"
                className="soft"
                aria-label={"Show " + name.toLowerCase()}
                aria-pressed={tools === name}
                onClick={() => show(name)}
              >
                {name}
              </button>
            ))}
          </div>
          {tools === "Events" ? (
            <>
              <p>Tap a card to add or find its code.</p>
              {events.map((name) => (
                <button type="button" key={name} className="lesson" onClick={() => addEvent(name)}>
                  <strong>{triggers[name][0]}</strong>
                  <code>
                    on_{name}({triggers[name][2]})
                  </code>
                  <small>{triggers[name][1]}</small>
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
              <input
                type="search"
                value={query}
                placeholder="Find a tool"
                onChange={(e) => search(e.target.value)}
              />
              <p>
                Tap to insert at the cursor.{" "}
                {root === "other" ? "Use other inside on_collision or on_collect." : ""}
              </p>
              {methods
                .filter((m) =>
                  (m.label + " " + m.detail).toLowerCase().includes(query.toLowerCase()),
                )
                .map((m) => {
                  const text =
                    (toolbox.includes(m) ? "" : root + ".") +
                    (typeof m.apply === "string" ? m.apply : m.label);
                  return (
                    <button
                      type="button"
                      className="lesson"
                      key={text}
                      onClick={() => {
                        insertTool(text, m.type === "function");
                        setTip(m.detail ?? "");
                      }}
                    >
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
  initial,
  line,
  edit,
  close,
  play,
}: {
  game: Game;
  level: Level;
  initial: string;
  line: number;
  edit: Edit;
  close: () => void;
  play: () => void;
}) {
  const [target, setTarget] = useState(initial);
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    modal.current?.showModal();
  }, []);
  useEffect(() => {
    setTarget(initial);
  }, [initial]);
  const scope = game.levels.find((l) => l.id === target) ?? game.objects[target] ?? game;
  const count = game.levels.reduce(
    (n, l) => n + l.items.filter((i) => i.object === scope.id).length,
    0,
  );
  return (
    <dialog ref={modal} onCancel={close} className="codeSheet" aria-label="Python">
      <div className="codeBar">
        <strong>Python</strong>
        <select
          aria-label="Script owner"
          value={scope.id}
          onChange={(e) => setTarget(e.target.value)}
        >
          <option value={game.id}>Game · {game.name}</option>
          {game.levels.map((l) => (
            <option key={l.id} value={l.id}>
              Level · {l.name}
            </option>
          ))}
          {Object.values(game.objects).map((d) => (
            <option key={d.id} value={d.id}>
              Object · {d.name}
            </option>
          ))}
        </select>
        <span>{count > 1 ? "Shared by " + count + " copies" : ""}</span>
        <div className="grow" />
        <button type="button" onClick={play}>
          <Play size={16} />
          Run
        </button>
        <button type="button" aria-label="Close code" className="soft square" onClick={close}>
          <X />
        </button>
      </div>
      <Writer
        key={scope.id}
        line={target === initial ? line : 0}
        game={game}
        level={level}
        scope={scope}
        selectOwner={setTarget}
        edit={edit}
        save={(value) =>
          edit((g) => {
            const s = g.objects[scope.id] ?? g.levels.find((l) => l.id === scope.id) ?? g;
            const d = g.objects[scope.id];
            if (
              d &&
              !d.code.includes("def on_collision") &&
              value.includes("def on_collision") &&
              value.includes("self.run_behavior(")
            )
              d.contact = "Script";
            s.code = value.slice(0, 100000);
          })
        }
      />
    </dialog>
  );
}
