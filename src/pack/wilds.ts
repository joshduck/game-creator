// Original natural scenery. Repeated leaf and stone shapes share a lighting
// direction so they can be layered to build larger groves and caves.
import type { Entry } from "./index";
import {
  aqua,
  type Brush,
  bark,
  blue,
  brown,
  coral,
  cream,
  type Drawing,
  draw,
  gold,
  ice,
  ink,
  leaf,
  lemon,
  lilac,
  lime,
  moss,
  ocean,
  orange,
  pine,
  plum,
  purple,
  red,
  sand,
  steel,
  tan,
  white,
} from "./ink";

const fern = "#4e9e54",
  shadow = "#1a4046",
  iron = "#494866",
  stone = "#777f94",
  light = "#afbdc2",
  frost = "#8dc8dd",
  earth = "#61404a",
  clay = "#b9653d";
const wild = (art: Drawing): Entry => ({ art, group: "Wilds", behavior: "Still" });
const camp = (art: Drawing): Entry => ({ art, group: "Outpost", behavior: "Still" });

function canopy({ o, r }: Brush, x: number, y: number) {
  o(pine, x, y + 2, 17, 12);
  o(moss, x, y, 16, 12);
  o(fern, x + 1, y, 12, 9);
  o(leaf, x + 2, y, 8, 5);
  r(lime, x + 4, y, 4);
  r(lime, x + 2, y + 2, 2);
  r(moss, x + 7, y + 5, 3);
  r(leaf, x + 10, y + 5, 2);
  r(leaf, x + 5, y + 7, 2);
  r(pine, x + 11, y + 9, 3);
}
function wood({ p, l, r }: Brush, x: number, y: number) {
  p(
    earth,
    x - 3,
    y - 34,
    x + 3,
    y - 34,
    x + 5,
    y - 13,
    x + 5,
    y - 4,
    x + 11,
    y,
    x - 12,
    y,
    x - 4,
    y - 6,
    x - 2,
    y - 16,
  );
  p(bark, x - 2, y - 32, x + 1, y - 23, x + 1, y - 4, x + 6, y - 1, x - 5, y - 1, x - 2, y - 8);
  l(tan, x - 3, y - 6, x - 1, y - 19);
  l(tan, x - 3, y - 6, x - 9, y - 1);
  l(earth, x - 1, y - 17, x + 2, y - 12);
  r(brown, x + 2, y - 9, 1, 6);
  for (const s of [-1, 1]) {
    const depth = s === 1 ? 12 : 17;
    p(
      earth,
      x,
      y - depth,
      x + 17 * s,
      y - depth - 13,
      x + 12 * s,
      y - depth - 6,
      x + 2 * s,
      y - depth + 4,
    );
    l(bark, x, y - depth + 1, x + 13 * s, y - depth - 9);
  }
}
function crystal({ p, l }: Brush, x: number, y: number, h: number, dx: number, violet: boolean) {
  const a = violet ? lilac : ice,
    b = violet ? purple : blue,
    c = violet ? plum : ocean;
  p(c, x - 5, y, x - 5 + dx, y - h + 6, x + dx, y - h, x + 5 + dx, y - h + 7, x + 4, y);
  p(b, x - 5, y, x - 5 + dx, y - h + 6, x + dx, y - h, x + 1 + dx, y - h + 10, x, y);
  p(a, x - 5 + dx, y - h + 6, x + dx, y - h, x + 2 + dx, y - h + 9);
  l(a, x - 2 + dx, y - h + 8, x - 3, y - 2);
  l(white, x - 2 + dx, y - h + 3, x + dx, y - h);
}
function rock({ p, l, r }: Brush, x: number, y: number) {
  p(iron, x, y, x + 1, y - 5, x + 6, y - 11, x + 13, y - 12, x + 19, y - 3, x + 18, y);
  p(stone, x, y - 1, x + 1, y - 5, x + 6, y - 11, x + 13, y - 11, x + 16, y - 6, x + 13, y - 2);
  p(light, x + 1, y - 5, x + 6, y - 11, x + 13, y - 12, x + 10, y - 7);
  l(steel, x + 5, y - 10, x + 10, y - 12);
  r(light, x + 3, y - 4, 3);
  r(iron, x + 11, y - 6, 2);
}
function trail({ r, l }: Brush, x: number, y: number, h: number) {
  r(earth, x, y, 5, h);
  r(bark, x + 1, y, 3, h - 1);
  r(tan, x + 1, y, 1, h - 2);
  r(sand, x, y, 5);
  l(earth, x + 2, y + 4, x + 3, y + 6);
}

