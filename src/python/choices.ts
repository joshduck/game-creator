import { info, roles } from "../editor/behaviors";
import { effects, type Game } from "../editor/model";

type Option = { id?: string; name: string; hint: string };
export type Menu = { kind: string; options: Option[]; strict: boolean };
const sounds = [
  ["jump", "A rising hop"],
  ["collect", "A bright pickup"],
  ["hurt", "A low falling tone"],
  ["win", "A high chime"],
  ["music", "A soft note"],
] as const;
export function choices(method: string, index: number, game: Game): Menu | undefined {
  if (index !== 0 && method !== "run_behavior") return;
  switch (method) {
    case "play_sound":
      return {
        kind: "sound",
        strict: true,
        options: sounds.map(([name, hint]) => ({ name, hint })),
      };
    case "spawn":
    case "touching":
      return {
        kind: "object",
        strict: true,
        options: Object.values(game.objects).map((d) => ({
          id: d.id,
          name: d.name,
          hint: info[d.behavior],
        })),
      };
    case "load_level":
      return {
        kind: "level",
        strict: true,
        options: [
          { name: "Next", hint: "Next level" },
          ...game.levels.map((l, i) => ({ id: l.id, name: l.name, hint: "Level " + (i + 1) })),
        ],
      };
    case "is_pressed":
      return {
        kind: "key",
        strict: false,
        options: ["left", "right", "up", "down", "jump", "action", "extra", "enter"].map(
          (name) => ({
            name,
            hint:
              name === "jump"
                ? "Space"
                : name === "action"
                  ? "Z"
                  : name === "extra"
                    ? "X"
                    : "Hold this control",
          }),
        ),
      };
    case "add_behavior":
    case "remove_behavior":
    case "run_behavior":
    case "has_behavior": {
      const allowed =
        method === "has_behavior"
          ? [...roles, ...effects]
          : method === "run_behavior"
            ? effects
            : ["Patrol" as const, ...effects];
      return {
        kind: "behavior",
        strict: true,
        options: allowed.map((name) => ({ name, hint: info[name] })),
      };
    }
  }
}
