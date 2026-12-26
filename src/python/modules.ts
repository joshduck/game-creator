import { type Completion, pickedCompletion, startCompletion } from "@codemirror/autocomplete";
import type { Tree } from "@lezer/common";

// Keep examples within the MicroPython build shipped with standalone games.
type Entry = [name: string, parameters: string, example: string, tip: string];
const builtins: Entry[] = [
  ["abs", "x", "-3", "Distance from zero. Both -3 and 3 give 3."],
  ["round", "number", "3.7", "Round to the nearest whole number."],
  ["min", "a, b", "3, 5", "Use the smaller number."],
  ["max", "a, b", "3, 5", "Use the bigger number."],
  ["len", "items", '"hello"', "Count the letters in text or the items in a list."],
  ["range", "stop", "5", "Count from 0 up to, but not including, stop."],
  ["int", "value", '"42"', "Turn digits or a number into a whole number."],
  ["str", "value", "42", "Turn a value into text."],
];
const library = {
  random: [
    ["randint", "a, b", "1, 6", "Pick a whole number from a to b. Both ends count."],
    ["choice", "items", '["red", "blue"]', "Pick one item from a list."],
    ["random", "", "", "Pick a decimal from 0 up to, but never including, 1."],
    ["uniform", "a, b", "0, 10", "Pick a decimal between a and b."],
    ["randrange", "stop", "10", "Pick a whole number starting at 0, stopping just before stop."],
    ["seed", "number", "42", "Use the same number to repeat a sequence of choices."],
    ["getrandbits", "bits", "4", "Pick a whole number that fits in this many bits."],
  ],
  math: [
    ["sqrt", "x", "25", "Find the square root. The square root of 25 is 5."],
    ["floor", "x", "3.9", "Round down to a whole number."],
    ["ceil", "x", "3.1", "Round up to a whole number."],
    ["sin", "angle", "0", "Find the sine of an angle in radians. Try it for waves."],
    ["cos", "angle", "0", "Find the cosine of an angle in radians."],
    ["tan", "angle", "0", "Find the tangent of an angle in radians."],
    ["radians", "degrees", "90", "Turn degrees into radians for sin and cos."],
    ["degrees", "radians", "1", "Turn radians into degrees."],
    ["atan2", "y, x", "1, 1", "Find the angle in radians. Give the vertical distance first."],
    ["pow", "x, y", "2, 3", "Raise x to the power y. 2 to the power 3 is 8."],
    ["pi", "", "", "The number π, about 3.14159."],
    ["tau", "", "", "One full turn in radians."],
  ],
} satisfies Record<string, Entry[]>;
type Module = keyof typeof library;
const names: Module[] = ["random", "math"];
const studioNames = new Set(["self", "player", "other", "controls", "level", "game"]);

