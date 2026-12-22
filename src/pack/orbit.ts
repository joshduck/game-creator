// Original orbital vehicles, hazards and machinery, with cold reflected light
// against warm navigation lights. Jet plumes share a four-frame cadence.
import type { Entry } from "./index";
import {
  aqua,
  type Brush,
  blue,
  coral,
  cream,
  type Drawing,
  draw,
  gold,
  ice,
  lemon,
  lilac,
  navy,
  ocean,
  orange,
  pine,
  plum,
  purple,
  red,
  teal,
  white,
} from "./ink";

const shadow = "#1e263f",
  iron = "#3d4b67",
  slate = "#667d9c",
  silver = "#a6becd",
  light = "#dce6e9",
  rust = "#a04442",
  amber = "#de6737",
  electric = "#339df0";
const craft = (art: Drawing): Entry => ({ art, group: "Space", behavior: "Still" });
const tech = (
  art: Drawing,
  behavior: Entry["behavior"] = "Still",
  props?: Entry["props"],
): Entry => ({ art, group: "Machines", behavior, props });

function thrust({ p, l }: Brush, x: number, y: number, f: number) {
  p(electric, x, y, x - 8 + f, y + 2, x - 4, y + 3, x - 9 + f, y + 5, x, y + 6);
  p(aqua, x, y + 1, x - 7 + f, y + 3, x, y + 5);
  l(ice, x, y + 3, x - 3, y + 3);
}
function wheel({ o, r }: Brush, x: number, y: number) {
  o(shadow, x, y, 11, 11);
  o(iron, x + 1, y + 1, 9, 9);
  o(silver, x + 2, y + 2, 7, 7);
  o(slate, x + 3, y + 3, 5, 5);
  r(shadow, x + 4, y + 4, 3, 3);
  r(white, x + 3, y + 2, 4);
}
function panel({ r, l }: Brush, x: number, y: number, w: number, h: number) {
  r(shadow, x, y, w, h);
  r(slate, x + 1, y + 1, w - 2, h - 2);
  r(silver, x + 1, y + 1, w - 2);
  r(light, x + 1, y + 1, 1, h - 3);
  r(iron, x + 3, y + 3, w - 6, h - 6);
  for (const xx of [x + 1, x + w - 3])
    for (const yy of [y + 1, y + h - 3]) l(shadow, xx, yy, xx + 1, yy + 1);
}
function glass({ p, l }: Brush, x: number, y: number) {
  p(shadow, x, y + 9, x + 4, y, x + 10, y, x + 17, y + 8, x + 15, y + 10);
  p(ocean, x + 2, y + 8, x + 5, y + 1, x + 9, y + 1, x + 15, y + 8);
  p(blue, x + 3, y + 6, x + 5, y + 1, x + 9, y + 1, x + 13, y + 6);
  l(ice, x + 4, y + 4, x + 5, y + 1);
  l(ice, x + 5, y + 1, x + 9, y + 1);
  l(aqua, x + 6, y + 6, x + 9, y + 3);
}
export const orbit = {
  Interceptor: craft(
    draw(
      49,
      27,
      (b, f) => {
        const { r, p, l } = b;
        p(iron, 12, 10, 9, 1, 16, 2, 30, 12);
        p(rust, 14, 9, 10, 2, 15, 3, 24, 10);
        l(orange, 10, 1, 15, 2);
        thrust(b, 10, 11, f);
        r(iron, 10, 9, 12, 11);
        r(silver, 10, 10, 4, 9);
        r(shadow, 12, 11, 2, 7);
        glass(b, 22, 5);
        p(iron, 15, 11, 22, 8, 29, 13, 41, 13, 47, 16, 40, 19, 21, 21, 15, 18);
        p(silver, 15, 11, 21, 9, 28, 14, 41, 14, 46, 16, 19, 17);
        l(white, 16, 11, 21, 10);
        r(light, 29, 14, 11);
        p(rust, 24, 15, 36, 16, 44, 16, 33, 18);
        p(shadow, 15, 17, 29, 16, 18, 25, 9, 25);
        p(amber, 16, 17, 26, 17, 17, 24, 11, 24);
        l(gold, 13, 22, 20, 18);
        r(light, 10, 23, 10);
      },
      4,
      5,
    ),
  ),
  // Original 1:1 player art for Star Sweep, sized for the Explorer collision box.
  Shuttle: craft(
    draw(
      18,
      18,
      ({ p, r }, f) => {
        p(slate, 1, 13, 2, 8, 7, 5, 10, 5, 15, 8, 16, 13, 9, 11);
        for (const x of [2, 14]) {
          r(red, x, 7, 2, 6);
          r(coral, x, 7, 1, 4);
          r(aqua, x, 14, 2, 1 + f);
        }
        r(orange, 7, 13, 4, 2 + f);
        r(lemon, 8, 13, 2, 3 + f);
        p(silver, 5, 11, 6, 4, 8, 1, 9, 1, 11, 4, 12, 11, 11, 13, 6, 13);
        r(white, 6, 5, 4, 6);
        r(white, 8, 2, 2, 4);
        r(red, 7, 3, 4, 2);
        r(ocean, 7, 6, 4, 4);
        r(blue, 7, 6, 4, 2);
        r(ice, 7, 6, 2, 1);
        r(orange, 6, 11, 6, 1);
        r(iron, 7, 12, 4, 1);
      },
      2,
      6,
    ),
  ),
  Rocket: craft(
    draw(
      28,
      50,
      ({ p, r, o, l }, f) => {
        p(iron, 1, 42, 4, 29, 11, 23, 17, 23, 24, 29, 26, 42, 19, 38, 9, 38);
        for (const x of [3, 20]) {
          r(rust, x, 30, 5, 10);
          r(red, x, 31, 3, 7);
          r(orange, x, 34, 2, 4);
        }
        p(slate, 7, 36, 7, 13, 13, 1, 14, 1, 20, 13, 20, 36);
        r(silver, 7, 13, 10, 22);
        r(white, 8, 13, 5, 21);
        p(rust, 7, 13, 13, 1, 14, 1, 20, 13);
        p(red, 7, 13, 13, 1, 14, 1, 16, 13);
        l(coral, 9, 10, 13, 2);
        o(iron, 9, 16, 10, 10);
        o(ocean, 10, 17, 8, 8);
        o(blue, 10, 17, 7, 6);
        r(ice, 12, 18, 4);
        r(orange, 7, 29, 14, 3);
        r(gold, 8, 29, 6, 3);
        r(shadow, 8, 35, 12, 4);
        r(slate, 9, 37, 10);
        p(orange, 10, 39, 17, 39, 14, 48 - f, 13, 44, 12, 46 - f);
        p(lemon, 11, 39, 16, 39, 13, 45 - f);
        r(white, 12, 39, 4, 2);
      },
      4,
      6,
    ),
  ),
  LunarRover: craft(
    draw(49, 31, (b) => {
      const { r, p, l, o } = b;
      l(iron, 8, 14, 6, 1);
      o(red, 5, 1, 4, 3);
      r(shadow, 3, 10, 19, 11);
      r(amber, 4, 11, 17, 9);
      r(orange, 4, 11, 15, 5);
      r(gold, 4, 11, 12);
      for (const x of [8, 17]) r(iron, x, 10, 2, 10);
      glass(b, 23, 4);
      p(shadow, 1, 14, 39, 13, 47, 18, 47, 23, 7, 25);
      p(slate, 2, 15, 39, 14, 45, 18, 7, 20);
      r(silver, 3, 15, 37, 2);
      r(light, 4, 15, 25);
      r(orange, 25, 17, 10, 3);
      r(lemon, 41, 17, 4, 2);
      for (const x of [5, 19, 33]) wheel(b, x, 19);
    }),
  ),
  ScoutBike: craft(
    draw(40, 24, (b) => {
      const { p, r, l } = b;
      wheel(b, 1, 12);
      wheel(b, 28, 12);
      l(iron, 6, 17, 18, 12);
      l(silver, 6, 18, 18, 13);
      l(iron, 33, 17, 25, 3);
      l(silver, 34, 17, 26, 3);
      r(shadow, 20, 2, 8, 2);
      p(iron, 3, 6, 14, 9, 20, 9, 23, 5, 30, 7, 25, 17, 15, 19);
      p(amber, 3, 6, 14, 9, 19, 10, 24, 6, 30, 7, 24, 13, 14, 13);
      r(gold, 10, 9, 6);
      r(shadow, 14, 8, 6, 2);
      r(slate, 16, 14, 7, 3);
      r(ice, 29, 7, 4, 3);
      r(red, 3, 6, 4, 2);
    }),
  ),
  SurveyDrone: craft(
    draw(
      40,
      22,
      ({ p, r, o, l }, f) => {
        for (const x of [2, 26]) {
          r(shadow, x, 6, 12, 4);
          r(slate, x + 1, 6, 10, 2);
          r(orange, x + 4, 4, 4, 3);
          r(iron, x + 5, 3, 2, 4);
          const half = f % 2 ? 6 : 3;
          r(light, x + 6 - half, 2, half * 2);
          r(shadow, x + 6 - half, 3, half * 2);
          l(blue, x + 2, 10, x + 5, 14 + (f % 2));
          l(aqua, x + 8, 10, x + 6, 14 + (f % 2));
        }
        p(iron, 9, 7, 30, 7, 25, 17, 14, 17);
        r(silver, 10, 7, 20, 3);
        r(white, 14, 7, 10);
        r(amber, 13, 10, 14, 3);
        o(shadow, 15, 10, 10, 10);
        o(ocean, 16, 11, 8, 8);
        o(aqua, 17, 12, 5, 5);
        r(ice, 18, 12, 2, 2);
      },
      2,
      5,
    ),
  ),
  Satellite: craft(
    draw(
      56,
      27,
      ({ r, p, o, l }, f) => {
        r(silver, 12, 12, 32, 5);
        r(iron, 12, 15, 32);
        for (const x of [1, 36]) {
          r(iron, x, 7, 19, 16);
          r(ocean, x + 1, 8, 17, 13);
          for (let i = 0; i < 3; i++)
            for (let j = 0; j < 3; j++) {
              r(navy, x + 1 + i * 6, 8 + j * 5, 5, 4);
              r(blue, x + 1 + i * 6, 8 + j * 5, 4);
            }
          r(ice, x, 7, 18);
        }
        r(shadow, 21, 7, 14, 17);
        r(amber, 22, 8, 12, 14);
        r(orange, 23, 9, 6, 12);
        r(gold, 24, 9, 2, 12);
        r(light, 22, 12, 12, 3);
        r(silver, 23, 21, 10, 4);
        p(slate, 20, 2, 35, 2, 31, 7, 25, 7);
        l(ice, 21, 2, 34, 2);
        o(f ? red : orange, 26, 1, 4, 4);
        r(shadow, 26, 17, 5, 2);
      },
      2,
      24,
    ),
  ),
  OrbitalRing: craft(
    draw(57, 37, ({ p, o, r, l }) => {
      p(navy, 1, 27, 8, 18, 38, 7, 54, 6, 55, 10, 43, 14, 9, 26);
      o(plum, 12, 1, 34, 34);
      o(purple, 12, 1, 31, 31);
      o(lilac, 13, 1, 26, 25);
      for (const [x, y, w] of [
        [17, 6, 18],
        [13, 12, 27],
        [17, 24, 24],
        [23, 29, 15],
      ] as const) {
        r(purple, x, y, w, 2);
        r(lilac, x + 3, y, w - 6);
      }
      r(ice, 21, 4, 9);
      o(purple, 24, 19, 9, 4);
      p(iron, 1, 25, 5, 28, 26, 22, 48, 13, 54, 7, 55, 10, 48, 17, 26, 27, 8, 31, 2, 30);
      p(gold, 1, 25, 5, 28, 26, 22, 48, 13, 54, 7, 53, 12, 47, 16, 26, 25, 6, 30);
      l(lemon, 7, 28, 24, 23);
      l(cream, 26, 22, 47, 13);
    }),
  ),
  Asteroid: craft(
    draw(28, 26, ({ p, o, r, l }) => {
      p(iron, 1, 11, 6, 4, 15, 1, 24, 6, 26, 17, 19, 23, 10, 24, 3, 19);
      p(slate, 1, 10, 7, 4, 15, 1, 22, 6, 24, 14, 17, 20, 8, 21, 2, 17);
      p(silver, 2, 10, 7, 4, 15, 1, 22, 6, 13, 5, 8, 12);
      l(light, 6, 5, 14, 2);
      for (const [x, y, w] of [
        [5, 10, 7],
        [14, 6, 5],
        [16, 15, 8],
        [8, 18, 3],
      ] as const) {
        o(silver, x, y + 1, w, w - 1);
        o(iron, x, y, w, w - 1);
        r(shadow, x + 1, y + 1, w - 2);
      }
    }),
  ),
  Comet: craft(
    draw(
      39,
      21,
      ({ p, o, r, l }, f) => {
        p(rust, 1 + f, 4, 19, 4, 29, 1, 35, 5, 37, 14, 31, 19, 12, 18, 18, 15, 5 + f, 13, 12, 10);
        p(orange, 2 + f, 5, 27, 3, 35, 9, 29, 18, 15, 16, 22, 14, 7 + f, 12, 14, 10);
        p(gold, 9 + f, 7, 28, 5, 34, 14, 18, 14, 22, 11);
        o(lemon, 20, 3, 16, 15);
        o(iron, 22, 4, 15, 13);
        o(slate, 23, 4, 12, 10);
        l(silver, 24, 6, 30, 4);
        r(shadow, 29, 9, 3, 3);
        r(amber, 15 - f, 2, 4);
        r(orange, 5 + f, 17, 4);
      },
      4,
      6,
    ),
  ),
  EscapePod: craft(
    draw(26, 36, ({ p, r, o, l }) => {
      p(iron, 3, 34, 1, 26, 1, 15, 7, 5, 18, 5, 24, 16, 24, 26, 21, 34);
      p(silver, 5, 30, 2, 23, 2, 16, 9, 5, 17, 5, 22, 15, 22, 27, 19, 30);
      r(orange, 6, 4, 14, 4);
      r(gold, 7, 4, 8);
      r(iron, 9, 1, 8, 3);
      r(light, 10, 1, 6);
      o(shadow, 5, 9, 16, 15);
      o(ocean, 6, 10, 14, 12);
      o(blue, 7, 10, 12, 9);
      l(aqua, 7, 15, 11, 11);
      r(ice, 11, 11, 5);
      r(amber, 2, 25, 22, 4);
      r(orange, 3, 25, 14, 3);
      r(iron, 9, 25, 8, 4);
      r(aqua, 10, 26, 6, 2);
      r(light, 7, 30, 12);
    }),
  ),

  LaunchPad: tech(
    draw(
      34,
      16,
      ({ p, r, l }, f) => {
        p(iron, 1, 14, 4, 9, 29, 9, 32, 14);
        r(slate, 3, 11, 28, 3);
        r(ice, 4, 10, 25);
        r(shadow, 10, 12, 14, 2);
        r(aqua, 12, 12, 10);
        for (const x of [3, 14, 25]) {
          l(f ? ice : aqua, x, 8, x + 3, 5);
          l(f ? ice : aqua, x + 3, 5, x + 6, 8);
          l(f ? aqua : ocean, x, 4, x + 3, 1);
          l(f ? aqua : ocean, x + 3, 1, x + 6, 4);
        }
      },
      2,
      14,
    ),
    "Bounce",
    { power: 470 },
  ),
  LaserGate: tech(
    draw(
      19,
      43,
      ({ r, p }, f) => {
        for (const y of [1, 34]) {
          r(shadow, 1, y, 17, 8);
          r(slate, 2, y + 1, 15, 6);
          r(silver, 2, y + 1, 15);
          r(iron, 5, y + 2, 9, 5);
          r(amber, 7, y + 2, 5, 5);
        }
        r(red, 7, 8, 5, 27);
        r(f ? orange : coral, 8, 8, 3, 27);
        r(cream, 9, 8, 1, 27);
        r(lemon, 6, 8, 7, 3);
        r(lemon, 6, 32, 7, 3);
        p(white, 5, 9, 9, 7, 13, 9, 9, 12);
      },
      2,
      7,
    ),
    "Hazard",
  ),
  Bulkhead: tech(
    draw(36, 40, (b) => {
      const { r, p, l } = b;
      panel(b, 1, 1, 34, 38);
      r(shadow, 6, 6, 24, 33);
      for (const x of [7, 19]) {
        r(slate, x, 8, 10, 28);
        r(silver, x, 8, 10, 16);
        r(iron, x + 1, 11, 8, 9);
        r(ocean, x + 2, 12, 6, 7);
        l(aqua, x + 2, 16, x + 6, 12);
        r(orange, x, 22, 10, 3);
        r(shadow, x + 2, 28, 5, 5);
      }
      p(iron, 13, 20, 22, 20, 24, 23, 21, 27, 14, 27, 11, 23);
      r(teal, 15, 22, 6, 3);
      r(aqua, 16, 22, 4);
      r(shadow, 11, 2, 14, 4);
      r(aqua, 12, 3, 12, 2);
    }),
    "Exit",
    { target: "Next" },
  ),
  CargoPod: tech(
    draw(27, 25, (b) => {
      const { p, r, l } = b;
      panel(b, 1, 1, 25, 23);
      p(rust, 4, 7, 7, 4, 20, 4, 22, 7, 22, 17, 19, 20, 7, 20, 4, 17);
      r(amber, 5, 7, 16, 10);
      r(orange, 6, 6, 14, 10);
      r(gold, 7, 5, 12);
      r(iron, 10, 4, 6, 17);
      r(shadow, 4, 10, 19, 5);
      r(slate, 5, 10, 16, 3);
      r(shadow, 9, 9, 8, 7);
      r(aqua, 10, 11, 6, 3);
      r(ice, 10, 11, 4);
      l(cream, 6, 9, 9, 6);
      r(light, 17, 17, 3);
    }),
  ),
  PowerCell: tech(
    draw(
      16,
      22,
      ({ r, p }, f) => {
        r(iron, 5, 1, 6, 4);
        r(light, 5, 1, 4);
        r(shadow, 2, 4, 12, 17);
        r(slate, 2, 4, 12, 3);
        r(silver, 3, 4, 8);
        r(slate, 2, 18, 12, 3);
        r(light, 3, 18, 8);
        r(pine, 3, 7, 10, 10);
        r(teal, 4, 7, 7, 10);
        r(aqua, 4, 7, 2, 10);
        p(f ? white : lemon, 9, 7, 6, 12, 8, 12, 7, 16, 11, 10, 9, 10);
      },
      2,
      16,
    ),
    "Collect",
    { points: 5 },
  ),
  Terminal: tech(
    draw(
      29,
      38,
      (b, f) => {
        const { r, p, l } = b;
        panel(b, 4, 17, 21, 20);
        panel(b, 2, 1, 25, 20);
        r(shadow, 5, 4, 19, 14);
        for (const y of [6, 9, 12]) {
          r(teal, 7, y, 7 + (y % 4));
          r(aqua, 7, y, 3);
        }
        r(f % 2 ? ice : ocean, 7, 15, 4);
        r(blue, 19, 6, 3, 4);
        r(aqua, 19, 9 - f, 3, 1 + f);
        p(shadow, 1, 25, 4, 20, 24, 20, 27, 25, 27, 27, 1, 27);
        p(slate, 2, 25, 5, 21, 23, 21, 26, 25);
        r(silver, 4, 22, 11, 2);
        r(gold, 18, 22, 5, 2);
        for (const x of [6, 9, 12]) l(iron, x, 22, x - 1, 23);
        r(shadow, 8, 29, 13, 4);
        r(aqua, 10, 30, 8);
      },
      4,
      12,
    ),
  ),
  RelayTower: tech(
    draw(
      30,
      56,
      ({ p, r, l, o }, f) => {
        p(iron, 2, 54, 12, 13, 17, 13, 27, 54, 23, 54, 14, 22, 6, 54);
        r(silver, 13, 1, 3, 19);
        r(iron, 14, 4, 1, 47);
        for (const y of [19, 28, 37, 46]) {
          const x = Math.floor(15 - y / 5);
          l(slate, x, y, 29 - x + 2, y + 8);
          l(iron, 29 - x, y, x - 2, y + 8);
          r(silver, x, y, 30 - 2 * x);
        }
        o(rust, 10, 1, 9, 9);
        o(f ? red : orange, 11, 2, 7, 7);
        r(f ? orange : lemon, 12, 3, 4, 3);
        r(shadow, 6, 11, 17, 7);
        r(slate, 7, 12, 15, 4);
        r(aqua, 8, 13, 13, 2);
        r(iron, 1, 51, 28, 4);
        r(light, 2, 51, 25);
      },
      2,
      19,
    ),
    "Checkpoint",
  ),
  Reactor: tech(
    draw(
      36,
      48,
      (b, f) => {
        const { r, p, l, o } = b;
        panel(b, 1, 1, 34, 10);
        panel(b, 1, 37, 34, 10);
        r(shadow, 4, 10, 28, 28);
        for (const x of [6, 28]) {
          r(slate, x, 10, 2, 27);
          r(silver, x, 10, 1, 27);
        }
        r(ocean, 10, 10, 16, 28);
        r(teal, 12, 10, 12, 28);
        r(aqua, 15, 10, 6, 28);
        o(electric, 8, 14, 20, 20);
        o(aqua, 10, 16, 16, 16);
        o(ice, 12, 18, 12, 12);
        p(blue, 13, 24, 18, 18, 22, 24, 18, 29);
        for (const y of [4, 40]) {
          r(shadow, 9, y, 18, 4);
          for (let x = 10; x < 26; x += 4) r(x === 10 + 4 * f ? gold : aqua, x, y + 1, 3, 2);
        }
        l(white, 18, 12, 16 + f, 23);
        l(white, 16 + f, 23, 19, 35);
      },
      4,
      7,
    ),
  ),
  SecurityBot: tech(
    draw(
      26,
      27,
      (b, f) => {
        const { r, p, o } = b;
        for (const x of [4, 16]) {
          r(iron, x, 16, 5, 8);
          r(silver, x, 17, 2, 4);
          r(shadow, x - 1, 22, 8, 4);
          r(slate, x, 22, 6, 2);
        }
        p(iron, 1, 17, 4, 10, 21, 10, 24, 17, 21, 21, 5, 21);
        r(shadow, 7, 12, 12, 9);
        r(slate, 8, 14, 10, 5);
        r(amber, 9, 14, 8, 2);
        r(shadow, 5, 3, 16, 11);
        r(slate, 6, 3, 14, 9);
        r(silver, 7, 2, 12, 3);
        r(light, 8, 2, 7);
        r(shadow, 8, 5, 14, 6);
        r(rust, 9, 7, 12, 2);
        r(red, 9 + f * 2, 7, 5, 2);
        r(gold, 10 + f * 2, 7, 3);
        o(shadow, 1, 13, 7, 7);
        o(orange, 2, 14, 5, 5);
        r(shadow, 19, 14, 6, 7);
        r(silver, 19, 14, 5);
        r(red, 22, 16, 2, 3);
      },
      4,
      8,
    ),
    "Patrol",
    { range: 40, speed: 25 },
  ),
  HoverMine: tech(
    draw(
      26,
      26,
      ({ r, p, o }, f) => {
        for (const x of [1, 17])
          for (const y of [1, 17]) {
            const a = x === 1 ? 2 : 23,
              z = y === 1 ? 2 : 23;
            p(slate, a, z, 12, z, 13, 13, a, 12);
            r(iron, x, y, 8, 8);
            r(amber, x + 1, y + 1, 6, 4);
          }
        o(shadow, 2, 2, 22, 22);
        o(slate, 4, 4, 18, 18);
        o(iron, 5, 6, 16, 16);
        o(shadow, 6, 6, 14, 14);
        o(red, 8, 8, 10, 10);
        o(f ? orange : coral, 9, 9, 8, 8);
        r(shadow, 12, 9, 2, 5);
        r(shadow, 12, 15, 2, 2);
        r(light, 8, 4, 9);
      },
      2,
      14,
    ),
    "Hazard",
  ),
};
