import { EditorState, StateField, type Text } from "@codemirror/state";
import { Decoration, EditorView, WidgetType } from "@codemirror/view";
import { inspect } from "./inspect";
import { type Trigger, triggers } from "./triggers";

type Options = { events: Trigger[]; objects: [string, string][] };
type Entry = { from: number; def: number; end: number; to: number; name: Trigger; value: string };
export function setting(name: Trigger, value?: string) {
  if (name === "touch") return "@touch(" + JSON.stringify(value ?? "*") + ")\n";
  if (name === "every") return "@timer(" + (value ?? "1") + ")\n";
  return "";
}
export const titles: Record<Trigger, string> = {
  start: "Start",
  touch: "Touches",
  collision: "Touches",
  timer: "Timer ends",
  every: "Repeat every",
  touch_wall: "Touches wall",
  land: "Lands",
  key_down: "Key down",
  key_up: "Key up",
  key_pressed: "Key held",
  tap: "Tapped",
  key_press: "Key pressed",
  key_release: "Key released",
  message: "Message received",
  second: "Every second",
  screen_tap: "Screen tapped",
  edge: "Reached edge",
  jump: "Jumped",
  update: "Always",
};

function entries(doc: Text) {
  const code = doc.toString();
  const result: Entry[] = [];
  for (const h of inspect(code).handlers) {
    if (!Object.hasOwn(triggers, h.name)) continue;
    const name = h.name as Trigger;
    const repeating = name === "every" || (name === "timer" && h.params === "(self)");
    const line = doc.lineAt(h.from);
    if (!line.text.startsWith("def on_" + name + h.params + ":")) continue;
    const params = h.params.match(/\w+/g) ?? [];
    if (
      params[0] !== "self" ||
      params.length !== (repeating ? 1 : triggers[name][2].split(", ").length)
    )
      continue;
    let from = h.from,
      value = "";
    if (h.decorator) {
      const previous = doc.line(line.number - 1);
      if (previous.text !== h.decorator) continue;
      try {
        if (name === "touch" && /^@touch\(".*"\)$/.test(h.decorator))
          value = JSON.parse(h.decorator.slice(7, -1));
        else if (repeating && /^@timer\(\d+(?:\.\d+)?\)$/.test(h.decorator))
          value = h.decorator.slice(7, -1);
        else continue;
      } catch {
        continue;
      }
      from = previous.from;
    }
    result.push({
      name,
      from,
      def: h.from,
      end: h.from + ("def on_" + name + h.params + ":").length,
      to: h.to,
      value,
    });
  }
  return result;
}

function select(
  label: string,
  items: [string, string][],
  selected: string,
  change: (v: string) => void,
) {
  const el = document.createElement("select");
  el.setAttribute("aria-label", label);
  for (const [id, title] of items) el.add(new Option(title, id));
  el.value = selected;
  el.onchange = () => change(el.value);
  return el;
}

class EventRow extends WidgetType {
  constructor(
    readonly row: Entry,
    readonly config: Options,
  ) {
    super();
  }
  get estimatedHeight() {
    return 58;
  }
  toDOM(view: EditorView) {
    const { row, config } = this;
    const root = document.createElement("div");
    root.className = "eventHeader";
    root.contentEditable = "false";
    const replace = (to: number, insert: string) => {
      view.dispatch({
        changes: { from: row.from, to, insert },
        filter: false,
        selection: { anchor: row.from + insert.length },
      });
    };
    const choices = config.events.filter((t) => !(row.name === "collision" && t === "touch"));
    if (!choices.includes(row.name)) choices.unshift(row.name);
    root.append(
      select(
        "Event",
        choices.map((t) => [t, titles[t]]),
        row.name,
        (v) => {
          const name = v as Trigger;
          replace(row.end, setting(name) + "def on_" + name + "(" + triggers[name][2] + "):");
        },
      ),
    );
    if (row.name === "touch" || row.name === "collision") {
      const options: [string, string][] = [
        ["*", "Any object"],
        ["@player", "Player"],
        ...config.objects,
      ];
      if (row.value && !options.some(([id]) => id === row.value))
        options.push([row.value, "Missing object"]);
      root.append(
        select("Touched object", options, row.value || "*", (v) =>
          replace(
            row.end,
            setting("touch", v) +
              view.state.doc.sliceString(row.def, row.end).replace("on_collision", "on_touch"),
          ),
        ),
      );
    }
    if (row.name === "every" || (row.name === "timer" && row.value)) {
      const seconds = document.createElement("input");
      seconds.type = "number";
      seconds.inputMode = "decimal";
      seconds.min = "0.01";
      seconds.max = "86400";
      seconds.step = "any";
      seconds.value = row.value || "1";
      seconds.setAttribute("aria-label", "Timer seconds");
      seconds.onchange = () => {
        if (!seconds.value || !seconds.checkValidity()) {
          seconds.value = row.value || "1";
          return;
        }
        replace(row.def, setting("every", String(seconds.valueAsNumber)));
      };
      root.append(seconds, document.createTextNode("seconds"));
    }
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "removeEvent";
    remove.textContent = "Delete";
    remove.setAttribute("aria-label", "Delete on_" + row.name);
    remove.onclick = () => {
      if (!confirm("Delete this event and its Python?")) return;
      const end = view.state.doc.lineAt(Math.max(row.end, row.to - 1)).to;
      const suffix = view.state.doc.sliceString(end).match(/^\n{1,2}/)?.[0] ?? "";
      replace(end + suffix.length, "");
    };
    root.append(remove);
    return root;
  }
}

export function eventSheet(config: Options, locked: () => void) {
  const build = (state: EditorState) => {
    const rows = entries(state.doc);

    const decorations = Decoration.set(
      rows.map((r) => {
        const widget = new EventRow(r, config);
        return r.from === r.def
          ? Decoration.widget({ widget, block: true, side: -1 }).range(r.from)
          : Decoration.replace({ widget, block: true, inclusive: true }).range(r.from, r.def - 1);
      }),
    );
    return { rows, decorations };
  };
  const sheet = StateField.define({
    create: build,
    update: (old, tr) => (tr.docChanged ? build(tr.state) : old),
    provide: (field) => [
      EditorView.decorations.from(field, (v) => v.decorations),
      EditorView.atomicRanges.of((view) => view.state.field(field).decorations),
    ],
  });
  return [
    sheet,
    EditorState.changeFilter.of((tr) => {
      if (!tr.docChanged || tr.isUserEvent("undo") || tr.isUserEvent("redo")) return true;
      const { rows } = tr.startState.field(sheet);
      let blocked = false;
      tr.changes.iterChanges((from, to, _a, _b, insert) => {
        // A complete script can still be replaced by pasting or importing Python.
        if (from === 0 && to === tr.startState.doc.length && insert.length > 0) {
          // Don't let Select All + paste bypass a managed event's signature.
          for (const h of inspect(insert.toString()).handlers) {
            const previous = rows.find((r) => r.name === h.name);
            if (!previous) continue;
            const args = h.params.match(/\w+/g) ?? [];
            if (args[0] !== "self" || args.length !== triggers[previous.name][2].split(", ").length)
              blocked = true;
          }
          return;
        }
        for (const row of rows) {
          if (from >= row.end || to < row.from) continue;
          if (
            to === row.from &&
            (insert.toString().endsWith("\n") ||
              (!insert.length && tr.startState.doc.lineAt(from).from === from))
          )
            continue;
          blocked = true;
        }
      });
      if (blocked) queueMicrotask(locked);
      return !blocked;
    }),
  ];
}
