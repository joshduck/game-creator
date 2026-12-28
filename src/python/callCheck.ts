import type { SyntaxNode } from "@lezer/common";
import { catalogue, type Owner, parameters } from "./catalogue";
import type { Scan } from "./inspect";
import { type FieldTypes, libraryEntry } from "./modules";

type Argument = { key?: string; value: SyntaxNode; from: number };
export type CallIssue = { fix?: string; from: number; to: number; line: number; message: string };

// Read immediate children only. A list or a nested call is a single argument.
function argumentsOf(list: SyntaxNode, source: string) {
  const args: Argument[] = [];
  let key: string | undefined;
  let start = list.from;
  for (let node = list.firstChild; node; node = node.nextSibling) {
    if (["(", ")", ",", "Comment"].includes(node.name)) continue;
    if (node.type.isError || ["*", "**", "for"].includes(node.name)) return;
    if (node.nextSibling?.name === "AssignOp") {
      key = source.slice(node.from, node.to);
      start = node.from;
      node = node.nextSibling;
      continue;
    }
    args.push({ key, value: node, from: key ? start : node.from });
    key = undefined;
  }
  if (!key) return args;
}

const textArgs = new Set(["name", "sound", "message", "key", "text", "event"]);
const numberArgs = new Set([
  "x",
  "y",
  "vx",
  "vy",
  "seconds",
  "speed",
  "degrees",
  "step",
  "power",
  "angle",
  "radians",
]);
function wrongValue(method: string, key: string, node: SyntaxNode, source: string) {
  const raw = source.slice(node.from, node.to);
  const numeric =
    node.name === "Number" ||
    (node.name === "UnaryExpression" && /^[-+]/.test(raw) && node.lastChild?.name === "Number");
  const text = node.name === "String" || node.name === "FormatString";
  if (
    !numeric &&
    !text &&
    !["Boolean", "None", "DictionaryExpression", "ArrayExpression", "TupleExpression"].includes(
      node.name,
    )
  )
    return;
  if (node.name === "None" && ["obj", "speed", "power"].includes(key)) return;
  if (
    method === "go_to_frame" &&
    (!numeric || Number(raw) < 1 || (!/^0x/i.test(raw) && /[.e]/i.test(raw)))
  )
    return "Frame numbers start at 1.";
  if (key === "snap_to_pixel" && node.name !== "Boolean")
    return "Use True or False for snap_to_pixel.";
  if (key === "obj") return "Use an object here, like player or other.";
  if (key === "direction" && !text && !numeric) return 'Use an angle or a direction like "up".';
  if (textArgs.has(key) && !text) return key + " needs text. Put the words in quotes.";
  if (
    (numberArgs.has(key) ||
      (["randint", "uniform"].includes(method) && (key === "a" || key === "b"))) &&
    !numeric
  )
    return key + " needs a number." + (text ? " Remove the quotes if you meant a number." : "");
  if (method === "randint" && numeric && !/^0x/i.test(raw) && /[.e]/i.test(raw))
    return key + " needs a whole number.";
  if (
    method === "start_timer" &&
    key === "seconds" &&
    numeric &&
    (Number(raw) < 0.01 || Number(raw) > 86400)
  )
    return "Use 0.01 to 86400 seconds.";
  if (method === "flash" && numeric && (Number(raw) < 0 || Number(raw) > 60))
    return "Use 0 to 60 seconds.";
}

function mismatch(
  call: SyntaxNode,
  source: string,
  args: Argument[],
  name: string,
  method: string,
  params: string[],
  kind: "python" | "studio" | "custom",
) {
  const expected = name + "(" + params.join(", ") + ")";
  const example = " Try " + expected + ".";
  const names = params.map((p) => p.split("=")[0]!);
  const used = new Set<string>();
  let position = 0;
  for (const arg of args) {
    const key = arg.key ?? names[position];
    const warn = (message: string) => ({
      from: arg.from,
      to: arg.value.to,
      message: message + example,
    });
    if (arg.key && kind === "python")
      return warn("Give the values in order, without " + arg.key + "=.");
    if (arg.key && !names.includes(arg.key))
      return warn("There is no parameter named “" + arg.key + "”.");
    if (!key)
      return warn(
        params.length === 0 ? name + " takes no arguments." : "There’s an extra value here.",
      );
    if (key === "*") return warn("Write snap_to_pixel=True after the coordinates.");
    if (key.startsWith("*")) continue;
    if (used.has(key)) return warn("You already gave a value for " + key + ".");
    if (!arg.key) position++;
    used.add(key);
    if (kind !== "custom" && !(kind === "python" && ["key", "text"].includes(key))) {
      const reason = wrongValue(method, key, arg.value, source);
      if (reason) return warn(reason);
    }
  }
  const missing = params.filter((p) => !p.includes("=") && !p.startsWith("*") && !used.has(p));
  if (!missing.length) return;
  if (kind === "studio" && used.has("x") && missing[0] === "y") {
    if (method === "move_by")
      return {
        from: call.from,
        to: call.to,
        message: "Give both distances. Try self.move_by(2, 0).",
      };
    if (
      method === "move_towards" &&
      !["Number", "UnaryExpression"].includes(args[0]?.value.name ?? "")
    )
      return; // May be an object.
  }
  return {
    from: call.from,
    to: call.firstChild!.to,
    message: "Give " + name + " a value for " + missing.join(" and ") + "." + example,
  };
}