function bindings(tree: Tree, source: string, position: number) {
  const modules = new Map<string, Module>();
  const functions = new Map<string, Entry>();
  for (let line = tree.topNode.firstChild; line; line = line.nextSibling) {
    if (line.name !== "ImportStatement") continue;
    const statement = source.slice(line.from, line.to).replace(/#[^\n]*/g, "");
    const from = statement.match(/^from\s+(\w+)\s+import\s+/);
    const members = statement.slice(from?.[0].length ?? "import".length).replace(/[()]/g, "");
    for (const spec of members.split(",")) {
      const [name, alias] = spec.trim().split(/\s+as\s+/);
      if (!name) continue;
      for (const module of names) {
        if (!from && name === module) modules.set(alias ?? name, module);
        if (from?.[1] === module) {
          const fn = library[module].find(([key]) => key === name);
          if (fn) functions.set(alias ?? name, fn);
        }
      }
    }
  }
  // A learner can name a variable "random". Don't offer to replace it with a module.
  const local = new Set<string>();
  tree.iterate({
    to: position,
    enter(node) {
      if (node.name === "FunctionDefinition" && node.to < position) return false;
      if (node.name === "AssignStatement" || node.name === "ForStatement") {
        const variable =
          node.name === "AssignStatement"
            ? node.node.firstChild
            : node.node.getChild("VariableName");
        if (variable?.name === "VariableName" && variable.to < position)
          local.add(source.slice(variable.from, variable.to));
      }
      if (node.name === "ParamList")
        for (const variable of node.node.getChildren("VariableName"))
          local.add(source.slice(variable.from, variable.to));
    },
  });
  return { modules, functions, local };
}

export function libraryEntry(tree: Tree, source: string, root: string, name: string, pos: number) {
  if (studioNames.has(root)) return;
  const { modules, functions, local } = bindings(tree, source, pos);
  if (local.has(root || name)) return;
  if (!root) return functions.get(name) ?? builtins.find(([key]) => key === name);
  const module = modules.get(root) ?? names.find((m) => m === root);
  return module && library[module].find(([key]) => key === name);
}

// Insert the import and the call together so one Undo removes both.
function apply(insert: string, auto?: Module, open = false): Completion["apply"] {
  return (view, option, from, to) => {
    const prefix = auto ? "import " + auto + "\n" : "";
    view.dispatch({
      changes: [...(prefix ? [{ from: 0, insert: prefix }] : []), { from, to, insert }],
      selection: { anchor: from + prefix.length + insert.length },
      annotations: pickedCompletion.of(option),
      userEvent: "input.complete",
      scrollIntoView: true,
    });
    if (open) startCompletion(view);
  };
}

export function libraryOptions(
  tree: Tree,
  source: string,
  root: string,
  position: number,
): Completion[] {
  if (studioNames.has(root)) return [];
  const { modules, functions, local } = bindings(tree, source, position);
  const line = source.slice(source.lastIndexOf("\n", position - 1) + 1, position);
  const importing = /^\s*(?:from|import)\s+/.test(line);
  const from = line.match(/^\s*from\s+(random|math)\s+import\s+/)?.[1];
  const result: Completion[] = [];
  function add(entry: Entry, alias: string, prefix: string, auto?: Module) {
    const [name, parameters, example, tip] = entry;
    const constant = name === "pi" || name === "tau";
    const call = prefix + alias + (constant ? "" : "(" + example + ")");
    result.push({
      label: alias,
      displayLabel: prefix + alias + (constant ? "" : "(" + parameters + ")"),
      detail: tip + (auto ? " Adds import " + auto + "." : ""),
      type: constant ? "constant" : "function",
      apply: importing ? alias : apply(call, auto),
    });
  }
  for (const m of names) {
    if (from) {
      if (m === from) for (const entry of library[m]) add(entry, entry[0], "");
      continue;
    }
    const alias = Array.from(modules).find(([, target]) => target === m)?.[0];
    if (!importing && (local.has(root || alias || m) || functions.has(root || alias || m)))
      continue;
    const auto = modules.get(m) === m ? undefined : m;
    if (root) {
      if ((modules.get(root) ?? root) === m)
        for (const entry of library[m])
          add(entry, entry[0], "", modules.has(root) ? undefined : auto);
      continue;
    }
    const label = importing ? m : (alias ?? m);
    result.push({
      label,
      type: "namespace",
      detail: m === "random" ? "Pick numbers or items by chance." : "Work with numbers and angles.",
      apply: importing ? m : apply(label + ".", alias ? undefined : auto, true),
    });
    if (importing) continue;
    for (const entry of library[m]) {
      if (entry[0] === m || functions.has(entry[0]) || local.has(entry[0])) continue;
      add(entry, entry[0], label + ".", alias ? undefined : auto);
    }
  }
  if (!root && !importing) {
    for (const [alias, entry] of functions) if (!local.has(alias)) add(entry, alias, "");
    for (const entry of builtins)
      if (!local.has(entry[0]) && !functions.has(entry[0])) add(entry, entry[0], "");
  }
  return result;
}
