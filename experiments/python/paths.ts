import { pythonLanguage } from "@codemirror/lang-python";
import type { Props } from "../../src/editor/model";
import type { Draft, Method, Owner, Rule } from "./rules";

export const paths = [
  ["Full", "Set every starting value in on_start. Change the Python and play again."],
  ["Convert", "Set up a behaviour, then turn it into your own Python. Each object switches once."],
  ["Kit", "Helpers add things you can use. Only your events decide when to use them."],
  ["Starter", "Choose a helper and add its starter events. Then make the code yours."],
  ["Inside", "Run a behaviour and look inside. Its settings update the Python you see."],
] as const;
export const pathLabels = ["All code", "Convert", "Class helpers", "Starter code", "Look inside"];
export type Path = (typeof paths)[number][0];
export function isPath(mode: string): mode is Path {
  return paths.some(([name]) => name === mode);
}
export function usesKit(mode: string) {
  return mode === "Kit" || mode === "Starter";
}

type Recipe = {
  property?: string;
  defaults?: Props;
  // One ordinary method for each of the example's event bodies.
  methods: string[];
};
const recipes: Record<Owner, Recipe> = {
  Cat: {
    property: "jump_power",
    defaults: { health: 3, entering: false },
    methods: ["leap()", "start_walking()"],
  },
  Star: { property: "points", methods: ["collect()"] },
  Spring: { property: "power", methods: ["bounce(other)"] },
  Slime: { property: "damage", methods: ["hurt(other)"] },
  Door: { defaults: { request: "unlock" }, methods: ["ask_to_open()"] },
  Game: {
    property: "stars_needed",
    defaults: { stars: 0, opening: false },
    methods: ["handle_door(message, value)"],
  },
  Keypad: { property: "secret", defaults: { typed: "" }, methods: ["press_key(key)"] },
  Ship: { property: "shot_height", methods: ["shoot()"] },
  Bolt: { property: "flight_speed", methods: ["fly_right()"] },
  Target: { property: "damage", defaults: { health: 3 }, methods: ["take_hit(other)"] },
  Hero: {
    property: "swing_time",
    defaults: { swing: 0, speed: 0 },
    methods: ["swing_sword()", "move_hero()"],
  },
  Ghost: { property: "reach", methods: ["check_hit()"] },
  Box: {
    property: "height_above",
    defaults: { held: false },
    methods: ["pick_up_or_drop()", "follow_player()"],
  },
  Guard: { property: "stride", defaults: { direction: 1, wait: 0 }, methods: ["patrol()"] },
  Switch: { property: "seconds", methods: ["light_up()", "turn_off()"] },
  Beacon: { defaults: { lit: false }, methods: ["set_light(value)"] },
  Portal: { property: "destination", methods: ["teleport(other)"] },
};

export function literal(value: Props[string]) {
  return typeof value === "boolean" ? (value ? "True" : "False") : JSON.stringify(value);
}

export function indent(code: string) {
  return code
    .split("\n")
    .map((s) => (s ? "    " + s : ""))
    .join("\n");
}
function event(method: Method, body: string) {
  return (
    "def " +
    method.header +
    ":\n" +
    indent(method.guard ? "if " + method.guard + ":\n" + indent(body) : body)
  );
}

type Action = { signature: string; code: string; tip: string };
export type Helper = {
  title: string;
  enabled: boolean;
  props: Props;
  actions: Action[];
  events: string[];
};
function idea(owner: Owner, rule: Rule, value: number) {
  const recipe = recipes[owner];
  const props = { ...recipe.defaults };
  if (recipe.property) props[recipe.property] = owner === "Keypad" ? String(value) : value;
  const methods = rule.methods.map((method) => ({
    ...method,
    guard: method.guard?.replace("self.y >= 176", "self.is_on_platform()"),
    body: method.body
      .replace('"@"', "@")
      .replace("@", "self." + recipe.property)
      .replace('level.broadcast("unlock",', "level.broadcast(self.request,")
      .replace("self.wall_ahead or self.edge_ahead", "self.is_facing_wall() or self.is_at_edge()"),
  }));
  return { props, methods };
}

// All values belong to on_start, even when the example already has a start event.
function complete(owner: Owner, rule: Rule, value: number) {
  const { props, methods } = idea(owner, rule, value);
  const lines = Object.entries(props).map(([key, value]) => "self." + key + " = " + literal(value));
  const start = methods.find((m) => m.header === "on_start(self)");
  if (start) lines.push(start.body);
  const rest = methods.filter((m) => m !== start).map((m) => event(m, m.body));
  if (lines.length) rest.unshift("def on_start(self):\n" + indent(lines.join("\n")));
  return rest.join("\n\n");
}

