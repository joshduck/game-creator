// Original Expedition sprites. Keep the right-facing poses on one baseline,
// including the widest stride, so collision boxes stay still during animation.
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
  leaf,
  lemon,
  lilac,
  lime,
  moss,
  navy,
  orange,
  pine,
  plum,
  purple,
  red,
  sand,
  tan,
  teal,
  white,
} from "./ink";

const shadow = "#20243e",
  iron = "#444d69",
  slate = "#69829a",
  silver = "#a6c6d5",
  jade = "#35858a",
  rust = "#a74234";
const hero = (art: Drawing): Entry => ({ art, group: "Heroes", behavior: "Still" });
const monster = (art: Drawing, speed = 26): Entry => ({
  art,
  group: "Monsters",
  behavior: "Patrol",
  props: { range: 40, speed },
});

function stride({ r, l }: Brush, f: number, c: string, d: string) {
  const step = f === 1 ? 2 : f === 3 ? -2 : 0;
  for (const sign of [-1, 1]) {
    const x = sign === 1 ? 11 : 7,
      dx = step * sign;
    const y = dx < 0 ? 22 : 23;
    for (let k = 0; k < 4; k++) l(shadow, x + k, 17, x + k + dx, y);
    for (let k = 0; k < 2; k++) l(sign === 1 ? d : c, x + k + 1, 18, x + k + dx + 1, y - 1);
    r(shadow, x + dx, y - 1, 5, 3);
    r(d, x + dx + 1, y - 1, 3);
    r(c, x + dx + 2, y, 3);
  }
}
function torso(b: Brush, f: number, c: string, d: string, trim: string) {
  const { r, l, p } = b;
  stride(b, f, iron, slate);
  r(shadow, 7, 10, 9, 9);
  r(d, 8, 11, 7, 6);
  r(c, 11, 11, 4, 5);
  r(trim, 10, 11, 4);
  r(shadow, 7, 16, 9, 2);
  r(trim, 12, 16, 2, 2);
  const dx = f === 1 ? 2 : f === 3 ? -2 : 0;
  p(shadow, 6, 11, 10, 11, 9 - dx, 17, 5 - dx, 17);
  r(c, 6, 11, 4, 3);
  r(trim, 6, 11, 3);
  l(d, 7, 14, 7 - dx, 16);
  r(shadow, 5 - dx, 16, 5, 3);
  r(c, 6 - dx, 16, 3, 2);
  r(trim, 6 - dx, 16, 2);
  r(shadow, 15, 12, 2, 5);
  r(d, 15, 12, 1, 4);
  r(c, 15, 16, 2);
}
function cape({ p, l }: Brush, f: number, c: string, d: string) {
  const tail = f % 2;
  p(shadow, 7, 9, 11, 10, 6, 20, 1, 21 - tail, 3, 18, 2, 17);
  p(d, 7, 10, 9, 11, 5, 19, 2, 20 - tail, 4, 18, 3, 17);
  l(c, 7, 11, 3, 17);
  l(c, 6, 15, 4, 19 - tail);
}
function visor({ r, p }: Brush, c: string, d: string) {
  p(shadow, 6, 5, 8, 2, 14, 2, 16, 4, 16, 9, 14, 11, 8, 11, 6, 9);
  r(d, 7, 5, 9, 4);
  r(c, 8, 3, 7, 3);
  r(c, 7, 5, 5, 4);
  r(ice, 9, 3, 4);
  r(shadow, 10, 6, 7, 3);
  r(aqua, 11, 7, 5);
  r(ice, 14, 7, 2);
  r(d, 9, 9, 6, 2);
  r(c, 10, 9, 3);
  r(shadow, 13, 9, 1, 2);
}
function face({ r }: Brush, skin: string, shade: string, hair: string) {
  r(shadow, 7, 4, 9, 7);
  r(shade, 8, 5, 7, 5);
  r(skin, 11, 5, 4, 4);
  r(hair, 8, 5, 3, 3);
  r(shadow, 13, 6, 1, 2);
  r(skin, 15, 8);
  r(skin, 9, 8);
}
export const expedition = {
  Vanguard: hero(
    draw(
      20,
      26,
      (b, f) => {
        const { p, r, l } = b;
        cape(b, f, red, rust);
        torso(b, f, silver, slate, gold);
        visor(b, silver, slate);
        p(rust, 10, 2, 8, 1, 4, 1, 2, 5, 5, 3, 9, 4);
        l(coral, 4, 1, 8, 1);
        r(gold, 9, 2, 2, 3);
        r(ice, 6, 12, 3);
        r(iron, 11, 13, 3);
        r(gold, 12, 12, 1, 3);
      },
      4,
      9,
    ),
  ),
  Pathfinder: hero(
    draw(
      20,
      26,
      (b, f) => {
        const { r, p, l } = b;
        cape(b, f, leaf, pine);
        torso(b, f, moss, pine, sand);
        p(pine, 5, 7, 7, 2, 13, 1, 17, 5, 14, 11, 6, 10);
        p(moss, 5, 7, 8, 2, 13, 1, 16, 4, 11, 5, 8, 10);
        l(leaf, 8, 3, 13, 2);
        p(shadow, 9, 7, 12, 5, 16, 5, 15, 10, 10, 10);
        r(lemon, 12, 7, 2);
        r(lemon, 15, 7);
        l(bark, 6, 10, 15, 12);
        r(tan, 9, 10, 6);
        l(brown, 6, 14, 3, 5);
        r(sand, 2, 4, 2, 3);
      },
      4,
      9,
    ),
  ),
  Trailblazer: hero(
    draw(
      20,
      26,
      (b, f) => {
        const { r, l, p } = b;
        r(brown, 3, 8, 5, 10);
        r(bark, 4, 9, 3, 7);
        r(sand, 4, 10, 3, 2);
        torso(b, f, tan, bark, cream);
        face(b, sand, tan, brown);
        p(bark, 6, 5, 8, 1, 14, 1, 16, 5);
        r(tan, 8, 2, 6, 3);
        r(brown, 7, 4, 8);
        r(bark, 4, 5, 15);
        r(sand, 5, 4, 2);
        r(gold, 13, 4, 2);
        r(red, 7, 10, 9, 2);
        l(coral, 8, 10, 14, 10);
        l(brown, 11, 15, 15, 12);
      },
      4,
      9,
    ),
  ),
  StarPilot: hero(
    draw(
      20,
      26,
      (b, f) => {
        const { o, r } = b;
        r(shadow, 2, 9, 6, 10);
        r(slate, 3, 10, 4, 8);
        r(cream, 3, 10, 2, 7);
        r(orange, 3, 13, 4, 2);
        r(aqua, 3, 18, 2);
        torso(b, f, cream, slate, orange);
        o(iron, 5, 1, 13, 11);
        o(cream, 6, 1, 11, 10);
        o(shadow, 9, 3, 9, 7);
        o(jade, 10, 4, 7, 4);
        r(ice, 11, 4, 4);
        r(aqua, 10, 5, 3);
        r(orange, 6, 6, 2, 3);
        r(iron, 11, 12, 4, 3);
        r(aqua, 12, 13, 2);
      },
      4,
      10,
    ),
  ),
  NightRunner: hero(
    draw(
      20,
      26,
      (b, f) => {
        const { r, p, l } = b;
        torso(b, f, iron, shadow, slate);
        p(shadow, 6, 5, 8, 2, 14, 2, 16, 5, 16, 10, 7, 10);
        r(iron, 8, 3, 7, 2);
        r(slate, 9, 3, 4);
        r(tan, 10, 6, 6, 2);
        r(shadow, 13, 6, 1, 2);
        r(red, 6, 9, 10, 2);
        p(rust, 8, 10, 3, 10, 1, 7 + (f % 2), 5, 8);
        l(coral, 7, 10, 13, 10);
        l(slate, 8, 13, 3, 4);
        l(shadow, 9, 13, 4, 4);
        l(sand, 3, 8, 6, 6);
      },
      4,
      7,
    ),
  ),
  Navigator: hero(
    draw(
      20,
      26,
      (b, f) => {
        const { r, p, l } = b;
        torso(b, f, navy, iron, gold);
        face(b, bark, brown, shadow);
        p(shadow, 4, 3, 9, 4, 12, 1, 17, 2, 15, 5, 6, 5);
        l(gold, 5, 4, 10, 5);
        l(gold, 11, 4, 15, 2);
        r(red, 7, 5, 9);
        r(bark, 5, 6, 3, 5);
        r(brown, 6, 9, 1, 3);
        r(gold, 8, 9, 1, 2);
        r(shadow, 12, 6, 3, 2);
        r(cream, 11, 11, 3, 2);
        r(red, 10, 16, 5, 2);
        r(gold, 13, 13, 1, 3);
      },
      4,
      10,
    ),
  ),
  StormMage: hero(
    draw(
      22,
      26,
      (b, f) => {
        const { r, p, o, l } = b;
        cape(b, f, purple, plum);
        torso(b, f, navy, plum, lilac);
        p(navy, 8, 16, 14, 16, 16, 21, 5, 21);
        l(lilac, 6, 21, 15, 21);
        r(shadow, 7, 5, 9, 6);
        r(ice, 12, 8, 2);
        r(aqua, 15, 8);
        p(plum, 6, 6, 8, 2, 13, 1, 16, 6);
        p(purple, 7, 5, 9, 2, 13, 1, 12, 3, 14, 5);
        r(gold, 6, 5, 10);
        r(navy, 3, 6, 15);
        r(bark, 18, 7, 1, 17);
        o(jade, 16, 3, 5, 6);
        r(aqua, 17, 4, 3, 3);
        r(white, 18, 4 + (f % 2), 1, 2);
        r(gold, 17, 9, 3);
        r(tan, 17, 15, 3, 2);
      },
      4,
      10,
    ),
  ),
  Mechanic: hero(
    draw(
      20,
      26,
      (b, f) => {
        const { r, p, l } = b;
        r(shadow, 3, 10, 4, 8);
        r(orange, 4, 11, 2, 5);
        torso(b, f, teal, pine, gold);
        face(b, tan, bark, shadow);
        p(rust, 5, 6, 7, 2, 13, 1, 16, 5);
        p(orange, 6, 5, 8, 2, 13, 1, 16, 5);
        r(gold, 9, 2, 4);
        r(brown, 6, 4, 9);
        r(orange, 15, 5, 4);
        r(shadow, 8, 3, 4, 3);
        r(ice, 9, 3, 2, 2);
        r(shadow, 13, 3, 3, 3);
        r(aqua, 14, 3, 2, 2);
        r(shadow, 5, 7, 4, 5);
        r(iron, 6, 7, 2, 4);
        l(sand, 11, 11, 14, 15);
        r(orange, 7, 15, 3, 2);
      },
      4,
      9,
    ),
  ),

  StoneGolem: monster(
    draw(
      30,
      29,
      ({ r, p, l }, f) => {
        const y = f % 2;
        for (const x of [6, 18]) {
          r(iron, x, 18, 6, 9);
          r(slate, x, 20, 5, 3);
          r(silver, x, 20, 4);
          r(iron, x - 1, 24, 9, 4);
          r(slate, x, 24, 7, 2);
        }
        p(iron, 6, 7 + y, 23, 5 + y, 26, 12 + y, 21, 21, 9, 21, 5, 14);
        r(slate, 8, 8 + y, 14, 10);
        p(shadow, 11, 4 + y, 13, 1 + y, 20, 1 + y, 22, 5 + y, 21, 10 + y, 11, 10 + y);
        r(slate, 12, 3 + y, 9, 6);
        r(shadow, 14, 5 + y, 8, 2);
        r(gold, 15, 6 + y, 2);
        r(orange, 20, 6 + y, 2);
        r(moss, 12, 1 + y, 8, 2);
        r(leaf, 13, 1 + y, 4);
        for (const x of [1, 22]) {
          r(iron, x, 9 + y, 7, 12);
          r(slate, x, 8 + y, 6, 5);
          r(silver, x, 8 + y, 5);
          r(moss, x + 1, 7 + y, 4);
          r(shadow, x + 1, 14 + y, 5, 2);
          r(slate, x, 16 + y, 6, 4);
          l(iron, x + 2, 17 + y, x + 4, 19 + y);
        }
        p(shadow, 12, 14 + y, 16, 11 + y, 20, 14 + y, 16, 18 + y);
        p(f % 2 ? orange : gold, 14, 14 + y, 16, 12 + y, 18, 14 + y, 16, 16 + y);
        r(lemon, 16, 13 + y, 1, 2);
      },
      4,
      13,
    ),
    16,
  ),
  SkyRay: monster(
    draw(
      34,
      20,
      ({ p, r, l }, f) => {
        const y = [1, 6, 13, 6][f] ?? 1;
        p(navy, 13, 11, 18, 5, 24, 4, 32, y, 29, 8, 23, 12);
        p(iron, 2, 14, 10, 11, 17, 7, 25, 8, 30, 12, 25, 15, 14, 15);
        p(purple, 10, 12, 17, 7, 24, 8, 28, 11, 19, 12);
        r(aqua, 24, 10, 3);
        r(ice, 26, 10);
        p(navy, 20, 10, 15, 16, 6, y + 4, 1, y, 10, y + 2);
        p(blue, 17, 10, 12, 13, 5, y + 2, 10, y + 4);
        l(aqua, 3, 15, 13, 13);
        l(aqua, 2, y, 16, 9);
        r(ice, 21, 14, 6);
        r(aqua, 11, 17, 7);
      },
      4,
      10,
    ),
    40,
  ),
  ThornPlant: monster(
    draw(
      24,
      26,
      ({ p, r, o, l }, f) => {
        const y = f % 2;
        p(pine, 10, 23, 9, 13, 14, 12, 15, 24);
        l(leaf, 11, 16, 12, 23);
        p(moss, 11, 23, 1, 17, 6, 24, 16, 24, 22, 17, 15, 20);
        l(lime, 2, 18, 9, 22);
        l(leaf, 16, 22, 21, 18);
        o(rust, 3, 2 + y, 17, 15);
        o(red, 4, 2 + y, 15, 11);
        p(shadow, 6, 9 + y, 20, 6, 22, 11 + y, 19, 15, 12, 14);
        l(orange, 7, 8 + y, 19, 5);
        for (const x of [10, 14, 18]) {
          p(cream, x, 8, x + 2, 7, x + 1, 10 + y);
          p(cream, x, 13 + y, x + 2, 14 + y, x + 1, 12);
        }
        r(gold, 6, 5 + y, 3, 2);
        r(coral, 11, 3 + y, 4);
        p(moss, 2, 13, 5, 15, 9, 16, 4, 19);
      },
      2,
      12,
    ),
    10,
  ),
  Watcher: monster(
    draw(
      26,
      21,
      ({ o, r, p, l }, f) => {
        const y = f % 2;
        for (const x of [1, 17]) {
          p(iron, x, 3 + y, x + 7, 7 + y, x + 7, 15 + y, x, 17 - y, x + 3, 10);
          r(slate, x + 2, 6 + y, 4);
          r(orange, x + 1, 13 - y, 6);
        }
        o(shadow, 4, 2 + y, 18, 17);
        o(slate, 5, 2 + y, 16, 15);
        o(iron, 6, 4 + y, 14, 13);
        o(shadow, 8, 5 + y, 12, 11);
        o(red, 10, 6 + y, 9, 9);
        o(orange, 11, 7 + y, 7, 7);
        o(lemon, 12, 8 + y, 5, 5);
        r(shadow, 14, 8 + y, 1, 5);
        r(white, 12, 8 + y, 2);
        l(ice, 8, 4 + y, 13, 3 + y);
      },
      2,
      11,
    ),
  ),
  Wraith: monster(
    draw(
      22,
      26,
      ({ p, l, r }, f) => {
        const y = f % 2;
        p(
          shadow,
          5,
          12 + y,
          7,
          5 + y,
          12,
          1 + y,
          17,
          4 + y,
          20,
          12 + y,
          16,
          11 + y,
          16,
          19 + y,
          18,
          23,
          12,
          21,
          10,
          24,
          6,
          21,
          1,
          22,
        );
        p(
          navy,
          2,
          21,
          6,
          12 + y,
          8,
          5 + y,
          12,
          2 + y,
          16,
          4 + y,
          12,
          5 + y,
          9,
          10 + y,
          10,
          15 + y,
          7,
          19,
        );
        l(purple, 7, 8 + y, 11, 3 + y);
        l(lilac, 9, 5 + y, 12, 3 + y);
        r(aqua, 12, 8 + y, 2);
        r(aqua, 16, 8 + y, 2);
        l(teal, 10, 12 + y, 16, 13 + y);
        p(iron, 6, 12 + y, 12, 14 + y, 6, 20);
        l(blue, 14, 17 + y, 18, 14 + y);
        r(ice, 18, 13 + y, 2, 2);
        r(teal, 2, 24 - y, 2);
      },
      2,
      13,
    ),
  ),
  IronHound: monster(
    draw(
      32,
      21,
      ({ p, l, r }, f) => {
        const dx = f % 2 ? 1 : -1;
        for (const x of [7, 11, 19, 23]) {
          const d = x % 3 ? dx : -dx;
          p(iron, x, 11, x + 3, 11, x + 1 + d, 18, x - 2 + d, 18);
          r(shadow, x - 2 + d, 18, 5, 2);
          r(slate, x - 2 + d, 18, 3);
        }
        p(
          shadow,
          1,
          4,
          8,
          8,
          18,
          8,
          21,
          2,
          24,
          6,
          27,
          4,
          27,
          9,
          30,
          10,
          29,
          13,
          24,
          13,
          22,
          16,
          9,
          14,
          5,
          11,
        );
        p(iron, 2, 6, 8, 9, 15, 9, 23, 5, 26, 9, 22, 13, 7, 12);
        p(slate, 15, 9, 21, 6, 19, 12, 11, 11);
        r(red, 24, 8, 3);
        r(orange, 25, 8);
        l(ice, 7, 9, 15, 9);
        r(orange, 17, 13, 4);
        r(silver, 27, 12, 2);
      },
      2,
      7,
    ),
    44,
  ),
  Crawler: monster(
    draw(
      29,
      18,
      ({ p, o, l, r }, f) => {
        for (const sign of [-1, 1])
          for (let j = 0; j < 3; j++) {
            const x = 14 + sign * (8 + j * 2),
              y = (j + f) % 2 ? 4 : 7;
            l(shadow, 14, 12, x, y);
            l(shadow, x, y, x + sign, 16);
            r(red, x - 1, y, 2, 2);
          }
        o(iron, 6, 1, 15, 13);
        o(navy, 7, 2, 11, 10);
        p(red, 9, 3, 16, 3, 12, 7);
        p(coral, 9, 9, 12, 6, 16, 9);
        o(shadow, 11, 6, 11, 9);
        r(orange, 13, 9, 3, 2);
        r(gold, 18, 9, 2, 2);
        r(cream, 13, 13, 1, 3);
        r(cream, 19, 13, 1, 3);
      },
      2,
      8,
    ),
  ),
  CaveWorm: monster(
    draw(
      30,
      20,
      ({ o, r, p }, f) => {
        for (let i = 0; i < 4; i++) {
          const x = 1 + i * 5,
            y = 10 - ((i + f) % 4 === 2 ? 4 : 1);
          o(plum, x, y, 10, 9);
          o(purple, x + 1, y, 8, 7);
          r(lilac, x + 2, y + 1, 4);
          r(iron, x + 3, y + 7, 3, 2);
        }
        o(iron, 16, 3, 12, 14);
        o(plum, 17, 2, 11, 13);
        o(shadow, 21, 4, 8, 10);
        for (const y of [5, 11]) p(cream, 22, y, 27, y, 24, y + (y === 5 ? 2 : -2));
        r(gold, 18, 5, 2, 2);
        r(lilac, 20, 2, 5);
        r(orange, 22, 14, 4);
      },
      4,
      9,
    ),
    20,
  ),
};
