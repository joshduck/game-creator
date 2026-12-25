import { autocompletion, type CompletionContext } from "@codemirror/autocomplete";
import { indentLess, indentMore, indentWithTab, redo, undo } from "@codemirror/commands";
import { python } from "@codemirror/lang-python";
import { indentUnit } from "@codemirror/language";
import type { Extension } from "@codemirror/state";
import { keymap } from "@codemirror/view";
import { basicSetup, EditorView } from "codemirror";
import { Code2, IndentDecrease, IndentIncrease, Plus, Redo2, Undo2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { type Owner, sceneFor } from "./rules";

type Suggestion = [string, string];
function linesFor(owner: Owner) {
  const choices: Suggestion[] = [
    ['show_message("Hello!")', "Show words on the screen."],
    ['log("Here!")', "Leave a clue in What happened."],
    ['self.after(2, "ready")', "Send ready to my on_message in two seconds."],
  ];
  switch (sceneFor(owner)) {
    case "Lantern Pass":
      choices.push(
        ["game.stars += 1", "Add one point to the total."],
        ["log(game.stars)", "See how many stars you have."],
        ["player.jump(360)", "Launch the cat. Bigger numbers go higher."],
        ["player.health -= 1", "Take one health away from the player."],
        [
          'level.broadcast("unlock", game.stars)',
          "Broadcast the star count. Game listens for unlock.",
        ],
        ['level.spawn("Star", 112, 130)', "Make a star at x 112 and y 130."],
        ['game.load_level("Moon Bridge")', "Go to the second level."],
      );
      break;
    case "Orbital range":
      choices.push(['level.spawn("Bolt", self.x, self.y)', "Fire a bolt from here."]);
      if (owner === "Target") choices.push(["self.health -= 1", "Lose one health."]);
      break;
    case "Castle road":
      choices.push(
        ["player.swing = 24", "Start a sword swing."],
        ["self.x = player.x", "Line up with the hero."],
      );
      break;
    case "Beacon hill":
      choices.push(
        ['level.broadcast("light", True)', "Switch on all the lights."],
        ["player.x = 260", "Move the cat across the level."],
      );
      break;
    case "Vault":
      choices.push(
        ['self.typed = ""', "Clear what you typed."],
        ["log(self.typed)", "See what the keypad remembers."],
      );
      break;
    case "Lookout":
      choices.push(
        ["self.direction *= -1", "Turn around."],
        ["self.wait = 60", "Wait for one second."],
      );
  }
  if (owner !== "Game")
    choices.push(
      ["self.destroy()", "Remove only this copy."],
      ["self.x += 2", "Move this copy two pixels right."],
    );
  choices.push(["game.finish()", "End this playthrough."]);
  return choices;
}
const events = [
  ["on_start(self)", 'show_message("Ready!")', "Once at the beginning."],
  ["on_tap(self)", 'show_message("Tapped!")', "When you tap this object."],
  ["on_second(self)", 'log("Tick")', "Once every second."],
  ["on_key_press(self, key)", "show_message(key)", "Once when you press a key."],
  [
    "on_collision(self, other)",
    "show_message(other.name)",
    "When another object first touches me.",
  ],
  [
    "on_message(self, message, value)",
    'if message == "ready":\n        show_message("Ready!")',
    "When someone sends me a message.",
  ],
  ["on_update(self)", "pass", "Every step, up to 60 times per second."],
] as const;

const none: Suggestion[] = [];
export function Script({
  tips = none,
  sheet = false,
  source,
  change,
  owner,
  body = false,
  extension,
  initialCursor,
}: {
  source: string;
  change?: (s: string) => void;
  owner: Owner;
  body?: boolean;
  tips?: Suggestion[];
  sheet?: boolean;
  extension?: Extension;
  initialCursor?: number;
}) {
  const ref = useRef<HTMLDivElement>(null),
    editor = useRef<EditorView | null>(null);
  const notify = useRef(change);
  const [menu, choose] = useState<"actions" | "events">();
  const [selected, setSelected] = useState("");
  notify.current = change;
  const editable = !!change;
  // Adding a helper changes suggestions, not the document, cursor or undo history.
  const actions = sheet ? tips : [...tips, ...linesFor(owner)];
  const suggestions = useRef(actions);
  suggestions.current = actions;
  const [position, setPosition] = useState(-1);
  const initial = useRef(source);
  const start = useRef(initialCursor);
  useEffect(() => {
    if (!ref.current) return;
    function suggest(c: CompletionContext) {
      const prefix = c.matchBefore(/[\w.]+/);
      if (!prefix && !c.explicit) return null;
      return {
        from: prefix?.from ?? c.pos,
        options: suggestions.current.map(([label, info]) => ({ label, info, type: "function" })),
      };
    }
    const view = new EditorView({
      parent: ref.current,
      doc: initial.current,
      selection: start.current === undefined ? undefined : { anchor: start.current },
      extensions: [
        basicSetup,
        extension ?? [],
        python(),
        indentUnit.of("    "),
        keymap.of([indentWithTab]),
        autocompletion({ override: [suggest], activateOnTyping: true }),
        EditorView.editable.of(editable),
        EditorView.contentAttributes.of({
          "aria-label": sheet ? "Event Python" : owner + " Python",
          autocorrect: "off",
          autocapitalize: "off",
          spellcheck: "false",
        }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) notify.current?.(update.state.doc.toString());
          if (update.selectionSet || update.docChanged) {
            const { from, to } = update.state.selection.main;
            setPosition(from);
            setSelected(update.state.sliceDoc(from, to));
          }
        }),
      ],
    });
    editor.current = view;
    if (start.current !== undefined)
      view.dispatch({
        effects: EditorView.scrollIntoView(start.current, { y: "start", yMargin: 30 }),
      });
    return () => view.destroy();
  }, [owner, editable, sheet, extension]);
  useEffect(() => {
    const view = editor.current;
    if (view && source !== view.state.doc.toString()) {
      const send = notify.current;
      notify.current = undefined;
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: source } });
      notify.current = send;
    }
  }, [source]);
  function append(snippet: string, event = false) {
    const view = editor.current;
    if (!view) return;
    const { doc, selection } = view.state;
    const row = doc.lineAt(selection.main.head);
    const target = event ? doc.length : row.to;
    const indent = row.text.match(/^ */)?.[0] ?? "";
    const prefix = event
      ? target
        ? "\n\n"
        : ""
      : (row.text.trim() ? "\n" + indent : "") + (row.text.trimEnd().endsWith(":") ? "    " : "");
    const insert = prefix + snippet;
    view.dispatch({
      changes: { from: target, insert },
      selection: { anchor: target + insert.length },
      scrollIntoView: true,
    });
    choose(undefined);
  }
  function replaceNumber(from: number, to: number, value: number) {
    const valueText = String(value);
    editor.current?.dispatch({
      changes: { from, to, insert: valueText },
      selection: { anchor: from, head: from + valueText.length },
    });
  }
  const numbers = Array.from(source.matchAll(/\b\d+(?:\.\d+)?\b/g))
    .filter((m) => m[0].length < 9)
    .slice(0, 8);
  const step = selected.includes(".") ? 0.1 : 1;
  return (
    <div className="script">
      <div ref={ref} className="sourceBox" />
      {editable && (
        <>
          <div className="keys">
            <button
              onMouseDown={sheet ? (e) => e.preventDefault() : undefined}
              type="button"
              title="Insert a line after the cursor"
              aria-expanded={menu === "actions"}
              onClick={() => choose(menu === "actions" ? undefined : "actions")}
            >
              <Plus />
              Line
            </button>
            {!body && (
              <button
                type="button"
                aria-expanded={menu === "events"}
                onClick={() => choose(menu === "events" ? undefined : "events")}
              >
                <Plus />
                Event
              </button>
            )}
            {(
              [
                ["Indent", IndentIncrease, indentMore],
                ["Outdent", IndentDecrease, indentLess],
                ["Undo code", Undo2, undo],
                ["Redo code", Redo2, redo],
              ] as const
            ).map(([label, Icon, fn]) => (
              <button
                onMouseDown={sheet ? (e) => e.preventDefault() : undefined}
                key={label}
                type="button"
                title={label}
                aria-label={label}
                onClick={() => editor.current && fn(editor.current)}
              >
                <Icon />
              </button>
            ))}
          </div>
          {menu && (
            <div className="hints">
              <b>{menu === "actions" ? "Add after the current line" : "Add an event"}</b>
              {menu === "actions"
                ? actions.map(([code, tip]) => (
                    <button
                      onMouseDown={sheet ? (e) => e.preventDefault() : undefined}
                      type="button"
                      key={code}
                      onClick={() => append(code)}
                    >
                      <code>{code}</code>
                      <small>{tip}</small>
                    </button>
                  ))
                : events
                    .filter(
                      ([signature]) =>
                        (owner !== "Game" || !/^on_(collision|tap)/.test(signature)) &&
                        (owner !== "Game" || !signature.startsWith("on_update")),
                    )
                    .map(([signature, example, tip]) => {
                      const used = source.includes("def " + signature.split("(")[0] + "(");
                      return (
                        <button
                          type="button"
                          key={signature}
                          disabled={used}
                          onClick={() => append("def " + signature + ":\n    " + example, true)}
                        >
                          <code>{signature}</code>
                          <small>{used ? "Already in your script" : tip}</small>
                        </button>
                      );
                    })}
            </div>
          )}
          {!sheet && numbers.length > 0 && (
            <div className="numbers">
              <Code2 size={16} /> <small>Change a number</small>
              {numbers.map(({ 0: n, index }) => (
                <button
                  type="button"
                  key={index}
                  aria-pressed={position === index && selected === n}
                  aria-label={
                    "Select " + n + " on line " + source.slice(0, index).split("\n").length
                  }
                  onClick={() =>
                    editor.current?.dispatch({
                      selection: { anchor: index, head: index + n.length },
                      scrollIntoView: true,
                    })
                  }
                >
                  {n}
                </button>
              ))}
              {numbers.some((m) => m.index === position && m[0] === selected) &&
                [-1, 1].map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-label={n === 1 ? "Increase number" : "Decrease number"}
                    onClick={() => {
                      const selection = editor.current?.state.selection.main;
                      if (selection)
                        replaceNumber(
                          selection.from,
                          selection.to,
                          Math.max(0, Number((Number(selected) + step * n).toFixed(4))),
                        );
                    }}
                  >
                    {(n === 1 ? "+" : "−") + step}
                  </button>
                ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
