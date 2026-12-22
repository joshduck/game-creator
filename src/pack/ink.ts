// All coordinates are in native game pixels. Inclusive endpoints on lines,
// width and height on rectangles and ellipses. Only the finished mask gets ink.
import { surface } from "../scene";
export const ink = "#422c49",
  brown = "#773f43",
  bark = "#a65b43",
  tan = "#d98c55",
  sand = "#ffca81",
  cream = "#fff2cf",
  white = "#fffdf4",
  red = "#dc4054",
  coral = "#ff7657",
  pink = "#ff98aa",
  rose = "#ae3865",
  orange = "#f48b32",
  gold = "#ffc739",
  lemon = "#fff88d",
  leaf = "#76bd4d",
  lime = "#c8e95a",
  moss = "#357451",
  pine = "#235658",
  aqua = "#6ce5dc",
  teal = "#20afa5",
  ocean = "#267498",
  blue = "#54b9f6",
  ice = "#c8f7ff",
  navy = "#434482",
  lilac = "#c7a0ff",
  purple = "#8660c9",
  plum = "#683e83",
  gray = "#837597",
  steel = "#b9bbd5";

export function brushes(g: CanvasRenderingContext2D) {
  function r(c: string, x: number, y: number, w = 1, h = 1) {
    g.fillStyle = c;
    g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  function o(c: string, x: number, y: number, w: number, h: number) {
    for (let row = 0; row < h; row++) {
      const cut = Math.round((w * (1 - Math.sqrt(1 - (((row + 0.5) * 2) / h - 1) ** 2))) / 2);
      r(c, x + cut, y + row, w - 2 * cut);
    }
  }
  function l(c: string, x: number, y: number, endX: number, endY: number) {
    const n = Math.max(1, Math.abs(endY - y), Math.abs(endX - x));
    for (let i = 0; i <= n; i++) r(c, x + ((endX - x) * i) / n, y + ((endY - y) * i) / n);
  }
  function p(c: string, ...xy: number[]) {
    const ys = xy.filter((_, i) => i % 2 === 1);
    for (let y = Math.min(...ys); y <= Math.max(...ys); y++) {
      const xs: number[] = [];
      for (let i = 0; i < xy.length; i += 2) {
        const x1 = xy[i] ?? 0,
          y1 = xy[i + 1] ?? 0,
          x2 = xy[(i + 2) % xy.length] ?? 0,
          y2 = xy[(i + 3) % xy.length] ?? 0;
        if (y1 > y !== y2 > y) xs.push(Math.round(x1 + ((y - y1) * (x2 - x1)) / (y2 - y1)));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i < xs.length; i += 2) {
        const left = xs[i] ?? 0;
        r(c, left, y, (xs[i + 1] ?? left) - left + 1);
      }
    }
    for (let i = 0; i < xy.length; i += 2)
      l(c, xy[i] ?? 0, xy[i + 1] ?? 0, xy[(i + 2) % xy.length] ?? 0, xy[(i + 3) % xy.length] ?? 0);
  }
  function shine(x: number, y: number, c = white) {
    r(c, x - 1, y, 3);
    r(c, x, y - 1, 1, 3);
  }
  return { r, o, l, p, shine, g };
}
export type Brush = ReturnType<typeof brushes>;
export type Picture = (brush: Brush, frame: number) => void;
export type Drawing = {
  width: number;
  height: number;
  paint: Picture;
  frames: number;
  speed: number;
  outline: boolean;
};
export function draw(
  width: number,
  height: number,
  paint: Picture,
  frames = 1,
  speed = 12,
  outline = true,
): Drawing {
  return { width, height, paint, frames, speed, outline };
}
const cache = new WeakMap<Drawing, HTMLCanvasElement[]>();
export function raster(art: Drawing, frame = 0) {
  let frames = cache.get(art);
  if (!frames) {
    frames = [];
    cache.set(art, frames);
  }
  const index = frame % art.frames;
  const existing = frames[index];
  if (existing) return existing;
  const { width: w, height: h } = art;
  const canvas = surface(w, h, (g) => {
    g.save();
    art.paint(brushes(g), index);
    g.restore();
    if (!art.outline) return;
    const data = g.getImageData(0, 0, w, h).data;
    const filled = (x: number, y: number) =>
      x >= 0 && x < w && y >= 0 && y < h && data[(y * w + x) * 4 + 3] === 255;
    g.fillStyle = ink;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (
          !filled(x, y) &&
          (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1))
        )
          g.fillRect(x, y, 1, 1);
      }
  });
  frames[index] = canvas;
  return canvas;
}
