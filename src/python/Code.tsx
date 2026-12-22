import { autocompletion, startCompletion } from "@codemirror/autocomplete";
import { python } from "@codemirror/lang-python";
import { basicSetup, EditorView } from "codemirror";
import { Lightbulb, Play, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Game, Level, Scope } from "../editor/model";
import type { Edit } from "../editor/useProject";
import "./code.css";

const events = ["start", "jump", "collect", "collision", "hurt", "tap", "update", "bonus"];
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
    text: 'def on_collision(other):\n    if other.name == "Cat":\n        game.score += 1\n        self.destroy()',
    hint: "Give a Still object these rules to make your own collectible.",
  },
  {
    name: "Play your own tune",
    text: 'def on_jump():\n    play_sound("win")',
    hint: "Try jump, hurt and collect in place of win.",
  },
];
function Writer({
  scope,
  game,
  level,
  save,
  line,
}: {
  scope: Scope;
  game: Game;
  level: Level;
  save: (v: string) => void;
  line: number;
}) {
  const el = useRef<HTMLDivElement>(null);
  const ref = useRef<EditorView | null>(null);
  const [tip, setTip] = useState(
    scope.code.includes("on_collision")
      ? "self is " + scope.name + ". other is what touched it. Try changing the number."
      : "Try a recipe. Then change one number and see what happens.",
  );
  const initial = useRef({ scope, game, level, save });
  useEffect(() => {
    const { scope, game, level, save } = initial.current;
    if (!el.current) return;
    const self = game.objects[scope.id];
    const player = level.items
      .map((i) => game.objects[i.object])
      .find((d) => d?.behavior === "Player" || d?.behavior === "Explorer");
    const options: Record<string, string[]> = {
      self: [
        ...Object.keys(scope.props),
        "send",
        "play_sound",
        ...(self ? ["x", "y", "destroy"] : []),
        ...(self?.behavior === "Player" ? ["jump"] : []),
      ],
      game: [...Object.keys(game.props), "send", "load_level", "broadcast"],
      level: [...Object.keys(level.props), "send", "restart", "spawn", "broadcast"],
      player: player
        ? [
            ...Object.keys(player.props),
            "send",
            "x",
            "y",
            ...(player.behavior === "Player" ? ["jump"] : []),
          ]
        : [],
    };
    const completion = autocompletion({
      override: [
        (ctx) => {
          const word = ctx.matchBefore(/[A-Za-z_0-9.]+/);
          if (!word && !ctx.explicit) return null;
          const [root, part] = word?.text.split(".") ?? [];
          const choices =
            root && part !== undefined
              ? (options[root] ?? [])
              : [
                  ...Object.keys(options),
                  "def",
                  "if",
                  "else",
                  "play_sound",
                  ...events.map((e) => "on_" + e),
                ];
          return {
            from: part === undefined ? (word?.from ?? ctx.pos) : ctx.pos - part.length,
            options: choices.map((label) => ({ label })),
          };
        },
      ],
    });
    const view = new EditorView({
      parent: el.current,
      doc: scope.code,
      extensions: [
        basicSetup,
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
  return (
    <>
      <div className="codeTools">
        <select
          aria-label="Add event"
          value=""
          onChange={(e) => {
            const name = e.target.value;
            if (name)
              add(
                `def on_${name}(${["collect", "collision"].includes(name) ? "other" : name === "bonus" ? "amount" : ""}):\n    pass`,
              );
          }}
        >
          <option value="">＋ Event</option>
          {events.map((name) => (
            <option key={name} value={name}>
              on_{name}
            </option>
          ))}
        </select>
        <select
          aria-label="Try a recipe"
          value=""
          onChange={(e) => {
            const recipe = recipes[Number(e.target.value)];
            if (recipe) {
              setTip(recipe.hint);
              add(recipe.text);
            }
          }}
        >
          <option value="">＋ Recipe</option>
          {recipes.map((r, i) => (
            <option key={r.name} value={i}>
              {r.name}
            </option>
          ))}
        </select>
        <span>
          <Lightbulb size={18} />
          {tip}
        </span>
      </div>
      <div className="source" ref={el} />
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
        {["    ", "self.", "game.", "level.", "(", ")", ":", "=", "+", "-", '"', "_", ","].map(
          (s) => (
            <button
              type="button"
              key={s}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => insert(s)}
            >
              {s.trim() || "Indent"}
            </button>
          ),
        )}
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
  }, [initial, line]);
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
          <option value={level.id}>Level · {level.name}</option>
          {Object.values(game.objects).map((d) => (
            <option key={d.id} value={d.id}>
              Object · {d.name}
            </option>
          ))}
        </select>
        <span>{count > 0 ? "Shared by " + count + " copies" : ""}</span>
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
        save={(value) =>
          edit((g) => {
            const s = g.objects[scope.id] ?? g.levels.find((l) => l.id === scope.id) ?? g;
            s.code = value.slice(0, 100000);
          })
        }
      />
    </dialog>
  );
}
