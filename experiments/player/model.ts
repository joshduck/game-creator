import { args, events, header, make, type Rule, type Trigger, types } from "../quest/rules";

export const actors = ["Cat", "Bunny"] as const;
export const objects = ["Player", ...types, "Bunny"];
export const system = ["Controls", "Timer", "Game", "Level"];
export function options(source: string): Trigger[] {
  switch (source) {
    case "Controls":
      return ["pressed", "held", "released"];
    case "Timer":
      return ["update", "interval"];
    case "Game":
      return ["game"];
    case "Level":
      return ["start"];
    case "Keypad":
      return ["enter", "touch", "tapped", "created"];
    default:
      return ["touch", "tapped", "created"];
  }
}
export function label(r: Rule) {
  if (r.target === "Controls")
    return "Controls · " + r.key + " " + events[r.when][0]!.toLowerCase();
  const extra = r.when === "touch" ? r.other : r.when === "interval" ? r.seconds + " s" : "";
  return [r.target, r.when === "interval" ? "Every" : events[r.when][0], extra].join(" ").trim();
}
export function create(
  source: string,
  when = options(source)[0]!,
  body = "pass",
  other = source === "Player" ? "Key" : "Player",
  key = "A",
) {
  return { ...make(when, body, source, other, key), seconds: 2 };
}
export function example() {
  return [
    create(
      "Controls",
      "pressed",
      `if player and player.is_on_platform():
    player.jump()`,
    ),
    create(
      "Timer",
      "update",
      `if player:
    if controls.is_key_down("left"):
        player.move_left()
    if controls.is_key_down("right"):
        player.move_right()`,
    ),
    create(
      "Controls",
      "pressed",
      `if player:
    sword = level.create_object("Sword", player.x, player.y)
    sword.follow(player, 20, 0)
    sword.swing()`,
      "Player",
      "B",
    ),
    create(
      "Controls",
      "pressed",
      `if player and player.carrying:
    player.carrying.stop_following()
    player.carrying = None`,
      "Player",
      "Down",
    ),
    create(
      "Key",
      "touch",
      `if not player.carrying:
    player.carrying = key
    key.follow(player, 0, -28)
    game.score += 1`,
    ),
    create(
      "Player",
      "touch",
      `player.health -= 1
player.bounce_back()
if player.health <= 0:
    game.restart_level()`,
      "Guard",
    ),
    create("Sword", "touch", "guard.destroy()", "Guard"),
    create(
      "Keypad",
      "enter",
      `if code == level.pin:
    level.door_1.locked = False
    show_message("Unlocked! Walk to the door.")
else:
    show_message("Try again")`,
    ),
    create(
      "Door",
      "touch",
      `if not player.carrying:
    show_message("Bring the key")
elif door.locked:
    show_message("Use the keypad first")
else:
    door.open()
    player.enter(door)
    game.next_level()`,
    ),
    create("Guard", "tapped", 'show_message("Jump over me or swing your sword!")'),
    create("Level", "start", "log(level.name)"),
  ];
}
export function changeTrigger(r: Rule, when: Trigger) {
  const next = { ...r, when, seconds: r.seconds ?? 2 };
  if (r.code.startsWith(header(r))) next.code = header(next) + r.code.slice(header(r).length);
  return next;
}
export const tips: [string, string][] = [
  ["player.jump()", "Make the current player jump."],
  ['if controls.is_key_down("right"):', "Check a key while it is held. Indent the next line."],
  ["player.move_right()", "Move one step right."],
  ["player.move_left()", "Move one step left."],
  ["game.score += 1", "Add one to the game score."],
  ["log(level.name)", "Show the level in What happened."],
  ['show_message("Hello!")', "Show a message on screen."],
  ['level.create_object("Key", 140, 176)', "Place another key."],
  ["game.next_level()", "Go to the next level."],
  ["game.restart_level()", "Try this level again."],
  ["game.finish()", "End play."],
];
export function describeRule(r: Rule) {
  if (r.when === "touch") return args(r).join(" and ") + " are the two objects that touched.";
  if (r.target === "Controls") return "Keyboard and touch use the same six keys.";
  if (r.target === "Timer")
    return r.when === "interval"
      ? "Repeats while the level is running."
      : "Runs 30 times a second.";
  return "Use the names in parentheses in your code.";
}
export type Project = { rules: Rule[]; players: string[]; counts: Record<string, number>[] };
export function fresh(): Project {
  return {
    rules: example(),
    players: [...actors],
    counts: [
      { Cat: 1, Bunny: 0 },
      { Cat: 0, Bunny: 1 },
    ],
  };
}
export function resolve(p: Project, place: number) {
  const types = p.players;
  const names: string[] = [],
    instances: string[] = [];
  for (const kind of actors) {
    for (let i = 1; i <= (p.counts[place]![kind] ?? 0); i++) {
      instances.push(kind);
      if (types.includes(kind)) names.push(kind + " " + i);
    }
  }
  return { types, actors: instances, names };
}
