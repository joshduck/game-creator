// Equipment for treasure hunts and inventory games.
import type { Entry } from "./index";
import {
  aqua,
  bark,
  blue,
  brown,
  cream,
  draw,
  gold,
  gray,
  ice,
  ink,
  lemon,
  navy,
  ocean,
  orange,
  type Picture,
  red,
  sand,
  steel,
  tan,
  white,
} from "./ink";

const gear = (paint: Picture): Entry => ({
  art: draw(20, 20, paint),
  group: "Equipment",
  behavior: "Collect",
  props: { points: 5 },
});
export const equipment = {
  FrostBlade: gear(({ p, r, l }) => {
    p(ocean, 4, 12, 13, 2, 18, 1, 17, 7, 8, 16);
    p(blue, 4, 12, 13, 2, 18, 1, 8, 15);
    p(ice, 5, 12, 13, 2, 18, 1);
    l(white, 7, 11, 14, 3);
    l(aqua, 10, 12, 16, 6);
    for (let i = 0; i < 3; i++) l(brown, 1 + i, 16, 6 + i, 11);
    l(tan, 2, 16, 6, 12);
    l(orange, 2, 10, 9, 17);
    l(gold, 3, 9, 10, 16);
    r(gold, 1, 16, 3, 3);
    r(lemon, 1, 16, 2);
    r(aqua, 5, 12, 3, 3);
  }),
  KiteShield: gear(({ p, l, r }) => {
    p(orange, 1, 4, 9, 1, 18, 4, 16, 13, 10, 18, 3, 13);
    p(gold, 1, 4, 9, 1, 17, 4, 15, 12, 9, 17, 3, 12);
    p(navy, 3, 5, 9, 3, 16, 5, 14, 12, 10, 15, 5, 12);
    p(ocean, 3, 5, 9, 3, 9, 14, 5, 11);
    l(lemon, 1, 4, 9, 1);
    p(ice, 6, 8, 9, 5, 13, 8, 9, 12);
    r(blue, 9, 7, 2, 3);
  }),
  WarHammer: gear(({ p, r, l }) => {
    for (let i = 0; i < 3; i++) l(bark, 2 + i, 16, 11 + i, 7);
    l(sand, 3, 16, 12, 7);
    p(navy, 4, 6, 9, 1, 18, 10, 13, 15);
    p(gray, 4, 6, 9, 1, 17, 9, 12, 14);
    l(steel, 5, 6, 9, 2);
    l(ice, 9, 2, 16, 9);
    l(gold, 9, 10, 13, 6);
    l(orange, 10, 11, 14, 7);
    r(orange, 1, 16, 4, 3);
  }),
  WoodBow: gear(({ p, l, r }) => {
    l(cream, 2, 3, 16, 17);
    p(brown, 2, 3, 11, 3, 16, 8, 16, 17, 13, 9, 10, 6);
    l(tan, 2, 3, 11, 4);
    l(tan, 11, 4, 15, 8);
    l(tan, 15, 8, 16, 17);
    l(orange, 2, 17, 17, 2);
    p(steel, 12, 3, 18, 1, 16, 7);
    l(white, 14, 3, 17, 2);
    r(red, 2, 14, 2, 4);
    r(red, 2, 16, 4, 2);
  }),
  SteelHelm: gear(({ p, o, r, l }) => {
    o(gray, 2, 1, 16, 15);
    o(steel, 3, 1, 13, 12);
    r(ice, 7, 2, 6);
    r(navy, 3, 8, 15, 8);
    r(ink, 5, 9, 12, 4);
    r(gold, 3, 7, 15, 2);
    p(gray, 7, 12, 17, 11, 15, 17, 7, 18);
    l(steel, 7, 12, 16, 11);
    for (const x of [9, 12, 15]) r(ink, x, 13, 1, 3);
    r(gold, 11, 8, 2, 5);
    r(orange, 11, 3, 2, 4);
  }),
  Compass: gear(({ o, l, r, p }) => {
    o(orange, 7, 1, 6, 5);
    o(orange, 1, 3, 18, 16);
    o(gold, 1, 3, 17, 15);
    o(ink, 3, 4, 14, 13);
    o(cream, 4, 5, 12, 11);
    p(red, 8, 10, 14, 6, 11, 12);
    p(ocean, 8, 10, 11, 12, 6, 15);
    r(brown, 9, 10, 2, 2);
    l(lemon, 3, 6, 6, 4);
  }),
  TreasureMap: gear(({ p, r, l }) => {
    p(tan, 1, 4, 6, 2, 12, 4, 17, 1, 18, 16, 13, 18, 6, 16, 1, 18);
    p(sand, 1, 4, 6, 2, 11, 4, 16, 2, 17, 15, 13, 17, 6, 15, 1, 17);
    p(cream, 1, 4, 6, 2, 6, 15, 1, 17);
    p(cream, 12, 5, 16, 2, 17, 15, 13, 17);
    l(red, 12, 6, 16, 10);
    l(red, 16, 6, 12, 10);
    r(ocean, 2, 9, 3, 5);
    for (const x of [5, 8, 11]) r(brown, x, 14 - (x % 5), 2);
  }),
  ClimbingBoot: gear(({ r, p, l }) => {
    p(brown, 3, 2, 11, 2, 12, 10, 17, 12, 18, 17, 2, 17);
    p(bark, 3, 4, 10, 4, 11, 11, 16, 13, 16, 15, 3, 15);
    r(tan, 3, 2, 9, 3);
    r(sand, 4, 2, 7);
    r(ink, 2, 16, 16, 2);
    r(gray, 2, 16, 10);
    for (const y of [6, 8, 10]) r(cream, 8, y, 4);
    l(tan, 11, 12, 16, 14);
  }),
  Backpack: gear(({ r, o }) => {
    o(brown, 6, 1, 8, 7);
    r(bark, 3, 4, 14, 15);
    r(tan, 4, 4, 11, 13);
    r(brown, 1, 10, 3, 7);
    r(brown, 16, 10, 3, 7);
    r(bark, 3, 5, 14, 5);
    r(sand, 4, 4, 12);
    r(brown, 6, 8, 8, 3);
    r(gold, 8, 8, 4, 3);
    r(tan, 6, 12, 8, 4);
    r(bark, 6, 12, 8);
    r(sand, 6, 13, 8);
  }),
  Binoculars: gear(({ r, o, p }) => {
    r(navy, 2, 8, 16, 6);
    r(gray, 5, 7, 10, 4);
    r(steel, 7, 8, 6);
    for (const x of [1, 11]) {
      p(navy, x, 13, x + 1, 4, x + 6, 4, x + 7, 13);
      r(gray, x + 1, 3, 6, 6);
      r(steel, x + 1, 3, 5);
      o(ink, x, 9, 8, 8);
      o(ocean, x + 1, 10, 6, 6);
      o(blue, x + 1, 10, 5, 4);
      r(ice, x + 2, 10, 3);
    }
  }),
  GrappleHook: gear(({ p, r, l }) => {
    l(steel, 3, 16, 15, 4);
    l(gray, 4, 17, 16, 5);
    p(navy, 1, 7, 3, 15, 13, 18, 8, 14, 5, 14);
    l(ice, 1, 7, 4, 14);
    l(ice, 4, 14, 13, 18);
    r(brown, 13, 3, 5, 5);
    r(tan, 14, 3, 4, 3);
    r(gold, 16, 1, 3, 3);
    p(steel, 1, 5, 1, 11, 5, 8);
    p(steel, 10, 14, 14, 18, 9, 18);
  }),
  Spyglass: gear(({ p, l, r }) => {
    p(brown, 1, 13, 13, 3, 17, 9, 4, 17);
    p(tan, 1, 13, 14, 3, 16, 7, 4, 15);
    l(sand, 2, 13, 13, 4);
    for (const x of [2, 6, 10, 13]) {
      const y = 14 - Math.floor(x * 0.8);
      l(orange, x, y, x + 3, y + 4);
      l(gold, x + 1, y - 1, x + 4, y + 3);
    }
    p(ocean, 12, 3, 15, 1, 18, 6, 16, 9);
    r(aqua, 14, 3, 3, 3);
    r(white, 14, 3, 2);
  }),
};
