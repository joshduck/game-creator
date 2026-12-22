// Original village and dungeon pieces. Windows, masonry, battlements and
// roof pitches repeat at the same scale across buildings.
import type { Entry } from "./index";
import {
  aqua,
  type Brush,
  bark,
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
  navy,
  ocean,
  orange,
  plum,
  purple,
  red,
  sand,
  tan,
  teal,
  white,
} from "./ink";

const shade = "#363453",
  iron = "#4d536e",
  stone = "#80879d",
  light = "#bbc3c8",
  brick = "#994441",
  tile = "#bf5742",
  timber = "#65394a",
  glass = "#3e7091";
const village = (art: Drawing): Entry => ({ art, group: "Village", behavior: "Still" });
const dungeon = (
  art: Drawing,
  behavior: Entry["behavior"] = "Still",
  props?: Entry["props"],
): Entry => ({ art, group: "Ruins", behavior, props });

function bricks({ r }: Brush, x: number, y: number, w: number, h: number) {
  r(iron, x, y, w, h);
  for (let j = 0; j < h; j += 6) {
    for (let i = j % 12 === 0 ? 0 : -5; i < w; i += 10) {
      const a = Math.max(0, i),
        width = Math.min(w - 1, i + 9) - a;
      if (width <= 0) continue;
      r((i + 3 * j) % 7 === 0 ? "#737890" : stone, x + a, y + j, width, Math.min(5, h - j));
      r(light, x + a, y + j, width);
    }
  }
  r(light, x, y, 1, h);
  r(shade, x + w - 1, y, 1, h);
}
function windowLight({ r, o }: Brush, x: number, y: number) {
  o(timber, x, y, 9, 9);
  r(timber, x, y + 4, 9, 8);
  r(orange, x + 1, y + 4, 7, 6);
  r(gold, x + 2, y + 2, 5, 8);
  r(lemon, x + 2, y + 3, 2, 6);
  r(timber, x + 4, y + 1, 1, 10);
  r(timber, x + 1, y + 5, 7);
  r(bark, x - 1, y + 11, 11, 2);
  r(sand, x - 1, y + 11, 10);
}
function oakDoor({ r, o }: Brush, x: number, y: number) {
  o(ink, x, y, 13, 13);
  r(ink, x, y + 6, 13, 14);
  for (const i of [1, 4, 7, 10]) {
    const top = i === 1 || i === 10 ? 5 : 2;
    r(bark, x + i, y + top, 2, 19 - top);
    r(tan, x + i, y + top, 1, 19 - top);
  }
  for (const i of [7, 15]) {
    r(timber, x + 1, y + i, 11, 2);
    r(sand, x + 2, y + i);
    r(sand, x + 10, y + i);
  }
  r(gold, x + 8, y + 11, 2, 2);
}
function battlements({ r }: Brush, x: number, y: number, n: number) {
  const w = n * 10 - 3;
  r(shade, x, y + 5, w, 8);
  r(stone, x, y + 6, w, 4);
  r(light, x, y + 9, w);
  for (let i = 0; i < n; i++) {
    const xx = x + i * 10;
    r(iron, xx, y, 7, 7);
    r(stone, xx, y, 6, 6);
    r(light, xx, y, 6);
    r(light, xx, y, 1, 5);
    r(iron, xx + 1, y + 10, 4, 5);
    r(stone, xx + 1, y + 11, 3, 3);
  }
}
function cap({ p, r, l }: Brush, x: number, y: number, w: number, h: number) {
  p(timber, x, y, x + w, y, x + Math.floor(w / 2), y - h);
  p(tile, x + 2, y - 2, x + Math.floor(w / 2), y - h, x + w - 2, y - 2);
  p(brick, x + Math.floor(w / 2), y - h, x + w - 2, y - 2, x + Math.floor(w / 2) + 4, y - 2);
  for (let j = 5; j < h; j += 5) {
    const gap = Math.ceil((j * w) / (2 * h));
    r(timber, x + gap, y - j, w - 2 * gap + 1);
    r(coral, x + gap + 1, y - j + 1, Math.max(2, Math.floor(w / 2) - gap - 1));
  }
  l(orange, x + 1, y - 1, x + Math.floor(w / 2), y - h);
  r(bark, x, y, w + 1);
  r(timber, x, y + 1, w + 1, 2);
}
function banner({ r, p, l }: Brush, x: number, y: number) {
  r(timber, x, y, 3, 20);
  r(sand, x, y, 1, 20);
  p(brick, x + 3, y + 1, x + 19, y + 3, x + 13, y + 7, x + 18, y + 11, x + 3, y + 9);
  p(red, x + 3, y + 1, x + 17, y + 3, x + 11, y + 6, x + 16, y + 9, x + 3, y + 7);
  l(coral, x + 3, y + 1, x + 13, y + 2);
  p(gold, x + 6, y + 5, x + 8, y + 3, x + 10, y + 5, x + 8, y + 7);
}
export const ruins = {
  Cottage: village(
    draw(61, 55, (b) => {
      const { r, p, l } = b;
      bricks(b, 6, 41, 49, 13);
      r(sand, 6, 23, 49, 26);
      r(tan, 6, 23, 49, 6);
      for (const x of [6, 20, 39, 52]) {
        r(timber, x, 24, 3, 26);
        r(bark, x, 25, 1, 24);
      }
      r(timber, 6, 48, 49, 2);
      bricks(b, 41, 3, 9, 16);
      r(ink, 40, 3, 11, 4);
      r(stone, 40, 3, 11, 2);
      cap(b, 1, 25, 58, 24);
      p(timber, 18, 27, 30, 13, 42, 27);
      p(cream, 20, 27, 30, 15, 40, 27);
      l(tan, 21, 26, 30, 15);
      r(bark, 18, 27, 25, 2);
      windowLight(b, 26, 17);
      windowLight(b, 10, 32);
      windowLight(b, 42, 32);
      oakDoor(b, 24, 34);
      for (const x of [9, 41]) {
        r(moss, x, 42, 11, 3);
        r(leaf, x + 1, 42, 9, 2);
        r(coral, x + 2, 41, 2, 2);
        r(red, x + 7, 41, 2, 2);
      }
    }),
  ),
  Windmill: village(
    draw(60, 65, (b) => {
      const { p, r, l, o } = b;
      p(tan, 12, 63, 21, 16, 39, 16, 47, 63);
      p(cream, 14, 60, 22, 17, 35, 17, 40, 60);
      r(timber, 14, 48, 32, 2);
      r(bark, 18, 28, 23, 2);
      cap(b, 16, 18, 27, 14);
      oakDoor(b, 24, 44);
      for (let i = 0; i < 4; i++) {
        // Hub-relative quarter turns preserve exact corners on all blades.
        const rotate = (x: number, y: number): [number, number] =>
          i === 0
            ? [30 + x, 29 + y]
            : i === 1
              ? [30 - y, 29 + x]
              : i === 2
                ? [30 - x, 29 - y]
                : [30 + y, 29 - x];
        p(timber, ...rotate(-2, -1), ...rotate(23, 20), ...rotate(22, 22), ...rotate(-1, 1));
        p(bark, ...rotate(9, 6), ...rotate(23, 20), ...rotate(27, 15), ...rotate(13, 3));
        p(sand, ...rotate(10, 6), ...rotate(23, 19), ...rotate(26, 15), ...rotate(13, 4));
        for (let k = 12; k < 24; k += 4) l(bark, ...rotate(k, k - 3), ...rotate(k + 3, k - 7));
      }
      o(timber, 25, 24, 11, 11);
      o(bark, 26, 25, 9, 9);
      o(gold, 28, 27, 5, 5);
    }),
  ),
  BeaconTower: village(
    draw(35, 67, (b) => {
      const { r, p, o, l } = b;
      bricks(b, 2, 59, 31, 7);
      p(light, 5, 58, 10, 19, 24, 19, 29, 58);
      p(cream, 6, 58, 11, 19, 19, 19, 22, 58);
      for (const y of [28, 46]) {
        const x = y === 28 ? 9 : 7;
        p(brick, x, y, 34 - x, y, 35 - x, y + 8, x - 1, y + 8);
        p(red, x, y, 20, y, 21, y + 8, x - 1, y + 8);
      }
      r(iron, 5, 21, 25, 3);
      r(stone, 5, 21, 25);
      r(shade, 10, 8, 15, 13);
      r(orange, 12, 9, 11, 11);
      o(gold, 12, 10, 11, 10);
      o(lemon, 14, 11, 7, 7);
      o(white, 16, 12, 4, 4);
      r(iron, 17, 1, 1, 5);
      for (const x of [6, 13, 21, 28]) r(iron, x, 16, 1, 5);
      r(iron, 5, 16, 25);
      p(iron, 6, 9, 17, 4, 28, 9);
      l(light, 7, 8, 17, 4);
      r(ink, 15, 38, 4, 6);
      r(glass, 16, 39, 2, 4);
    }),
  ),
  ClockTower: village(
    draw(38, 65, (b) => {
      const { r, o, l } = b;
      bricks(b, 6, 18, 26, 46);
      r(iron, 3, 38, 32, 5);
      r(light, 3, 38, 32);
      cap(b, 1, 18, 35, 17);
      o(timber, 9, 19, 20, 20);
      o(tan, 10, 20, 18, 18);
      o(cream, 11, 21, 16, 16);
      r(timber, 18, 21, 2, 2);
      r(timber, 18, 35, 2, 2);
      r(timber, 12, 28, 1, 2);
      r(timber, 25, 28, 1, 2);
      l(brick, 18, 29, 23, 24);
      r(timber, 18, 24, 1, 6);
      o(bark, 17, 27, 4, 4);
      windowLight(b, 9, 46);
      windowLight(b, 20, 46);
    }),
  ),
  MarketStall: village(
    draw(51, 40, ({ p, r, o }) => {
      for (const x of [5, 41]) {
        r(timber, x, 1, 5, 38);
        r(tan, x + 1, 2, 2, 36);
      }
      r(bark, 4, 2, 43, 4);
      for (let i = 0; i < 7; i++) {
        const x = i * 7 + 1,
          a = 5 + 6 * i;
        p(i % 2 ? sand : brick, x, 12, a, 3, a + 5, 3, x + 6, 12);
        p(i % 2 ? cream : red, x + 1, 10, a, 3, a + 4, 3, x + 5, 10);
        o(i % 2 ? sand : brick, x, 9, 7, 7);
        r(i % 2 ? cream : coral, x, 10, 7, 3);
      }
      for (let i = 0; i < 3; i++) {
        const x = 6 + i * 13,
          c = i === 0 ? red : i === 1 ? orange : leaf;
        for (const j of [0, 6, 3]) {
          const y = j === 3 ? 18 : 21;
          o(timber, x + j, y, 6, 6);
          o(c, x + j, y, 5, 5);
          r(cream, x + j + 1, y + 1, 2);
        }
      }
      r(timber, 2, 26, 47, 13);
      for (let x = 4; x < 46; x += 6) {
        r(bark, x, 28, 5, 10);
        r(tan, x, 28, 1, 9);
      }
      r(tan, 2, 26, 47, 3);
      r(sand, 2, 26, 47);
      r(iron, 19, 30, 13, 6);
      r(gold, 20, 31, 11, 4);
      r(timber, 22, 32, 7, 2);
    }),
  ),
  CastleKeep: village(
    draw(45, 64, (b) => {
      const { r } = b;
      banner(b, 20, 1);
      bricks(b, 8, 23, 29, 40);
      battlements(b, 4, 17, 4);
      for (const x of [12, 21, 30]) {
        r(shade, x, 34, 4, 10);
        r(gold, x + 1, 35, 2, 7);
      }
      bricks(b, 5, 55, 35, 8);
      oakDoor(b, 16, 43);
    }),
  ),
  CastleWall: village(
    draw(49, 35, (b) => {
      bricks(b, 3, 10, 43, 24);
      battlements(b, 1, 1, 5);
      for (const x of [5, 36]) bricks(b, x, 16, 8, 18);
    }),
  ),
  StoneArch: dungeon(
    draw(52, 51, (b) => {
      const { r, o, g, l } = b;
      o(iron, 2, 2, 48, 45);
      r(iron, 2, 25, 48, 25);
      o(stone, 3, 2, 46, 39);
      o(light, 5, 2, 42, 37);
      o(shade, 9, 9, 34, 34);
      // Carve out the opening, including the round crown of the arch.
      g.save();
      g.globalCompositeOperation = "destination-out";
      o(ink, 12, 12, 28, 30);
      r(ink, 12, 26, 28, 24);
      g.restore();
      for (const x of [2, 40]) {
        bricks(b, x, 22, 10, 28);
        r(stone, x - 1, 21, 12, 4);
        r(light, x - 1, 21, 12);
        r(iron, x - 1, 24, 12);
        r(iron, x - 1, 46, 12, 4);
        r(light, x - 1, 46, 12);
      }
      for (const s of [-1, 1]) {
        l(iron, 26 + s * 16, 6, 26 + s * 10, 14);
        l(iron, 26 + s * 21, 13, 26 + s * 13, 18);
      }
      r(stone, 21, 1, 10, 11);
      r(iron, 21, 11, 10);
      r(light, 22, 2, 7, 8);
      r(ocean, 24, 4, 4, 4);
      r(aqua, 25, 4, 2, 3);
    }),
  ),
  FallenPillar: dungeon(
    draw(28, 41, (b) => {
      const { p, r, l } = b;
      bricks(b, 2, 34, 24, 6);
      r(light, 4, 31, 20, 3);
      r(iron, 4, 33, 20);
      p(iron, 6, 30, 6, 7, 10, 9, 14, 4, 17, 6, 21, 1, 21, 30);
      p(stone, 6, 29, 6, 7, 10, 10, 14, 5, 17, 7, 19, 3, 19, 29);
      for (const x of [6, 10, 15]) {
        r(light, x, 10, 2, 18);
        r(iron, x + 2, 12, 1, 17);
      }
      l(shade, 13, 9, 17, 16);
      l(shade, 17, 16, 14, 20);
      l(shade, 14, 20, 20, 24);
      r(moss, 6, 7, 8, 3);
      r(leaf, 7, 6, 8, 2);
      r(moss, 7, 9, 2, 7);
      r(leaf, 8, 9, 1, 5);
      r(lime, 9, 6, 4);
    }),
  ),
  RuneGate: dungeon(
    draw(
      38,
      42,
      (b, f) => {
        const { p, o, r, l } = b;
        o(shade, 3, 2, 32, 39);
        o(plum, 6, 4, 26, 35);
        o(purple, 8, 6, 22, 33);
        o(lilac, 9, 8, 20, 31);
        o(navy, 11, 10, 16, 30);
        for (const x of [3, 28]) {
          bricks(b, x, 17, 7, 24);
          p(iron, x - 1, 17, x + 3, 8, x + 7, 17);
          p(light, x, 16, x + 3, 9, x + 3, 16);
          r(gold, x, 18, 7);
          r(gold, x, 36, 7);
          r(teal, x + 2, 21, 3, 12);
          r(aqua, x + 3, 24, 1, 8);
        }
        p(iron, 12, 5, 18, 1, 25, 5, 18, 13);
        p(gold, 14, 5, 18, 2, 23, 5, 18, 11);
        p(aqua, 15, 5, 18, 3, 22, 5, 18, 9);
        for (let i = 0; i < 4; i++) {
          const y = 14 + (((f + i) * 5) % 20);
          const x = i % 2 ? 15 : 22;
          r(i % 3 ? ice : aqua, x, y, 2, 2);
        }
        l(lilac, 11, 32, 18, 36);
        r(iron, 1, 38, 36, 3);
        r(light, 1, 38, 36);
      },
      4,
      9,
    ),
    "Exit",
    { target: "Next" },
  ),
  Torch: dungeon(
    draw(
      16,
      32,
      ({ p, r, l }, f) => {
        r(timber, 6, 11, 4, 20);
        r(tan, 6, 14, 2, 16);
        r(iron, 4, 24, 8, 4);
        r(light, 5, 24, 5);
        p(iron, 2, 13, 13, 13, 10, 20, 5, 20);
        r(stone, 3, 16, 10, 2);
        r(gold, 4, 19, 8);
        p(red, 1, 9 + f, 5, 11, 6 + f, 1, 11, 9, 13, 4 + f, 14, 12, 11, 15, 4, 15);
        p(orange, 3, 9 + f, 6, 10, 8, 5 + f, 11, 12, 12, 9, 11, 14, 5, 14);
        p(lemon, 5, 14, 7 + (f % 2), 9 + f, 10, 14);
        l(white, 7, 14, 8, 12);
      },
      4,
      7,
    ),
  ),
  FloorSpikes: dungeon(
    draw(32, 16, ({ r, p, l }) => {
      for (const x of [1, 11, 21]) {
        p(iron, x, 13, x + 5, 1, x + 9, 13);
        p(light, x + 1, 13, x + 5, 1, x + 5, 13);
        l(ice, x + 2, 10, x + 5, 1);
      }
      r(shade, 1, 12, 30, 3);
      r(stone, 1, 12, 30);
      for (const x of [3, 13, 23]) r(orange, x, 13, 5);
    }),
    "Hazard",
  ),
  BuzzSaw: dungeon(
    draw(
      26,
      26,
      ({ p, o, r }, f) => {
        for (let i = 0; i < 10; i++) {
          const point = (a: number, r: number): [number, number] => [
            Math.round(12.5 + Math.cos(a) * r),
            Math.round(12.5 + Math.sin(a) * r),
          ];
          const a = Math.PI * (i / 5 + f / 20);
          p(light, ...point(a, 8), ...point(a + 0.45, 12), ...point(a + 0.58, 8));
        }
        o(stone, 4, 4, 18, 18);
        o(iron, 6, 6, 14, 14);
        o(orange, 8, 8, 10, 10);
        o(gold, 9, 9, 7, 7);
        o(shade, 10, 10, 6, 6);
        r(light, 11, 11, 4, 3);
      },
      4,
      4,
    ),
    "Hazard",
  ),
  IronChain: dungeon(
    draw(10, 40, ({ r, o, g }) => {
      for (const y of [1, 15, 29]) {
        o(shade, 1, y, 8, 10);
        o(stone, 2, y, 6, 9);
        r(light, 2, y + 2, 1, 5);
        g.clearRect(4, y + 2, 2, 6);
      }
      for (const y of [8, 22]) {
        r(shade, 3, y, 4, 10);
        r(stone, 4, y, 2, 9);
        r(light, 4, y, 1, 6);
      }
    }),
  ),
  TreasureChest: dungeon(
    draw(26, 22, ({ r, p, o }) => {
      p(timber, 1, 20, 1, 6, 5, 2, 20, 2, 24, 6, 24, 20);
      r(bark, 2, 6, 22, 13);
      r(tan, 3, 5, 20, 4);
      r(timber, 1, 10, 24, 3);
      r(brown, 4, 15, 17);
      for (const x of [3, 19]) {
        r(orange, x, 4, 4, 16);
        r(gold, x, 4, 2, 15);
        r(lemon, x, 4, 1, 5);
        r(timber, x + 1, 7);
        r(timber, x + 1, 16);
      }
      r(orange, 4, 2, 18, 3);
      r(gold, 5, 2, 16, 2);
      r(sand, 6, 2, 11);
      r(gold, 1, 10, 24);
      r(gold, 1, 19, 24);
      o(timber, 8, 7, 10, 9);
      o(gold, 9, 8, 8, 7);
      r(lemon, 10, 9, 4);
      r(ink, 12, 10, 2, 4);
      r(ink, 11, 10, 4, 2);
    }),
    "Collect",
    { points: 25 },
  ),
  StoneLever: dungeon(
    draw(24, 22, ({ p, r, o, l }) => {
      p(iron, 1, 20, 5, 14, 18, 14, 22, 20);
      r(light, 5, 14, 14, 2);
      r(stone, 4, 16, 16, 3);
      p(ink, 4, 5, 6, 4, 14, 16, 10, 17);
      l(light, 5, 5, 11, 15);
      o(brick, 1, 1, 9, 9);
      o(red, 2, 1, 7, 7);
      r(cream, 3, 3, 3);
      o(shade, 8, 13, 7, 7);
      o(stone, 9, 14, 5, 5);
      r(light, 10, 15, 2);
    }),
  ),
  Runestone: dungeon(
    draw(
      24,
      35,
      ({ p, l, r }, f) => {
        p(iron, 2, 33, 4, 9, 9, 1, 14, 1, 20, 9, 21, 33);
        p(stone, 3, 32, 5, 9, 10, 2, 13, 2, 18, 9, 18, 32);
        p(shade, 6, 29, 7, 9, 11, 5, 16, 9, 16, 29);
        l(light, 5, 8, 9, 2);
        r(light, 5, 9, 1, 17);
        const c = f ? aqua : ice;
        p(c, 8, 15, 11, 10, 15, 15, 11, 20);
        p(ocean, 10, 15, 11, 13, 13, 15, 11, 17);
        r(c, 11, 18, 1, 8);
        l(c, 11, 23, 14, 20);
        r(iron, 1, 30, 22, 4);
        r(light, 1, 30, 22);
        r(moss, 2, 29, 6, 3);
        r(leaf, 2, 29, 4);
      },
      2,
      24,
    ),
    "Checkpoint",
  ),
  BouncingPad: dungeon(
    draw(
      28,
      16,
      ({ r, l, p }, f) => {
        r(shade, 1, 12, 26, 3);
        r(stone, 2, 12, 24);
        for (const x of [5, 16])
          for (let y = 5 + f; y < 12; y += 3) {
            l(light, x, y, x + 6, y + 2);
            l(stone, x + 6, y, x, y + 2);
          }
        r(timber, 1, 3 + f, 26, 4);
        r(tan, 1, 3 + f, 26, 2);
        r(gold, 4, 3 + f, 20);
        p(teal, 9, 6 + f, 13, 1 + f, 18, 6 + f);
        l(ice, 9, 6 + f, 13, 2 + f);
        l(ice, 13, 2 + f, 18, 6 + f);
      },
      2,
      16,
    ),
    "Bounce",
    { power: 455 },
  ),
};