export const wilds = {
  OldOak: wild(
    draw(60, 57, (b) => {
      const { p, r } = b;
      p(shadow, 5, 22, 17, 8, 39, 6, 53, 16, 48, 26, 32, 32, 15, 31);
      wood(b, 29, 55);
      for (const [x, y] of [
        [2, 17],
        [40, 16],
        [9, 21],
        [32, 19],
        [20, 20],
        [15, 8],
        [30, 4],
        [41, 10],
        [1, 13],
        [8, 6],
        [20, 1],
        [21, 11],
        [34, 12],
        [10, 15],
      ] as const)
        canopy(b, x, y);
      r(leaf, 16, 31, 2);
      r(pine, 38, 29, 2, 5);
      r(moss, 39, 34, 2, 2);
      p(moss, 20, 55, 14, 50, 21, 53, 22, 47, 25, 55);
      r(leaf, 20, 51, 1, 4);
    }),
  ),
  RiverWillow: wild(
    draw(55, 58, (b) => {
      const { p, r, l } = b;
      wood(b, 27, 56);
      p(pine, 3, 14, 14, 6, 36, 5, 50, 13, 45, 19, 26, 22, 8, 18);
      for (const [x, y] of [
        [1, 10],
        [7, 6],
        [15, 2],
        [26, 1],
        [34, 6],
        [37, 12],
        [20, 8],
        [8, 10],
      ] as const)
        canopy(b, x, y);
      for (const x of [2, 5, 8, 10, 15, 18, 20, 25, 35, 38, 41, 45, 48, 51]) {
        const y = x === 25 ? 24 : 29 + ((x * 7) % 14);
        r(moss, x, 17, 2, y - 17);
        l(fern, x, 17, x + 1, y - 2);
        for (let i = 20; i < y; i += 4) {
          r(leaf, x - 1, i, 2, 2);
          r(pine, x + 1, i + 1, 1, 3);
        }
      }
    }),
  ),
  FrostFir: wild(
    draw(42, 60, ({ r, p, l }) => {
      r(earth, 18, 36, 7, 23);
      r(tan, 19, 44, 3, 15);
      r(bark, 21, 44, 2, 12);
      for (const [y, w] of [
        [46, 19],
        [35, 16],
        [24, 12],
        [13, 8],
      ] as const) {
        p(shadow, 21, y - 12, 21 - w, y + 2, 13, y, 11, y + 4, 22, y + 2, 25, y + 5, 21 + w, y + 2);
        p(
          pine,
          21,
          y - 12,
          21 - w,
          y + 1,
          16,
          y - 2,
          15,
          y + 2,
          23,
          y - 1,
          26,
          y + 3,
          21 + w,
          y + 1,
        );
        p(frost, 21, y - 12, 22 - w, y, 18, y - 4, 16, y, 23, y - 4, 27, y, 20 + w, y);
        p(ice, 21, y - 12, 22 - w, y, 17, y - 5, 15, y - 1, 22, y - 5, 28, y - 2);
        l(white, 21, y - 12, 22 - w, y);
      }
    }),
  ),
  PalmTree: wild(
    draw(50, 54, ({ p, r, l }) => {
      p(earth, 17, 52, 21, 28, 24, 12, 28, 12, 25, 33, 25, 52);
      p(tan, 18, 52, 22, 28, 24, 12, 26, 12, 23, 33, 22, 52);
      for (let y = 18; y < 51; y += 5) {
        const x = 24 - Math.floor((y - 15) / 6);
        l(bark, x, y, x + 4, y + 1);
        r(sand, x, y - 1, 2);
      }
      for (const s of [-1, 1]) {
        const a = 25 + s * 22,
          top = s === 1 ? 4 : 1;
        p(
          pine,
          25,
          14,
          25 + s * 10,
          top,
          25 + s * 17,
          top,
          25 + s * 22,
          top + 5,
          25 + s * 12,
          top + 5,
        );
        l(leaf, 25, 13, 25 + s * 11, top + 1);
        l(lime, 25 + s * 11, top + 1, 25 + s * 17, top + 1);
        p(moss, 25, 13, 25 + s * 10, 10, a, 14, a, 23, a - s * 5, 17, a - s * 6, 20, a - s * 9, 16);
        l(leaf, 25, 13, 25 + s * 10, 11);
        l(leaf, 25 + s * 10, 11, a, 15);
        p(pine, 25, 14, 25 + s * 13, 18, 25 + s * 14, 28, 25 + s * 6, 20, 25 + s * 5, 23);
        l(leaf, 25, 14, 25 + s * 12, 19);
      }
      r(brown, 23, 14, 7, 4);
      r(bark, 24, 14, 3, 3);
    }),
  ),
  BambooGrove: wild(
    draw(37, 52, ({ r, p, l }) => {
      for (const [x, top] of [
        [7, 8],
        [18, 1],
        [26, 13],
      ] as const) {
        r(pine, x, top, 5, 51 - top);
        r(moss, x, top, 4, 51 - top);
        r(leaf, x + 1, top, 1, 50 - top);
        for (let y = top + 1; y < 49; y += 10) {
          r(shadow, x - 1, y, 7, 2);
          r(lime, x - 1, y, 6);
          if (y > 36) continue;
          const s = y % 3 ? -1 : 1;
          p(fern, x + 2, y, x + 2 + s * 6, y + 2, x + 2 + s * 7, y + 8);
          l(lime, x + 2, y, x + 2 + s * 6, y + 4);
        }
      }
    }),
  ),
  Saguaro: wild(
    draw(26, 43, ({ r, o, l }) => {
      for (const [x, y, h, w] of [
        [1, 11, 13, 6],
        [19, 15, 16, 6],
        [9, 2, 40, 8],
      ] as const) {
        o(pine, x, y, w, 8);
        r(pine, x, y + 4, w, h - 4);
        r(moss, x + 1, y + 1, w - 3, h - 2);
        r(leaf, x + 1, y + 2, 1, h - 4);
        for (let i = y + 4; i < y + h - 3; i += 5) r(lime, x + 3, i);
      }
      for (const [x, y] of [
        [2, 21],
        [16, 28],
      ] as const) {
        r(pine, x, y, 8, 5);
        r(moss, x, y, 8, 3);
        r(leaf, x, y, 7);
      }
      l(red, 3, 12, 1, 9);
      r(orange, 3, 9, 2, 4);
      r(coral, 4, 10, 2);
    }),
  ),
  Bracken: wild(
    draw(32, 21, ({ l, p, r }) => {
      for (const [ex, ey] of [
        [7, 6],
        [1, 11],
        [18, 1],
        [25, 5],
        [30, 13],
      ] as const) {
        const mid = Math.floor((16 + ex) / 2),
          s = ex < 16 ? -1 : 1;
        p(moss, 16, 18, mid, ey + 1, ex, ey, mid + s, ey + 6);
        l(leaf, 16, 18, mid, ey + 1);
        l(lime, mid, ey + 1, ex, ey);
        r(pine, mid, ey + 4, 2, 2);
      }
    }),
  ),
  TallReeds: wild(
    draw(30, 30, ({ l, p, r }) => {
      for (const x of [3, 10, 16, 21, 26]) {
        const y = 1 + ((x * 7) % 10);
        l(leaf, x, y, x + 2, 28);
        r(brown, x - 1, y, 3, 8);
        r(tan, x - 1, y, 2, 6);
        r(gold, x, y, 2);
        p(moss, x, 28, x - 2, 14, x + 2, 23);
        p(fern, x, 28, x + 2, 17, x + 1, 28);
      }
      r(pine, 3, 27, 24, 2);
      r(leaf, 8, 27, 9);
    }),
  ),
  TimberStump: wild(
    draw(34, 22, ({ p, o, l, r }) => {
      p(earth, 1, 20, 7, 11, 7, 5, 26, 5, 26, 12, 32, 20, 21, 19, 18, 20, 9, 19);
      p(bark, 3, 19, 8, 12, 8, 5, 24, 6, 23, 15, 28, 19, 18, 18, 12, 19, 11, 15);
      for (const x of [9, 12, 17, 21, 24]) l(x % 2 ? tan : brown, x, 7, x - 1, 16);
      o(earth, 6, 1, 21, 8);
      o(tan, 7, 1, 19, 7);
      o(sand, 9, 2, 15, 5);
      o(bark, 11, 3, 11, 3);
      r(tan, 13, 4, 7);
      r(moss, 5, 8, 6, 3);
      r(leaf, 6, 7, 4, 2);
      r(lime, 6, 7, 2);
    }),
  ),
  FallenLog: wild(
    draw(47, 19, ({ r, p, o, l }) => {
      r(earth, 6, 6, 34, 12);
      o(earth, 1, 5, 12, 13);
      r(bark, 4, 6, 36, 10);
      for (const y of [7, 10, 14]) {
        r(tan, 5, y, 31);
        r(brown, y + 2, y + 1, 16);
      }
      p(brown, 10, 7, 8, 2, 9, 1, 16, 7);
      l(tan, 10, 3, 15, 7);
      o(earth, 33, 5, 13, 13);
      o(sand, 34, 6, 11, 11);
      o(bark, 36, 8, 7, 7);
      o(tan, 37, 9, 5, 5);
      r(brown, 39, 11, 2);
      for (const x of [3, 10, 21, 25]) {
        o(moss, x, 4, 8, 5);
        r(leaf, x + 1, 4, 5, 2);
        r(lime, x + 2, 4, 3);
      }
    }),
  ),
  MossRock: wild(
    draw(41, 26, (b) => {
      const { o, r } = b;
      rock(b, 9, 16);
      rock(b, 20, 23);
      rock(b, 1, 24);
      rock(b, 13, 24);
      for (const x of [11, 15, 20]) {
        o(moss, x, 2, 8, 6);
        o(leaf, x + 1, 1, 6, 4);
        r(lime, x + 2, 1, 3);
      }
      r(moss, 22, 7, 2, 3);
      r(leaf, 24, 6, 2, 5);
      r(moss, 5, 13, 9, 3);
      r(leaf, 7, 12, 5, 2);
    }),
  ),
  Amethyst: wild(
    draw(
      37,
      32,
      (b, f) => {
        crystal(b, 12, 28, 20, -6, true);
        crystal(b, 23, 28, 21, 7, true);
        crystal(b, 18, 29, 28, 1, true);
        crystal(b, 9, 30, 13, -1, true);
        b.shine(f ? 24 : 15, f ? 12 : 8);
      },
      2,
      30,
    ),
  ),
  IceSpire: wild(
    draw(28, 40, (b) => {
      crystal(b, 11, 38, 37, -3, false);
      crystal(b, 19, 38, 22, 2, false);
      crystal(b, 8, 38, 14, -2, false);
      b.r(ice, 5, 37, 17, 2);
    }),
  ),
  FloatingIsle: wild(
    draw(62, 32, ({ p, r, l }) => {
      p(earth, 1, 4, 60, 4, 53, 15, 48, 15, 42, 22, 38, 18, 32, 30, 24, 23, 21, 25, 16, 15, 9, 17);
      p(bark, 3, 6, 52, 7, 40, 14, 35, 11, 30, 24, 24, 16, 18, 19, 14, 12, 8, 14);
      p(tan, 5, 5, 37, 7, 26, 12, 21, 10, 16, 15, 11, 10);
      r(pine, 2, 4, 58, 4);
      r(moss, 1, 3, 60, 3);
      r(fern, 3, 2, 56, 3);
      r(leaf, 5, 1, 52, 2);
      for (const x of [6, 14, 23, 36, 47, 51]) {
        const h = 4 + (x % 7);
        r(moss, x, 4, 3, h);
        r(leaf, x, 3, 2, h - 2);
        r(lime, x, 1, 3);
      }
      l(earth, 30, 12, 32, 18);
      r(tan, 26, 17, 1, 3);
      r(brown, 18, 17, 3);
    }),
  ),
  Waterfall: wild(
    draw(
      44,
      61,
      (b, f) => {
        const { r, o } = b;
        r(ocean, 7, 1, 30, 53);
        r(blue, 8, 1, 26, 54);
        r(frost, 10, 1, 18, 53);
        r(aqua, 15, 1, 7, 53);
        r(ice, 10, 1, 3, 54);
        for (const x of [9, 13, 17, 21, 25, 29, 34])
          for (let j = 0; j < 3; j++) {
            const y = 1 + ((x * 11 + 4 * f + j * 16) % 48);
            r(x % 3 ? ice : white, x, y, 2, 7);
          }
        for (const x of [1, 13, 28, 21, 6]) {
          const y = 49 + ((x + f) % 3);
          o(blue, x, y, 15, 9);
          o(ice, x, y - 1, 14, 7);
          r(white, x + 2, y, 6);
        }
        r(ice, 2, 59, 37);
        r(white, 12, 57, 19);
        r(ice, 5, 45 - f, 2, 2);
        r(ice, 38, 42 + f, 2, 3);
      },
      4,
      7,
    ),
  ),
  LavaVent: {
    ...wild(
      draw(
        39,
        24,
        ({ p, r, l }, f) => {
          p(iron, 1, 22, 8, 14, 12, 10, 25, 10, 32, 17, 37, 22);
          p(stone, 1, 22, 8, 15, 16, 11, 24, 11, 11, 21);
          l(light, 4, 20, 12, 11);
          p(red, 10, 11, 16, 8, 14, 3 + f, 19, 8, 24, 1 + f, 23, 8, 27, 11, 22, 16, 14, 16);
          r(orange, 12, 10, 14, 3);
          r(gold, 14, 10, 10, 2);
          p(orange, 15, 12, 21, 12, 17, 16, 19, 22, 11, 22);
          l(lemon, 17, 13, 14, 20);
          r(orange, 8, 4 + f, 2, 2);
          r(gold, 28, 6 - f, 2, 2);
        },
        4,
        8,
      ),
    ),
    behavior: "Hazard",
  } satisfies Entry,

  CanvasTent: camp(
    draw(47, 32, ({ p, r, l }) => {
      p(earth, 1, 29, 14, 2, 31, 2, 45, 30);
      p(clay, 14, 3, 31, 3, 44, 28, 28, 28);
      p(tan, 14, 3, 29, 3, 39, 24, 26, 24);
      p(sand, 2, 28, 14, 4, 26, 28);
      p(earth, 6, 28, 14, 11, 21, 28);
      p(ink, 9, 28, 15, 14, 20, 28);
      p(cream, 15, 10, 20, 18, 22, 26, 18, 20);
      l(cream, 15, 4, 29, 4);
      l(earth, 19, 6, 29, 27);
      l(sand, 25, 6, 34, 25);
      r(clay, 10, 5, 10, 2);
      r(brown, 13, 1, 3, 4);
      r(earth, 1, 26, 2, 5);
      r(earth, 43, 26, 2, 5);
    }),
  ),
  Campfire: camp(
    draw(
      27,
      25,
      (b, f) => {
        const { p, o, r, l } = b;
        for (const x of [3, 10, 16]) o(stone, x, 18, 8, 6);
        p(earth, 2, 16, 23, 20, 24, 23, 2, 19);
        p(bark, 25, 16, 2, 20, 2, 22, 25, 19);
        l(tan, 4, 20, 24, 16);
        p(red, 6, 17, 4, 8 + f, 9, 12, 13 + f, 1, 16, 10, 21, 6 + f, 20, 17, 15, 20, 10, 19);
        p(orange, 7, 17, 6, 12, 10, 14, 13, 5 + f, 17, 14, 20, 11, 17, 18, 12, 19);
        p(lemon, 9, 17, 13, 10 + f, 15, 15, 17, 14, 15, 18, 12, 19);
        r(gold, 5, 5 - f, 2);
        r(orange, 19, 4 - f);
      },
      4,
      8,
    ),
  ),
  TrailSign: camp(
    draw(28, 31, (b) => {
      const { p, r, l } = b;
      trail(b, 11, 1, 29);
      p(earth, 1, 4, 20, 4, 26, 10, 20, 16, 1, 16);
      p(tan, 1, 4, 19, 4, 25, 10, 19, 15, 1, 15);
      r(sand, 2, 4, 18);
      r(bark, 1, 13, 19);
      r(cream, 5, 9, 14, 2);
      p(cream, 15, 6, 20, 10, 15, 14);
      r(brown, 2, 6, 2, 2);
      r(brown, 2, 12, 2, 2);
      l(earth, 11, 20, 15, 22);
    }),
  ),
  RopeBridge: camp(
    draw(64, 28, (b) => {
      const { r, l } = b;
      for (const x of [1, 58]) trail(b, x, 1, 26);
      for (let x = 4; x < 58; x += 6) {
        const y = 14 + Math.round(6 * (1 - ((x - 31) / 28) ** 2));
        r(earth, x, y, 6, 4);
        r(tan, x, y, 5, 3);
        r(sand, x, y, 5);
        r(bark, x + 2, y + 1, 2);
        r(brown, x, y - 10, 1, 10);
        l(bark, x, y - 10, x + 6, y - 10 + Math.round((31 - x) / 12));
        l(sand, x, y - 11, x + 6, y - 11 + Math.round((31 - x) / 12));
      }
    }),
  ),
  Canoe: camp(
    draw(54, 21, ({ p, r, l }) => {
      p(earth, 1, 7, 9, 10, 44, 10, 52, 7, 47, 17, 42, 19, 10, 19, 5, 16);
      p(clay, 2, 8, 11, 11, 44, 11, 51, 8, 45, 17, 8, 17);
      r(tan, 8, 12, 38, 3);
      r(sand, 9, 11, 36);
      for (const x of [11, 19, 27, 35]) p(earth, x, 12, x + 3, 15, x + 6, 12);
      for (let i = 0; i < 2; i++) l(i ? bark : sand, 18, 1 + i, 42, 17 + i);
      p(tan, 35, 13, 36, 10, 47, 16, 44, 19);
      l(sand, 37, 12, 45, 17);
    }),
  ),
  Barrel: camp(
    draw(21, 25, ({ p, r, o, l }) => {
      p(earth, 3, 2, 17, 2, 19, 7, 19, 18, 17, 23, 3, 23, 1, 18, 1, 7);
      r(bark, 3, 4, 14, 19);
      for (const x of [4, 8, 12, 16]) {
        r(earth, x, 5, 1, 18);
        r(tan, x + 1, 6, 1, 16);
      }
      o(earth, 3, 1, 15, 5);
      o(tan, 4, 1, 13, 4);
      r(sand, 6, 2, 8);
      l(bark, 8, 1, 9, 4);
      for (const y of [6, 17]) {
        r(iron, 1, y, 19, 3);
        r(stone, 2, y, 16, 2);
        r(light, 3, y, 8);
        r(iron, 5, y + 1);
        r(iron, 14, y + 1);
      }
    }),
  ),
  WoodenCart: camp(
    draw(47, 28, ({ r, l, p, o }) => {
      p(earth, 2, 5, 33, 5, 29, 19, 6, 19);
      for (const y of [5, 10, 15]) {
        const n = (y - 5) / 5;
        r(tan, 2 + n, y, 31 - 2 * n, 4);
        r(sand, 2 + n, y, 31 - 2 * n);
        r(bark, 10, y + 2, 7);
      }
      for (const x of [5, 25]) {
        r(bark, x, 3, 4, 17);
        r(sand, x, 3, 1, 16);
        r(iron, x + 1, 6, 2, 2);
      }
      l(earth, 28, 17, 45, 10);
      l(bark, 28, 16, 45, 9);
      o(iron, 11, 12, 15, 15);
      o(earth, 12, 13, 13, 13);
      o(tan, 13, 14, 11, 11);
      o(earth, 14, 15, 9, 9);
      r(bark, 18, 14, 1, 11);
      r(bark, 13, 19, 11);
      l(bark, 15, 16, 21, 22);
      l(bark, 21, 16, 15, 22);
      o(light, 17, 18, 3, 3);
    }),
  ),
  WaterWell: camp(
    draw(40, 43, ({ p, r, o, l }) => {
      r(iron, 4, 26, 31, 16);
      for (let y = 27; y <= 37; y += 5)
        for (let x = y === 32 ? 7 : 5; x < 31; x += 7) {
          r(stone, x, y, 6, 4);
          r(light, x, y, 6);
        }
      o(iron, 3, 22, 34, 10);
      o(light, 3, 21, 34, 9);
      o(ink, 6, 23, 28, 5);
      r(ocean, 11, 26, 17);
      for (const x of [7, 30]) {
        r(earth, x, 7, 4, 21);
        r(tan, x, 7, 2, 20);
      }
      r(bark, 10, 15, 24, 4);
      r(sand, 11, 15, 20);
      for (const x of [14, 16, 18, 20, 22]) r(cream, x, 14, 1, 6);
      r(cream, 20, 18, 1, 6);
      r(earth, 17, 22, 7, 5);
      r(tan, 18, 22, 5, 4);
      r(stone, 17, 23, 7);
      p(earth, 1, 12, 17, 1, 23, 1, 38, 12);
      p(clay, 2, 10, 17, 1, 23, 1, 36, 10);
      l(orange, 4, 9, 17, 1);
      r(bark, 2, 11, 36);
      r(coral, 12, 7, 14);
    }),
  ),
};
