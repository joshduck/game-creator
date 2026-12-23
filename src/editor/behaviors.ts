import type { Behavior, Definition, Effect, Props } from "./model";

export const info: Record<Behavior | Effect, string> = {
  Player: "Run and jump with the controls",
  Explorer: "Move freely in four directions",
  Drift: "Move in any direction through tiles",
  Patrol: "Walk back and forth",
  "Walk towards player": "Follow the player on foot. Stop at walls and edges.",
  "Fly towards player": "Head straight to the player, even through walls.",
  Collect: "Pick me up to add points to game.stars or restore game.shields",
  Hazard: "Knock the player back. With game.shields, each hit costs one shield",
  Stomp: "Jump on top to defeat me",
  Exit: "Travel to another level",
  Checkpoint: "The player returns here after a fall",
  Bounce: "Launch the player upwards",
  Button: "Tap to change levels",
  Label: "Show words on screen",
  Still: "Stay in place",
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
  Button: { target: "Next", text: "Play" },
  Label: { text: "Hello!" },
};
export const driftLabels: Record<string, string> = {
  vx: "Right (vx)",
  vy: "Down (vy)",
  ax: "Change vx (ax)",
  ay: "Change vy (ay)",
};
export function partsOf(d: Definition): (Role | Effect)[] {
  const role = roleOf(d);
  return role === "Still" ? [...effectsOf(d)] : [role, ...effectsOf(d)];
}

// Keep numeric behaviour settings together, while retaining ordinary copy overrides.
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
