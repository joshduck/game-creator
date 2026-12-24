import { create, example, objects, options, system, tips } from "../player/model";
import { events, header, type Rule, type Trigger } from "../quest/rules";

export const sources = [...objects, ...system];
const inputs: Trigger[] = ["inputPress", "inputHold", "inputRelease"];
export function choices(target: string) {
  if (target === "Controls") return inputs;
  const base = options(target);
  return objects.includes(target) ? [...inputs, ...base] : base;
}
export function starter() {
  return [
    create(
      "Player",
      "inputPress",
      `if key == "a" and player.is_on_platform():
    player.jump()

if key == "b":
    sword = level.create_object(
        "Sword", player.x, player.y
    )
    sword.follow(player, 20, 0)
    sword.swing()

if key == "down" and player.carrying:
    player.carrying.stop_following()
    player.carrying = None`,
    ),
    ...example().filter((r) => r.target !== "Controls"),
  ];
}
export function title(r: Rule) {
  const name = r.when === "interval" ? "Every " + r.seconds + " s" : events[r.when][0];
  return r.target + " · " + name + (r.when === "touch" ? " " + r.other : "");
}
export function blank(target: string, when: Trigger, other: string, seconds: number) {
  const body = inputs.includes(when) ? 'if key == "a":\n    log(key)' : "pass";
  return { ...create(target, when, body, other), seconds };
}
export const suggestions: [string, string][] = [
  ['if key == "a":', "Check which key the event received."],
  ["log(key)", "Show the key in the log."],
  ...tips,
];
export type Section = Rule & { number: number };
export function heading(r: Section) {
  return "# " + r.number + " · " + title(r);
}
export function documentText(rows: Section[]) {
  return rows.map((r) => heading(r) + "\n" + r.code).join("\n\n");
}
// Each function still belongs to its own event. Keep the generated comment
// boundaries intact so two on_touch definitions can never overwrite each other.
export function splitDocument(text: string, rows: Section[]) {
  const parts = text.split(/\n\n(?=# \d+ · )/);
  if (parts.length !== rows.length) return;
  const codes: string[] = [];
  for (const [i, row] of rows.entries()) {
    const start = heading(row) + "\n";
    if (!parts[i]?.startsWith(start)) return;
    codes.push(parts[i]!.slice(start.length));
  }
  return codes;
}
export function updateTrigger(row: Rule, when: Trigger) {
  const next = { ...row, when };
  if (row.code.startsWith(header(row)))
    next.code = header(next) + row.code.slice(header(row).length);
  return next;
}
