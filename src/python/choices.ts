import { directions, info } from "../editor/behaviors";
import type { Game } from "../editor/model";
import { copyName, type Level, namedTiles, tileSettings } from "../editor/model";
import { picker } from "./catalogue";

type Option = { id?: string; name: string; hint: string };
export type Menu = { kind: string; options: Option[]; strict: boolean };
const sounds = [
  ["jump", "A rising hop"],
  ["collect", "A bright pickup"],
  ["hurt", "A low falling tone"],
  ["win", "A high chime"],
  ["music", "A soft note"],
] as const;
export function choices(
  method: string,
  index: number,
  game: Game,
  level?: Level,
): Menu | undefined {
  if (index !== 0) return;
  switch (picker.get(method) ?? method) {
    case "tile":
      return {
        kind: "tile",
        strict: true,
        options: Array.from(namedTiles(game), ([name, id]) => ({
          name,
          id,
          hint: tileSettings(game, id).pixels?.length === 512 ? "Diamond" : "Square",
        })),
      };
    case "instance":
      if (!level) return;
      return {
        kind: "instance",
        strict: false,
        options: level.items.flatMap((i) => {
          const d = game.objects[i.object];
          return d ? [{ name: copyName(i, d), id: i.id, hint: d.name }] : [];
        }),
      };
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
        options: ["left", "right", "top", "bottom"].map((name) => ({
          name,
          hint: "The " + name + " edge",
        })),
      };
    case "sound":
      return {
        kind: "sound",
        strict: true,
        options: sounds.map(([name, hint]) => ({ name, hint })),
      };
    case "object":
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
    case "level":
      return {
        kind: "level",
        strict: true,
        options: [
          { name: "Next", hint: "Next level" },
          ...game.levels.map((l, i) => ({ id: l.id, name: l.name, hint: "Level " + (i + 1) })),
        ],
      };
    case "key":
    case "is_pressed":
      return {
        kind: "key",
        strict: false,
        options: ["left", "right", "up", "down", "a", "b"].map((name) => ({
          name,
          hint: "Hold this control",
        })),
      };
  }
}
