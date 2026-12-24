import { type Floor, floorImage, floorLayers, floors } from "../pack/floors";
import { brushes } from "../pack/ink";
import { paintPackLayer, scenePack } from "../pack/scenes";
import { peaks, sky, surface, woods } from "../scene";
import type { Level, Theme } from "./model";

const scenes = Object.values(scenePack);
export const skies = [
  "Day",
  "Amber",
  "Night",
  "Orbit",
  "Storm",
  "Glacier",
  ...scenes.map((s) => s.sky),
  "Blank",
] as const;
export const distant = [
  "Peaks",
  "Mesa",
  "City",
  "Islands",
  "Citadel",
  ...scenes.map((s) => s.far),
  "None",
] as const;
export const nearby = [
  "Pines",
  "Ocean",
  "Canyon",
  "Rooftops",
  "Spikes",
  ...scenes.map((s) => s.near),
  "None",
] as const;
export type Layers = NonNullable<Level["backdrop"]>;
export const presets: Record<Theme, Pick<Layers, "sky" | "far" | "near">> = {
  ...scenePack,
  Meadow: { sky: "Day", far: "Peaks", near: "Pines" },
  Sunset: { sky: "Amber", far: "Peaks", near: "Pines" },
  Twilight: { sky: "Night", far: "Peaks", near: "Pines" },
  Sky: { sky: "Day", far: "None", near: "None" },
  Outpost: { sky: "Orbit", far: "City", near: "Rooftops" },
  Tundra: { sky: "Glacier", far: "Citadel", near: "Spikes" },
  Badlands: { sky: "Amber", far: "Mesa", near: "Canyon" },
  Harbour: { sky: "Storm", far: "Islands", near: "Ocean" },
};
export type Scene = Theme | Floor;
export function isFloor(name: string): name is Floor {
  return floors.some((f) => f === name);
}
export function selectScene(l: Level, name: Scene) {
  if (isFloor(name)) l.backdrop = floorLayers(name);
  else {
    l.theme = name;
    delete l.backdrop;
  }
}
export function activeScene(l: Level) {
  return l.backdrop ? l.backdrop.floor : l.theme;
}
type G = CanvasRenderingContext2D;
const cache = new Map<string, HTMLCanvasElement>();
function layer(name: string) {
  const old = cache.get(name);
  if (old) return old;
  const result =
    name === "Peaks"
      ? peaks()
      : name === "Pines"
        ? woods()
        : name === "Day"
          ? sky()
          : surface(384, 216, (g) => {
              const brush = brushes(g);
              if (paintPackLayer(name, brush)) return;
              const { r, l, o, p, shine } = brush;
              const palettes: Record<string, string[]> = {
                Night: [
                  "#131736",
                  "#1b2450",
                  "#26366c",
                  "#484e89",
                  "#845d9b",
                  "#e69291",
                  "#ffd3ac",
                ],
                Orbit: [
                  "#100f31",
                  "#1a1b48",
                  "#25215b",
                  "#34317d",
                  "#49409a",
                  "#8f64b3",
                  "#f191ad",
                ],
                Amber: [
                  "#953759",
                  "#c14d55",
                  "#e56b52",
                  "#fa8f58",
                  "#ffaf61",
                  "#ffcd77",
                  "#ffe394",
                ],
                Storm: [
                  "#25416a",
                  "#355783",
                  "#496d93",
                  "#66899c",
                  "#8fb1b6",
                  "#bcd6ca",
                  "#ffddaa",
                ],
                Glacier: [
                  "#17365a",
                  "#214d74",
                  "#286888",
                  "#308798",
                  "#53b6ab",
                  "#89dfbf",
                  "#def6d1",
                ],
                Blank: ["#e4ebef"],
              };
              const colors = palettes[name];
              if (colors) {
                for (const [index, c] of colors.entries())
                  r(c, 0, index * 21, 384, 216 - index * 21);
                if (name === "Blank") return;
                if (name !== "Amber" && name !== "Storm") {
                  for (let i = 0; i < 108; i++) {
                    const x = (i * 163 + Math.floor(i / 7) * 41) % 384,
                      y = (i * i + 27 * i + 13) % 109;
                    if (i % 15) r(i % 3 ? "#d9d9f2" : "#8989ce", x, y);
                    else shine(x, y, "#fff9e3");
                  }
                }
                if (name === "Orbit") {
                  o("#ce7199", 207, 18, 91, 91);
                  o("#874d99", 209, 19, 89, 90);
                  for (let i = 0; i < 4; i++) r("#a45f9f", 218 + i * 6, 40 + i * 8, 58, i + 1);
                  for (let i = 0; i < 4; i++) l("#f6bf93", 174, 91 + i, 329, 36 + i);
                  l("#e48fa6", 178, 97, 332, 42);
                  o("#eab997", 77, 63, 13, 13);
                  o("#aa6687", 79, 63, 11, 13);
                  return;
                }
                o(name === "Amber" ? "#fff6b2" : "#e8fff4", 265, 36, 42, 42);
                if (name === "Night") o("#26366c", 275, 32, 38, 38);
                if (name === "Glacier") {
                  for (let i = 0; i < 384; i += 2) {
                    const y = 31 + Math.round(10 * Math.sin(i / 52) + 6 * Math.cos(i / 29));
                    r("#4db7ac", i, y - ((i * 7) % 13), 2, 13 + ((i * 7) % 13));
                    r("#76d6b8", i, y + 7, 2, 6);
                    r("#adeec1", i, y + 12, 2, 3);
                  }
                } else
                  for (let i = 0; i < 12; i++) {
                    const x = (i * 77) % 384,
                      y = 38 + ((i * 19) % 59);
                    const c =
                      name === "Amber" ? "#ffc56b" : name === "Storm" ? "#9bb4bc" : "#474685";
                    r(c, x, y, 48, 2);
                    r(c, x + 14, y - 4, 21, 6);
                    r(c, x + 19, y - 6, 10, 5);
                    r(c, x + 41, y + 4, 21);
                  }
                return;
              }
              if (name === "City" || name === "Rooftops" || name === "Citadel") {
                const front = name === "Rooftops",
                  castle = name === "Citadel";
                const wall = front ? "#191c3d" : castle ? "#3c647b" : "#53417e",
                  side = front ? "#323065" : castle ? "#5e97a4" : "#735fa0";
                for (let i = 0; i < 24; i++) {
                  const x = i * 16,
                    y = (front ? 129 : 66) + ((i * 37 + Math.floor(i / 3) * 19) % 57);
                  r(wall, x, y, 16, 216 - y);
                  r(side, x, y, 5, 215 - y);
                  if (castle) {
                    p("#275871", x - 2, y, x + 8, y - 22, x + 17, y);
                    p("#d1f3e2", x - 2, y, x + 8, y - 22, x + 3, y);
                    r("#22475c", x + 8, y - 30, 1, 10);
                    r("#ee7461", x + 9, y - 30, 8, 4);
                    for (let k = 0; k < 4; k++) r("#ffdd8f", x + 9, y + 6 + 12 * k, 2, 5);
                  } else {
                    if (i % 3 === 0) {
                      r(wall, x + 2, y - 8, 10, 8);
                      r(wall, x + 6, y - 23, 1, 16);
                      r("#f79874", x + 6, y - 24, 2, 2);
                    }
                    r(side, x - 1, y, 18, 2);
                    for (let row = 0; row < 8; row++)
                      for (let j = 0; j < 3; j++)
                        if ((i * j + row * 7 + i) % 5 > 1)
                          r(i % 3 ? "#68bace" : "#e9a073", x + 3 + 4 * j, y + 5 + row * 6, 2, 3);
                  }
                }
                return;
              }
              if (name === "Ocean") {
                r("#32628a", 0, 137, 384, 79);
                r("#73c5c3", 0, 137, 384, 4);
                for (let i = 0; i < 205; i++)
                  r(
                    i % 6 ? "#4b94ae" : "#ffd597",
                    (i * 131) % 384,
                    141 + ((i * i + 3 * i) % 75),
                    3 + (i % 14),
                  );
                for (let i = 0; i < 4; i++) {
                  const x = 32 + i * 93,
                    y = 145 + (i % 2) * 12;
                  p("#264263", x - 10, y, x + 11, y, x + 6, y + 4, x - 6, y + 4);
                  r("#264263", x, y - 16, 1, 16);
                  p("#efd9ad", x + 1, y - 15, x + 8, y - 2, x + 1, y - 2);
                }
                return;
              }
              if (name === "Spikes" || name === "Islands") {
                const ice = name === "Spikes";
                for (let i = -1; i < 18; i++) {
                  const x = i * 24,
                    y = (ice ? 133 : 83) + ((i * 17) % 42);
                  p(ice ? "#4285a1" : "#415975", x - 18, 215, x, y, x + 40, 215);
                  p(ice ? "#8fcece" : "#628094", x - 18, 215, x, y, x - 4, 215);
                  if (ice) p("#c2eee5", x - 6, y + 21, x, y, x + 8, y + 17, x + 1, y + 11);
                }
                return;
              }
              if (name === "Canyon" || name === "Mesa") {
                const front = name === "Canyon";
                for (let i = 0; i < 12; i++) {
                  const x = i * 32,
                    y = (front ? 122 : 70) + ((17 * i) % 53);
                  const c = front ? "#833746" : "#b6534b";
                  p(
                    c,
                    x - 12,
                    215,
                    x + 2,
                    y + 20,
                    x + 6,
                    y,
                    x + 24,
                    y,
                    x + 28,
                    y + 30,
                    x + 47,
                    215,
                  );
                  r(front ? "#ae4c3e" : "#de7950", x + 6, y, 9, 216 - y);
                  for (let j = 0; j < 5; j++)
                    r(front ? "#c76246" : "#f3975e", x + 4, y + j * 13, 21, 2);
                }
              }
            });
  cache.set(name, result);
  return result;
}
export function landscape(g: G, config: Layers, cam: number, stamp?: HTMLCanvasElement, top = 0) {
  g.imageSmoothingEnabled = false;
  for (const [name, rate] of [
    [config.sky, 0],
    [config.far, 0.08],
    [config.near, 0.35],
  ] as const) {
    if (name === "None") continue;
    if (name === config.sky && config.floor) {
      const pattern = floorImage(config.floor);
      const x = Math.round(cam) % pattern.width,
        y = Math.round(top) % pattern.height;
      for (let dx = -x; dx < 384; dx += pattern.width)
        for (let dy = -y; dy < 216; dy += pattern.height) g.drawImage(pattern, dx, dy);
      continue;
    }
    const shift = Math.round(cam * rate) % 384;
    const canvas = layer(name);
    g.drawImage(canvas, -shift, 0);
    if (shift) g.drawImage(canvas, 384 - shift, 0);
  }
  if (config.near === "Pines") {
    g.fillStyle = "#559c92";
    g.fillRect(0, 180, 384, 36);
  }
  if (stamp) {
    const size = config.size ?? 2,
      base = config.base ?? 173,
      gap = config.spacing ?? 96;
    const shift = Math.round(cam * ((config.speed ?? 50) / 100)) % gap;
    for (let x = gap / 2 - shift - stamp.width * size; x < 384; x += gap)
      g.drawImage(
        stamp,
        Math.round(x),
        base - stamp.height * size,
        stamp.width * size,
        stamp.height * size,
      );
  }
}
