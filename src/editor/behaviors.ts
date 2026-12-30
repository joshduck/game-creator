import type { Behavior, Definition, Effect, Game, Level, Props } from "./model";

// An unconfigured level keeps the first-character shortcut used by older games.
// A deliberate "No player" must survive saving and adding more objects.
export function levelPlayer(game: Game, level: Level) {
  if (level.noPlayer) return;
  return level.items.find(
    (i) =>
      !i.screen &&
      (level.controller
        ? level.controller === i.id
        : ["Player", "Explorer"].includes(game.objects[i.object]?.behavior ?? "")),
  );
}
export function choosePlayer(level: Level, id: string) {
  level.controller = id || undefined;
  level.noPlayer = !id;
}

export const info: Record<Behavior | Effect, string> = {
  Player: "Make a hero who runs and jumps between platforms.",
  Explorer: "Explore a maze or a town in four directions.",
  Drift: "Send a cloud or a rocket straight through the level.",
  Patrol: "Guard a path by walking back and forth.",
  "Walk towards player": "Make an enemy chase the player on foot and stop at gaps and walls.",
  "Fly towards player": "Make a ghost chase the player, even through walls.",
  Collect: "Turn this into treasure the player can pick up for points.",
  Hazard: "Make spikes or enemies hurt the player on contact.",
  Stomp: "Let the player defeat an enemy by landing on it.",
  Exit: "Make a door that takes the player to another level.",
  Checkpoint: "Give the player a safe place to return to after a fall.",
  Bounce: "Make a spring that launches the player into the air.",
  Button: "Let the player tap a choice on a menu.",
  Label: "Show a title, a clue or a score.",
  Still: "Keep scenery in place.",
};
export const roles = [
  "Still",
  "Patrol",
  "Drift",
  "Walk towards player",
  "Fly towards player",
  "Player",
  "Explorer",
  "Button",
  "Label",
] as const;
export type Role = (typeof roles)[number];
export function followsPlayer(role: Behavior) {
  return role === "Walk towards player" || role === "Fly towards player";
}
export function acceptsTouch(role: Role) {
  return role === "Still" || role === "Drift" || role === "Patrol" || followsPlayer(role);
}
export const roleOf = (d: Definition): Role =>
  roles.includes(d.behavior as Role) ? (d.behavior as Role) : "Still";
export function effectsOf(d: Definition): readonly Effect[] {
  if (d.effects) return d.effects;
  // Older patrols combined back-and-forth movement with a stompable hazard.
  switch (d.behavior) {
    case "Patrol":
      return ["Hazard", "Stomp"];
    case "Bounce":
    case "Collect":
    case "Hazard":
    case "Exit":
    case "Checkpoint":
      return [d.behavior];
    default:
      return [];
  }
}
// Runtime defaults are virtual so attaching a movement can still supply its own starting speed.
export const directions = ["right", "left", "up", "down"] as const;
export const motionDefaults = {
  z: 0,
  direction: "right",
  speed: 60,
  solid: false,
  visible: true,
  opacity: 100,
  scale: 1,
  flipped: false,
} as const;
export function hasGravity(d: Definition) {
  // Old patrols moved horizontally at their authored height, including over air.
  // New patrol cards explicitly opt in when added in the live editor.
  return d.gravity ?? ["Player", "Walk towards player"].includes(d.behavior);
}
export const behaviorDefaults: Partial<Record<Behavior | Effect, Props>> = {
  Player: { speed: 120, jump_strength: 330 },
  Explorer: { speed: 120 },
  Drift: { vx: 60, vy: 0, ax: 0, ay: 0 },
  Patrol: { speed: 28, range: 30 },
  "Walk towards player": { speed: 40 },
  "Fly towards player": { speed: 55 },
  Bounce: { power: 455 },
  Collect: { points: 1 },
  Exit: { target: "Next" },
  Button: { text: "Play" },
  Label: { text: "Hello!" },
};
export const driftLabels: Record<string, string> = {
  vx: "Right (speed_x)",
  vy: "Down (speed_y)",
  ax: "Horizontal acceleration",
  ay: "Vertical acceleration",
};
export function partsOf(d: Definition): (Role | Effect)[] {
  const role = roleOf(d);
  return role === "Still" ? [...effectsOf(d)] : [role, ...effectsOf(d)];
}

// A behaviour owns its settings while it is attached. An unrelated type
// can still use those names for custom properties.
export function behaviorKeys(d: Definition) {
  const keys = partsOf(d).flatMap((part) => {
    // The words on a sign or button can differ on each instance.
    if (part === "Label" || part === "Button") return [];
    if (part === "Collect" && d.props.healing !== undefined) return ["healing"];
    return Object.keys(behaviorDefaults[part] ?? {});
  });
  if (d.behavior === "Player" || d.behavior === "Explorer") keys.push("persistent");
  return keys;
}

// Older projects may have saved individual speeds, targets, etc. Respect them
// on open. A deliberate type edit replaces just that setting everywhere, in
// the same undo step as the edit. Custom values and runtime Python stay local.
export function updateDefinition(game: Game, id: string, patch: Partial<Definition>) {
  const d = game.objects[id];
  if (!d) return;
  if (patch.props) {
    const props = patch.props;
    const changed = behaviorKeys(d).filter((name) => props[name] !== d.props[name]);
    if (changed.length) {
      for (const level of game.levels)
        for (const item of level.items) {
          if (item.object === id) for (const key of changed) delete item.props[key];
        }
    }
  }
  Object.assign(d, patch);
}

// Numeric settings appear on their trigger card.
export function settingsOf(d: Definition, part: Role | Effect) {
  const keys =
    part === "Collect" && d.props.healing !== undefined
      ? ["healing"]
      : Object.keys(behaviorDefaults[part] ?? {});
  return keys.filter((key) => typeof d.props[key] === "number");
}
export function setParts(d: Definition, role: Role, effects: readonly Effect[]) {
  d.behavior = role;
  d.effects = [...effects];
  for (const part of [role, ...effects]) {
    if (part === "Collect" && d.props.healing !== undefined) continue;
    d.props = { ...behaviorDefaults[part], ...d.props };
  }
}
export function togglePart(d: Definition, part: Role | Effect, enable: boolean) {
  const role = roleOf(d),
    effects = effectsOf(d);
  if (roles.includes(part as Role)) {
    const mode = enable ? (part as Role) : role === part ? "Still" : role;
    setParts(d, mode, acceptsTouch(mode) ? effects : []);
  } else {
    setParts(
      d,
      role,
      enable ? [...new Set([...effects, part as Effect])] : effects.filter((v) => v !== part),
    );
  }
}
