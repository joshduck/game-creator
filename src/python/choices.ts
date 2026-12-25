import { directions, info } from "../editor/behaviors";
import type { Game } from "../editor/model";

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
  if (index !== 0) return;
  switch (method) {
    case "rotate_to":
    case "direction":
      return {
        kind: "direction",
        strict: true,
        options: directions.map((name) => ({
          name,
          hint: (method === "rotate_to" ? "Point " : "Move ") + name,
        })),
      };
    case "edge":
      return {
        kind: "edge",
        strict: false,
        options: ["left", "right", "up", "down", "a", "b"].map((name) => ({
          name,
          hint: name === "a" ? "A or Z" : name === "b" ? "B or X" : "Hold this control",
        })),
      };
    case "play_sound":
      return {
        kind: "sound",
        strict: true,
        options: sounds.map(([name, hint]) => ({ name, hint })),
      };
    case "create":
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
    case "is_key_down":
    case "is_pressed":
      return {
        kind: "key",
        strict: false,
        options: ["left", "right", "up", "down", "a", "b", "jump", "action", "extra", "enter"].map(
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
  }
}