export function helpersFor(owner: Owner, rule: Rule, draft: Draft): Helper[] {
  const value = draft.value ?? rule.knob?.initial ?? 0;
  const { props, methods } = idea(owner, rule, value);
  const actions = methods.map((m, i) => {
    const signature = recipes[owner].methods[i]!;
    return { signature, code: m.body, tip: m.title };
  });
  const counted = methods.find((m) => /^on_(key_press|collision|tap)\(/.test(m.header));
  return [
    {
      title: rule.part!,
      enabled: !draft.disabled,
      props,
      actions,
      events: methods.map((method, i) => event(method, "self." + actions[i]!.signature)),
    },
    {
      title: "Greeting",
      enabled: !!draft.greeting,
      props: { greeting: "Hello!" },
      actions: [
        { signature: "say_hello()", code: "show_message(self.greeting)", tip: "Show my greeting." },
      ],
      events: [
        (owner === "Game" ? "def on_screen_tap(self, x, y):" : "def on_tap(self):") +
          "\n    self.say_hello()",
      ],
    },
    {
      title: "Counter",
      enabled: !!draft.counter,
      props: { count: 0 },
      actions: [
        {
          signature: "count_up()",
          code: "self.count += 1\nlog(self.count)",
          tip: "Add one and log the total.",
        },
      ],
      events: [
        counted ? event(counted, "self.count_up()") : "def on_second(self):\n    self.count_up()",
      ],
    },
  ];
}

export function members(helper: Helper): [string, string][] {
  return [
    ...helper.actions.map((a): [string, string] => ["self." + a.signature, a.tip]),
    ...Object.entries(helper.props).map(([key, value]): [string, string] => [
      "self." + key,
      "Starts at " + literal(value) + ".",
    ]),
  ];
}

export function definition(signature: string, code: string) {
  const header = signature.replace("(", signature.endsWith("()") ? "(self" : "(self, ");
  return "def " + header + ":\n" + indent(code);
}

// The sandbox keeps a separate receiver and scope per instance. Bind methods to
// that receiver without registering any event handlers or executing their bodies.
function bindings(actions: Action[]) {
  if (!actions.length) return "";
  const definitions = actions.map(({ signature, code }) => {
    const key = signature.split("(")[0];
    return (
      definition(signature, code) +
      '\nself._props["' +
      key +
      '"] = lambda *args: ' +
      key +
      "(self, *args)"
    );
  });
  return "\n\ndef _attach(self):\n" + indent(definitions.join("\n")) + "\n_attach(self)";
}

// Never replace an event. Offer a separate, explicit insertion only for
// a matching signature with a regular indented body.
export function scaffold(text: string, events: string[]) {
  const root = pythonLanguage.parser.parse(text).topNode;
  const definitions = root.getChildren("FunctionDefinition");
  const skipped: string[] = [];
  const merges: { name: string; body: string; text: string }[] = [];
  const additions = events.filter((code) => {
    const name = code.slice(4, code.indexOf("("));
    const match = definitions.find((fn) => {
      const id = fn.getChild("VariableName");
      return id && text.slice(id.from, id.to) === name;
    });
    if (!match) return !new RegExp("^def\\s+" + name + "\\s*\\(", "m").test(text);
    skipped.push(name);
    let body = code.slice(code.indexOf("\n") + 1);
    const call = body.split("\n").at(-1)!.trim().split("(")[0]!;
    const current = text.slice(match.from, match.to).trimEnd();
    if (
      current.includes(call + "(") ||
      !current.startsWith(code.split("\n")[0] + "\n    ") ||
      current.includes("\n    return")
    )
      return false;
    // Share the same condition when extending a simple generated handler.
    const lines = current.split("\n");
    if (
      lines.length === 3 &&
      lines[1]?.startsWith("    if ") &&
      /^ {8}self\.\w+\(.*\)$/.test(lines[2]!) &&
      body.startsWith(lines[1] + "\n")
    ) {
      body = body.slice(lines[1].length + 1);
    }
    const offset = match.from + current.length;
    merges.push({ name, body, text: text.slice(0, offset) + "\n" + body + text.slice(offset) });
    return false;
  });
  return { skipped, merges, additions, text: [text, ...additions].filter(Boolean).join("\n\n") };
}

export function pathExample(owner: Owner, rule: Rule, mode: Path, draft: Draft) {
  const value = draft.value ?? rule.knob?.initial ?? 0;
  const full = complete(owner, rule, value);
  const kit = usesKit(mode);
  const tools = kit ? helpersFor(owner, rule, draft) : [];
  const generated = mode === "Inside" || (mode === "Convert" && !draft.converted);
  const initial =
    mode === "Kit"
      ? tools[0]!.events.join("\n\n")
      : mode === "Starter"
        ? ""
        : (draft.converted ?? full);
  const text = generated ? full : (draft.text ?? initial);
  const enabled = tools.filter((t) => t.enabled);
  const props: Props = Object.assign({}, ...enabled.map((t) => t.props));
  const actions = enabled.flatMap((t) => t.actions);
  const sensors: Action[] = [];
  if (owner === "Cat" || owner === "Hero" || owner === "Guard")
    sensors.push({
      signature: "is_on_platform()",
      code: "return self._grounded",
      tip: "True when my feet are on solid ground.",
    });
  if (owner === "Guard")
    sensors.push(
      {
        signature: "is_facing_wall()",
        code: "return self.wall_ahead",
        tip: "True if the next step hits a wall.",
      },
      {
        signature: "is_at_edge()",
        code: "return self.edge_ahead",
        tip: "True if the next step has no floor.",
      },
    );
  const source = generated && draft.disabled ? "" : text + bindings([...sensors, ...actions]);
  const tips: [string, string][] = sensors.map(({ signature, tip }) => ["self." + signature, tip]);
  tips.push(...enabled.flatMap(members));
  return { props, source, tips, tools, text, full, generated, value, initial };
}

// Reserve slots for the existing play bridge. Python evaluates the right-hand
// sides in the sandbox for every instance. The editor never runs these expressions.
export function slots(text: string, props: Props) {
  const result = { ...props };
  pythonLanguage.parser.parse(text).iterate({
    enter(node) {
      if (node.name !== "AssignStatement") return;
      const target = node.node.firstChild;
      if (target?.name !== "MemberExpression") return;
      const key = text.slice(target.from, target.to).match(/^self\.([a-zA-Z]\w*)$/)?.[1];
      if (key && key !== "x" && key !== "y" && !Object.hasOwn(result, key)) result[key] = 0;
    },
  });
  return result;
}
