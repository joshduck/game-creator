// Original 2:1 pixel artwork. All faces meet on whole native pixels.
import { firstFrame } from "../editor/frameScripts";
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
  gray,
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
  pine,
  plum,
  purple,
  red,
  sand,
  steel,
  tan,
  teal,
} from "./ink";

function block(
  { p, l }: Brush,
  x: number,
  y: number,
  a: number,
  b: number,
  h: number,
  top: string,
  left: string,
  right: string,
) {
  const u = x - a,
    v = x + b,
    w = x + b - a,
    t = y - (a + b) / 2;
  p(left, x, y, u, y - a / 2, u, y - a / 2 - h, x, y - h);
  p(right, x, y, v, y - b / 2, v, y - b / 2 - h, x, y - h);
  p(top, x, y - h, u, y - a / 2 - h, w, t - h, v, y - b / 2 - h);
  l(ink, x, y - h, x, y);
}

import { base } from "../editor/quad";

function prop(art: Drawing, solid = true, width = 1, depth = 1): Entry {
  return {
    art,
    group: "Isometric",
    behavior: "Still",
    solid,
    hitbox: base(art.width, art.height, width, depth),
  };
}
function house(roof: string, light: string, shade: string, shop = false) {
  return prop(
    draw(84, 84, (g) => {
      const { p, l, r } = g;
      block(g, 41, 81, 34, 34, 5, steel, gray, navy);
      block(g, 41, 76, 32, 32, 27, cream, sand, tan);
      for (let i = 0; i < 3; i++) {
        const x = 46 + i * 9,
          y = 69 - i * 4;
        p(ink, x, y, x + 6, y - 3, x + 6, y - 13, x, y - 10);
        p(ocean, x + 1, y - 2, x + 5, y - 4, x + 5, y - 11, x + 1, y - 9);
        l(aqua, x + 1, y - 8, x + 4, y - 10);
        l(cream, x, y, x + 6, y - 3);
      }
      p(brown, 19, 65, 19, 47, 31, 53, 31, 71);
      p(bark, 21, 66, 21, 50, 29, 54, 29, 70);
      r(gold, 26, 61, 2, 2);
      p(shade, 6, 34, 22, 6, 42, 51);
      p(roof, 22, 6, 58, 24, 78, 35, 42, 53);
      p(light, 4, 33, 22, 6, 59, 24, 40, 52);
      for (let i = 1; i <= 5; i++) l(roof, 5 + i * 3, 34 - i * 5, 40 + i * 3, 51 - i * 5);
      for (let i = 0; i < 5; i++) l(shade, 45 + i * 4, 51 - i * 2, 62 + i * 4, 25 + i * 2);
      l(cream, 22, 6, 59, 24);
      l(cream, 4, 33, 40, 51);
      l(shade, 40, 52, 77, 34);
      block(g, 40, 25, 7, 7, 12, bark, brown, shade);
      block(g, 40, 14, 9, 9, 3, steel, gray, navy);
      if (shop)
        for (let i = 0; i < 6; i++)
          p(
            i % 2 ? cream : coral,
            10 + i * 5,
            39 + i * 2,
            15 + i * 5,
            41 + i * 2,
            10 + i * 5,
            48 + i * 2,
            5 + i * 5,
            46 + i * 2,
          );
    }),
    true,
    2,
    2,
  );
}
function tree(fruit: boolean) {
  return prop(
    draw(40, 56, ({ r, o, l }) => {
      o(brown, 11, 47, 17, 7);
      r(brown, 17, 23, 7, 28);
      r(tan, 17, 30, 2, 19);
      l(bark, 21, 40, 30, 26);
      for (const [x, y] of [
        [3, 18],
        [17, 17],
        [9, 6],
        [11, 21],
      ] as const) {
        o(pine, x, y, 20, 19);
        o(moss, x, y, 19, 15);
        o(leaf, x + 1, y, 13, 10);
        r(lime, x + 4, y + 1, 6, 2);
        if (fruit) {
          o(red, x + 6, y + 7, 5, 6);
          r(cream, x + 7, y + 8);
        }
      }
    }),
    true,
    0.5,
    0.5,
  );
}
function seat(sofa: boolean) {
  return {
    ...prop(
      draw(
        46,
        42,
        (g, n) => {
          const { r } = g;
          const a = sofa ? 20 : 12,
            b = 12;
          const wide = n % 2 === 0;
          const wood = sofa ? plum : brown;
          const edge = sofa ? purple : bark;
          const back = () => {
            for (let i = 0; i < a; i += 2) {
              const x = [22 - i, 22 + i, 22 + i, 22 - i][n]!;
              const y = n < 2 ? 30 - i / 2 : 37 - i / 2;
              r(wood, x, y - 20, 3, 19);
              r(edge, x, y - 18, 2, 14);
              r(sofa ? lilac : sand, x, y - 20, 3, 2);
            }
          };
          r(wood, 21, 31, 4, 9);
          r(wood, wide ? 22 - a : 10, 25, 4, 8);
          r(wood, wide ? 31 : 19 + a, 25, 4, 8);
          if (n < 2) back();
          block(g, 22, 35, wide ? a : b, wide ? b : a, 5, sofa ? lilac : sand, edge, wood);
          if (n >= 2) back();
        },
        4,
      ),
    ),
    starterCode: firstFrame,
  };
}
function person(coat: string, cap: string) {
  return {
    ...prop(
      draw(
        22,
        31,
        ({ o, r, l }, n) => {
          const right = n === 0 || n === 3,
            front = n < 2;
          r(ink, 5, 23, 5, 6);
          r(ink, 13, 23, 5, 6);
          r(navy, 6, 22, 3, 5);
          r(navy, 13, 22, 3, 5);
          r(coat, 5, 14, 13, 10);
          r(cream, 6, 15, 11, 2);
          r(ink, 4, 17, 2, 6);
          r(sand, 3, 21, 3, 3);
          o(brown, 3, 4, 16, 13);
          if (front) {
            const x = right ? 7 : 3;
            o(sand, x, 6, 13, 10);
            r(ink, x + 3, 10, 2, 3);
            r(ink, x + 9, 10, 2, 3);
            r(coral, x + 5, 14, 3);
          } else {
            r(bark, 7, 16, 8, 8);
            r(tan, 7, 16, 8, 3);
            r(gold, 10, 19, 2, 2);
          }
          o(cap, 3, 2, 16, 8);
          l(cream, 6, 4, 12, 3);
          r(coat, right ? 6 : 1, 7, 15, 2);
          r(gold, right ? 14 : 6, 5, 2, 2);
        },
        4,
      ),
      false,
    ),
    starterCode: firstFrame,
  };
}
function plant(ripe: boolean) {
  return prop(
    draw(28, 26, (g) => {
      block(g, 14, 24, 12, 12, 3, bark, brown, ink);
      for (const x of [6, 13, 18]) {
        g.l(moss, x, 17, x + 1, 7);
        g.o(leaf, x - 3, 8, 6, 5);
        g.o(lime, x + 1, 6, 5, 6);
        if (ripe) {
          g.o(orange, x - 2, 11, 6, 7);
          g.r(lemon, x, 12, 2);
        }
      }
    }),
    false,
  );
}
export const valley = {
  HillCottage: house(red, coral, brown),
  MarketHall: house(ocean, teal, navy, true),
  AppleTree: tree(true),
  OrchardTree: tree(false),
  FieldGuide: person(pine, teal),
  HillFarmer: person(brown, gold),
  OakChair: seat(false),
  PlumSofa: seat(true),
  OakTable: prop(
    draw(52, 37, (g) => {
      for (const [x, y] of [
        [6, 22],
        [24, 34],
        [42, 22],
      ] as const)
        g.r(brown, x, y - 14, 4, 14);
      block(g, 26, 22, 22, 22, 4, sand, bark, brown);
      for (let i = 0; i < 4; i++) g.l(tan, 9 + i * 4, 10 - i * 2, 30 + i * 4, 20 - i * 2);
    }),
    true,
    1.5,
    1.5,
  ),
  WovenRug: {
    ...prop(
      draw(
        66,
        34,
        (g) => {
          block(g, 33, 33, 32, 32, 0, red, red, red);
          block(g, 33, 31, 28, 28, 0, sand, red, red);
          block(g, 33, 30, 26, 26, 0, coral, red, red);
          g.p(cream, 33, 11, 44, 16, 33, 21, 22, 16);
        },
        1,
        12,
        false,
      ),
      false,
    ),
    layer: "Ground" as const,
  },
  Planter: prop(
    draw(30, 31, (g) => {
      block(g, 15, 29, 10, 10, 11, brown, bark, red);
      block(g, 15, 20, 12, 12, 3, brown, coral, bark);
      for (const x of [8, 13, 18]) {
        g.o(moss, x - 3, 5, 8, 10);
        g.o(lime, x, 3, 5, 9);
        g.o(cream, x - 1, 1, 5, 6);
        g.r(gold, x, 3, 2, 2);
      }
    }),
    true,
    0.5,
    0.5,
  ),
  SeedBed: plant(false),
  CarrotBed: plant(true),
  StoneWell: prop(
    draw(42, 45, (g) => {
      block(g, 21, 43, 18, 18, 12, steel, gray, navy);
      block(g, 21, 29, 14, 14, 1, ocean, ink, ink);
      g.r(brown, 6, 9, 3, 16);
      g.r(bark, 33, 9, 3, 16);
      g.p(red, 2, 13, 16, 2, 39, 12, 26, 23);
      g.l(cream, 3, 13, 26, 23);
    }),
  ),
  ShippingBox: prop(
    draw(34, 32, (g) => {
      block(g, 17, 30, 15, 15, 13, tan, bark, brown);
      g.l(sand, 3, 11, 15, 27);
      g.l(sand, 3, 21, 15, 17);
      g.l(tan, 18, 28, 31, 11);
    }),
  ),
  SunCrystal: prop(
    draw(22, 31, ({ p, shine }) => {
      p(purple, 2, 10, 10, 3, 19, 10, 11, 29);
      p(lilac, 2, 10, 10, 3, 9, 12, 11, 29);
      p(ice, 9, 12, 10, 3, 19, 10);
      shine(5, 8);
    }),
    false,
  ),
  TownLamp: prop(
    draw(18, 45, (g) => {
      block(g, 9, 43, 7, 7, 4, steel, navy, ink);
      g.r(navy, 7, 8, 4, 30);
      g.r(steel, 7, 13, 1, 23);
      block(g, 9, 16, 6, 6, 10, cream, lemon, gold);
      g.p(navy, 1, 6, 9, 1, 16, 6, 9, 10);
      g.r(gold, 8, 1, 2, 2);
    }),
    true,
    0.5,
    0.5,
  ),
};
