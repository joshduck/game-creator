import type { Entry } from "./index";
import {
  aqua,
  type Brush,
  bark,
  blue,
  brown,
  coral,
  cream,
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
  orange,
  type Picture,
  pine,
  pink,
  plum,
  purple,
  red,
  rose,
  sand,
  steel,
  tan,
  teal,
  white,
} from "./ink";

// Food, treasures and toys fit a single map cell. Keep highlights in the
// upper left and reserve a one-pixel border for the silhouette.
function prize(group: string, points: number, paint: Picture, frames = 1): Entry {
  return { art: draw(16, 16, paint, frames, 12), group, behavior: "Collect", props: { points } };
}
const treat = (paint: Picture) => prize("Treats", 3, paint);
const loot = (paint: Picture, frames = 1) => prize("Treasure", 10, paint, frames);
const toy = (paint: Picture) => prize("Cat toys", 4, paint);
function stem({ o, r, l }: Brush, x: number, y: number) {
  l(brown, x, y, x - 1, y - 4);
  o(moss, x + 1, y - 4, 5, 3);
  l(lime, x + 1, y - 3, x + 4, y - 4);
  r(leaf, x + 2, y - 2, 2);
}
function cup({ o, r }: Brush, c: string, shade: string) {
  o(shade, 3, 5, 10, 10);
  r(c, 3, 6, 10, 6);
  r(white, 4, 7, 1, 4);
  r(shade, 3, 5, 10);
  r(cream, 4, 6, 8);
}
export const pickups = {
  Apple: treat((b) => {
    const { o, r } = b;
    o(rose, 2, 5, 12, 10);
    o(red, 2, 4, 7, 10);
    o(red, 7, 4, 7, 9);
    r(coral, 3, 6, 3, 3);
    r(cream, 4, 6, 2);
    r(white, 3, 7);
    stem(b, 7, 5);
  }),
  Strawberry: treat(({ p, o, r, l }) => {
    p(rose, 1, 6, 13, 6, 8, 14);
    o(red, 1, 3, 13, 8);
    p(red, 3, 9, 11, 9, 7, 13);
    for (const x of [4, 8, 11]) r(lemon, x, 7);
    r(lemon, 6, 10);
    r(lemon, 9, 10);
    l(moss, 3, 2, 8, 5);
    l(leaf, 12, 2, 5, 5);
    r(lime, 7, 1, 2, 5);
    r(white, 3, 5, 2);
  }),
  Cherries: treat(({ o, r, l }) => {
    l(moss, 4, 10, 8, 2);
    l(moss, 8, 2, 12, 10);
    o(leaf, 2, 1, 6, 3);
    r(lime, 4, 1, 3);
    for (const x of [1, 8]) {
      o(rose, x, 8, 7, 7);
      o(red, x, 8, 6, 5);
      r(white, x + 1, 9, 2);
    }
  }),
  Orange: treat((b) => {
    b.o(orange, 2, 4, 12, 11);
    b.o(gold, 2, 4, 11, 9);
    b.r(lemon, 4, 6, 3);
    b.r(white, 3, 7);
    b.r(orange, 10, 10);
    b.r(orange, 8, 11);
    stem(b, 7, 5);
  }),
  Pear: treat((b) => {
    const { o, r } = b;
    o(moss, 2, 7, 12, 8);
    o(leaf, 3, 6, 11, 8);
    o(lime, 5, 4, 6, 8);
    o(lime, 3, 8, 8, 5);
    r(cream, 5, 8, 2);
    stem(b, 7, 5);
  }),
  Carrot: treat(({ p, r, l }) => {
    p(coral, 2, 14, 6, 4, 12, 9);
    p(orange, 2, 14, 6, 4, 10, 7);
    l(sand, 4, 10, 6, 6);
    r(bark, 8, 9, 2);
    r(bark, 5, 11, 2);
    l(moss, 10, 6, 14, 2);
    r(leaf, 9, 1, 2, 5);
    r(lime, 11, 5, 4, 2);
  }),
  Melon: treat(({ p, l, r }) => {
    p(moss, 1, 12, 8, 2, 14, 12);
    r(moss, 2, 13, 12);
    p(lime, 2, 12, 8, 2, 13, 12);
    p(cream, 3, 11, 8, 3, 12, 11);
    p(red, 4, 10, 8, 2, 12, 10);
    l(pink, 5, 8, 8, 3);
    r(ink, 7, 7);
    r(ink, 9, 8);
    r(ink, 6, 9);
  }),
  Grapes: treat((b) => {
    for (const [x, y] of [
      [6, 10],
      [3, 7],
      [9, 7],
      [1, 4],
      [6, 4],
      [10, 4],
    ] as const) {
      b.o(plum, x, y, 5, 5);
      b.o(purple, x, y, 4, 4);
      b.r(lilac, x + 1, y, 2);
    }
    stem(b, 7, 5);
  }),
  Pumpkin: treat(({ o, r }) => {
    r(moss, 7, 2, 3, 4);
    r(leaf, 9, 2, 2);
    o(bark, 1, 5, 14, 9);
    for (const x of [1, 9, 5]) {
      o(coral, x, 4, 6, 10);
      o(orange, x, 4, 5, 9);
      r(sand, x + 1, 6, 1, 4);
    }
  }),
  Cookie: treat(({ o, r }) => {
    o(bark, 1, 2, 14, 13);
    o(tan, 1, 1, 14, 12);
    o(sand, 2, 1, 11, 10);
    for (const [x, y] of [
      [4, 3],
      [9, 2],
      [3, 7],
      [7, 6],
      [11, 8],
      [6, 10],
    ] as const)
      r(brown, x, y, 2, 2);
  }),
  Donut: treat(({ o, r, g }) => {
    o(bark, 1, 3, 14, 11);
    o(tan, 1, 2, 14, 11);
    o(rose, 1, 2, 14, 9);
    o(pink, 2, 2, 12, 8);
    o(brown, 5, 4, 6, 5);
    g.clearRect(6, 6, 4, 2);
    r(white, 3, 4, 2);
    r(lemon, 10, 3, 2);
    r(aqua, 4, 8, 2);
    r(teal, 11, 6, 2);
    r(white, 8, 9, 2);
  }),
  Cupcake: treat(({ o, p, r }) => {
    p(rose, 2, 8, 13, 8, 11, 14, 4, 14);
    for (const x of [5, 8, 11]) r(pink, x, 9, 1, 5);
    o(sand, 1, 5, 14, 5);
    o(cream, 1, 4, 14, 5);
    o(white, 4, 2, 8, 5);
    o(red, 6, 1, 4, 3);
    r(pink, 3, 6);
    r(orange, 10, 5);
  }),
  Honey: treat(({ o, r }) => {
    o(bark, 2, 4, 12, 11);
    r(orange, 2, 6, 12, 6);
    r(gold, 3, 5, 10, 6);
    r(red, 3, 2, 10, 3);
    r(pink, 4, 2, 8);
    r(cream, 3, 8, 10, 4);
    r(brown, 6, 9, 4, 2);
    r(white, 4, 5, 1, 3);
  }),
  Cake: treat(({ r, p, o }) => {
    r(sand, 2, 7, 12, 7);
    r(rose, 2, 10, 12, 2);
    r(white, 2, 7, 12, 2);
    p(cream, 2, 7, 12, 3, 13, 7);
    o(red, 8, 2, 4, 4);
    r(white, 9, 2);
    r(coral, 4, 10, 2);
  }),
  IceCream: treat(({ o, p, r, l }) => {
    p(tan, 3, 6, 12, 6, 8, 14);
    p(sand, 4, 7, 10, 7, 8, 13);
    l(bark, 6, 8, 9, 11);
    o(rose, 2, 2, 12, 7);
    o(pink, 3, 1, 10, 7);
    r(white, 5, 2, 3);
    r(pink, 5, 7, 2, 3);
    r(cream, 10, 5, 2);
  }),
  Tea: treat((b) => {
    const { o, r, g } = b;
    o(tan, 10, 6, 5, 6);
    g.clearRect(12, 7, 2, 3);
    cup(b, teal, pine);
    r(brown, 4, 6, 8);
    r(ice, 6, 2, 1, 2);
    r(white, 8, 1, 1, 2);
    r(cream, 6, 9, 3, 2);
  }),
  Milk: treat(({ r, p }) => {
    r(blue, 3, 5, 10, 10);
    r(white, 3, 5, 7, 9);
    r(aqua, 4, 1, 8, 2);
    p(ice, 3, 5, 5, 3, 11, 3, 12, 5);
    r(blue, 3, 12, 7, 2);
    r(teal, 10, 7, 3, 2);
    r(pink, 5, 7, 3, 3);
    r(rose, 6, 10);
  }),
  Bread: treat(({ r, o }) => {
    r(bark, 3, 6, 10, 8);
    o(tan, 1, 2, 14, 8);
    o(cream, 2, 3, 12, 6);
    r(cream, 4, 6, 8, 7);
    r(gold, 6, 6, 4, 4);
    r(lemon, 6, 6, 3, 3);
  }),
  Cheese: treat(({ p, r, o }) => {
    r(orange, 1, 7, 14, 7);
    p(lemon, 1, 7, 11, 2, 14, 7);
    r(gold, 1, 8, 12, 5);
    o(bark, 3, 8, 3, 3);
    o(orange, 8, 10, 4, 3);
    r(orange, 10, 5, 2);
  }),
  Sushi: treat(({ o, r, l }) => {
    o(steel, 1, 6, 14, 8);
    o(white, 2, 6, 12, 7);
    o(red, 1, 3, 14, 7);
    r(coral, 2, 4, 12, 5);
    for (const x of [4, 8, 12]) l(cream, x, 4, x - 2, 8);
    r(ink, 7, 3, 3, 10);
    r(navy, 7, 4, 1, 5);
  }),
  RiceBall: treat(({ p, r }) => {
    p(steel, 1, 11, 6, 2, 9, 2, 14, 11, 12, 14, 3, 14);
    p(white, 1, 11, 6, 2, 9, 2, 13, 11, 12, 13, 3, 13);
    r(pine, 6, 9, 5, 5);
    r(moss, 6, 9, 1, 4);
    r(ink, 5, 7);
    r(ink, 10, 7);
  }),
  Candy: treat(({ p, o, l, r }) => {
    p(lilac, 1, 4, 6, 8, 1, 12);
    p(purple, 14, 4, 9, 8, 14, 12);
    o(rose, 3, 3, 10, 10);
    o(pink, 4, 3, 8, 9);
    l(white, 4, 8, 9, 3);
    l(white, 6, 11, 11, 6);
    r(white, 9, 10, 2);
  }),
  Yarn: toy(({ o, l, r }) => {
    o(rose, 1, 1, 13, 13);
    o(pink, 1, 1, 12, 11);
    for (let x = 0; x < 3; x++) l(rose, 2 + 2 * x, 6 + 2 * x, 7 + 2 * x, 2 + 2 * x);
    l(red, 2, 6, 9, 12);
    l(white, 4, 3, 7, 2);
    r(rose, 9, 13, 6);
    r(rose, 13, 11, 2, 2);
  }),
  Bell: toy(({ o, r, p }) => {
    r(red, 6, 1, 4, 3);
    o(brown, 6, 11, 4, 4);
    o(orange, 3, 3, 10, 10);
    o(gold, 3, 3, 9, 9);
    p(gold, 2, 11, 7, 5, 13, 11);
    r(sand, 2, 11, 12, 2);
    r(brown, 2, 12, 12);
    r(white, 5, 5, 2, 3);
  }),
  Paw: toy(({ o, r }) => {
    for (const x of [1, 4, 8, 12]) {
      const y = x === 1 || x === 12 ? 5 : 2;
      o(rose, x, y, 3, 4);
      r(cream, x + 1, y);
    }
    o(pink, 3, 9, 10, 5);
    o(pink, 5, 7, 6, 5);
    r(white, 6, 8, 2);
  }),
  Feather: toy(({ p, l, r }) => {
    p(teal, 3, 12, 5, 5, 13, 1, 14, 4, 11, 9);
    p(aqua, 4, 10, 5, 5, 13, 1);
    l(ice, 2, 14, 12, 4);
    r(blue, 8, 9, 4);
    r(cream, 4, 8, 2);
  }),
  MouseToy: toy(({ o, r, l }) => {
    l(pink, 6, 10, 1, 6);
    r(rose, 1, 4, 1, 3);
    o(gray, 4, 6, 11, 7);
    o(steel, 5, 5, 8, 6);
    o(pink, 6, 3, 4, 5);
    r(ink, 11, 8, 2, 2);
    r(pink, 14, 10);
  }),
  Ribbon: toy(({ p, o, r }) => {
    p(rose, 6, 8, 4, 14, 7, 13, 8, 9, 11, 14, 12, 11, 10, 7);
    p(red, 1, 3, 8, 7, 1, 11);
    p(red, 14, 3, 7, 7, 14, 11);
    r(pink, 2, 5, 3);
    r(pink, 10, 5, 3);
    o(gold, 6, 5, 4, 5);
  }),
  Ball: toy(({ o, p, l }) => {
    o(ocean, 1, 1, 14, 14);
    o(blue, 1, 1, 13, 12);
    p(cream, 6, 2, 11, 4, 14, 8, 12, 9, 8, 6);
    l(ice, 2, 6, 6, 2);
    o(red, 5, 5, 5, 5);
    l(cream, 8, 10, 7, 13);
  }),
  Coin: loot(({ o, r, shine }, f) => {
    const x = [1, 3, 5, 3][f] ?? 1;
    o(orange, x, 1, 16 - 2 * x, 14);
    o(gold, x, 1, 15 - 2 * x, 13);
    if (x < 5) {
      o(orange, x + 2, 3, 12 - 2 * x, 10);
      r(lemon, 7, 4, 2, 7);
    }
    shine(x + 2, 4, white);
  }, 4),
  Key: loot(({ o, r, g }) => {
    o(orange, 1, 3, 9, 9);
    o(gold, 1, 3, 8, 8);
    g.clearRect(3, 5, 4, 4);
    r(gold, 7, 6, 8, 3);
    r(lemon, 8, 6, 7);
    r(orange, 10, 9, 2, 3);
    r(orange, 13, 9, 2, 2);
    r(cream, 3, 3, 3);
  }),
  Crown: loot(({ p, r }) => {
    p(orange, 1, 4, 5, 8, 8, 2, 11, 8, 14, 4, 12, 13, 3, 13);
    p(gold, 2, 5, 5, 9, 8, 3, 11, 9, 13, 5, 12, 11, 3, 11);
    r(lemon, 3, 12, 10);
    r(red, 7, 8, 3, 3);
    r(white, 7, 8);
    r(ice, 3, 9, 2);
    r(ice, 11, 9, 2);
  }),
  Pearl: loot(({ o, r, shine }) => {
    o(purple, 1, 6, 14, 9);
    o(pink, 1, 5, 14, 7);
    o(rose, 3, 7, 10, 5);
    o(ice, 5, 3, 7, 8);
    o(white, 6, 3, 5, 5);
    r(lilac, 7, 10, 4);
    shine(3, 4);
  }),
  Moon: loot(({ o, g, shine }) => {
    o(orange, 1, 1, 13, 14);
    o(lemon, 1, 1, 12, 12);
    g.clearRect(6, 0, 10, 5);
    g.clearRect(7, 5, 9, 2);
    g.clearRect(8, 7, 8, 1);
    g.clearRect(10, 8, 6, 1);
    shine(11, 4, gold);
  }),
  Ruby: loot(({ p, r, l }) => {
    p(rose, 1, 6, 4, 2, 11, 2, 14, 6, 8, 14);
    p(red, 1, 6, 4, 2, 10, 2, 12, 6, 8, 13);
    p(pink, 4, 6, 7, 2, 10, 6, 8, 12);
    r(rose, 1, 6, 14);
    l(white, 4, 5, 6, 3);
  }),
  Potion: loot(({ o, r, shine }) => {
    r(sand, 6, 1, 4, 4);
    r(bark, 6, 3, 4);
    r(ice, 5, 4, 6, 3);
    o(ice, 2, 6, 12, 9);
    o(teal, 3, 8, 10, 6);
    r(aqua, 4, 8, 8, 2);
    shine(5, 9);
    r(white, 9, 11);
  }),
  Scroll: loot(({ r, o, l }) => {
    r(sand, 3, 3, 10, 10);
    r(cream, 4, 4, 8, 8);
    for (const y of [2, 11]) {
      o(bark, 2, y, 12, 3);
      r(tan, 3, y, 10);
    }
    r(brown, 5, 5, 5);
    r(brown, 5, 7, 3);
    l(red, 8, 8, 12, 10);
    o(red, 9, 8, 4, 4);
  }),
  Letter: loot(({ r, l, o }) => {
    r(sand, 1, 3, 14, 10);
    r(cream, 2, 3, 12, 9);
    l(tan, 1, 4, 7, 9);
    l(tan, 14, 4, 8, 9);
    o(red, 6, 7, 4, 4);
    r(pink, 7, 7, 2);
  }),
  Lantern: loot(({ o, r }) => {
    o(brown, 5, 1, 6, 6);
    r(navy, 3, 4, 10, 2);
    r(orange, 4, 6, 8, 7);
    r(gold, 5, 6, 6, 6);
    r(lemon, 6, 7, 4, 5);
    r(white, 7, 9, 2, 3);
    r(brown, 3, 12, 10, 2);
    r(orange, 5, 13, 6);
  }),
  WizardHat: loot(({ p, r, shine }) => {
    p(navy, 3, 11, 8, 1, 14, 2, 10, 4, 12, 12);
    p(purple, 3, 11, 8, 1, 11, 2, 7, 10);
    r(gold, 4, 9, 8, 2);
    r(plum, 1, 11, 14, 3);
    r(lilac, 2, 11, 12);
    shine(7, 6);
  }),
};
const ocean = "#3272b1";