export function checkCalls(
  scan: Scan,
  source: string,
  frames?: number,
  self: Owner = "object",
  fields?: FieldTypes,
): CallIssue[] {
  const issues: CallIssue[] = [];
  const locals = new Set<string>();
  const functions = new Map(scan.functions.map((fn) => [fn.name, fn.params]));
  const read = (node: SyntaxNode) => source.slice(node.from, node.to);
  scan.tree.iterate({
    enter(ref) {
      const call = ref.node;
      if (call.name === "FunctionDefinition") locals.clear();
      if (call.name === "AssignStatement" && call.firstChild?.name === "VariableName") {
        const id = read(call.firstChild);
        if (/^level\.(create|get_object)\s*\(/.test(read(call.lastChild!))) locals.add(id);
        else locals.delete(id);
      }
      if (call.name === "ForStatement") {
        const variable = read(call).match(/^for\s+(\w+)\s+in\s+level\.get_objects\(/)?.[1];
        if (variable) locals.add(variable);
      }
      if (call.name !== "CallExpression" || !call.firstChild) return;
      const list = call.getChild("ArgList");
      if (list?.lastChild?.name !== ")") return;
      const name = read(call.firstChild).replace(/\s/g, "");
      const match = /^(?:(\w+(?:\.\w+)?)\.)?(\w+)$/.exec(name);
      if (!match) return;
      const root = match[1] ?? "",
        method = match[2]!;
      const args = argumentsOf(list, source);
      if (!args) return;
      const custom = !root && functions.get(method);
      let issue: ReturnType<typeof mismatch>;
      if (custom) {
        // Leave unpacking, annotations, decorators with special calling conventions and complex defaults alone.
        const params = custom.slice(1, -1).replace(/\s/g, "").split(",").filter(Boolean);
        if (params.some((p) => !/^\w+(?:=(?:\w+|["']\w*["']))?$/.test(p))) return;
        issue = mismatch(call, source, args, name, method, params, "custom");
      } else if (
        Object.hasOwn(parameters, method) &&
        (root
          ? ["self", "game", "level", "other", "controls", "player"].includes(root) ||
            locals.has(root)
          : ["broadcast_message", "log", "show_message", "play_sound", "is_pressed"].includes(
              method,
            ))
      ) {
        const owner =
          root === "self"
            ? self
            : !root
              ? "global"
              : ["game", "level", "controls"].includes(root)
                ? root
                : "object";
        const entries = catalogue.filter((e) => e.name === method);
        if (
          entries.length &&
          !entries.some((e) => e.owner === owner || (e.owner === "any" && owner !== "controls"))
        ) {
          const use = entries[0]!;
          const prefix =
            use.owner === "global"
              ? ""
              : use.owner === "object"
                ? "an object like player."
                : use.owner + ".";
          issues.push({
            from: call.from,
            to: call.firstChild.to,
            line: source.slice(0, call.from).split("\n").length,
            fix: use.owner === "object" ? undefined : prefix + method,
            message: "Use " + prefix + use.example + " here.",
          });
          return;
        }
        const params = parameters[method]!.split(", ").filter(Boolean);
        issue = mismatch(call, source, args, name, method, params, "studio");
        const frame = args[0]?.value;
        if (
          !issue &&
          frames &&
          name === "self.go_to_frame" &&
          frame?.name === "Number" &&
          Number(read(frame)) > frames
        ) {
          issue = {
            from: frame.from,
            to: frame.to,
            message:
              frames === 1
                ? "This object has only frame 1. Use Duplicate in Edit Pixels to add a frame."
                : "Choose a frame from 1 to " + frames + " in Edit Pixels.",
          };
        }
      } else {
        const entry = libraryEntry(scan.tree, source, root, method, call.from, fields);
        if (!entry || ["min", "max", "str", "int", "pi", "tau", "sorted"].includes(entry[0]))
          return;
        let params = entry[1].split(", ").filter(Boolean);
        if (entry[0] === "randrange" || entry[0] === "range")
          params = args.length > 1 ? ["start", "stop", "step=1"] : ["stop"];
        if (entry[0] === "round") params = ["number", "digits=0"];
        if (entry[0] === "seed") params = ["number=None"];
        issue = mismatch(call, source, args, name, entry[0], params, "python");
      }
      if (issue) issues.push({ ...issue, line: source.slice(0, issue.from).split("\n").length });
    },
  });
  return issues;
}
