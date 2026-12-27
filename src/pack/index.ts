import { bee, butterflyWings, creature, friend, kitten, slime } from "./actors";
import { expedition } from "./expedition";
import { equipment } from "./gear";
import {
  aqua,
  bark,
  blue,
  brown,
  cream,
  type Drawing,
  draw,
  gold,
  gray,
  ice,
  ink,
  lemon,
  navy,
  orange,
  pink,
  red,
  rose,
  sand,
  steel,
  tan,
  teal,
  white,
} from "./ink";
import { orbit } from "./orbit";
import { pickups } from "./pickups";
import { ruins } from "./ruins";
import { valley } from "./valley";
import { wilds } from "./wilds";

export const originals: Record<string, Drawing> = {
  Cat: kitten("Ginger"),
  Slime: slime,
  Bee: bee,
  Butterfly: butterflyWings,
  Door: draw(26, 30, ({ r, o }) => {
    o(brown, 1, 1, 24, 23);
    r(brown, 1, 12, 24, 17);
    o(tan, 2, 1, 22, 21);
    r(tan, 2, 12, 22, 16);
    for (const x of [2, 21])
      for (let y = 12; y < 28; y += 4) {
        r(sand, x, y, 3, 3);
        r(cream, x, y, 2);
      }
    o(ink, 5, 4, 16, 18);
    r(ink, 5, 12, 16, 17);
    for (let x = 6; x < 20; x += 3) {
      const y = x === 6 || x === 18 ? 10 : x === 9 || x === 15 ? 7 : 6;
      r(orange, x, y, 2, 27 - y);
      r(tan, x + 1, y, 1, 27 - y);
    }
    for (const y of [13, 23]) {
      r(brown, 6, y, 14, 3);
      r(sand, 6, y, 14);
      r(gold, 7, y + 1);
      r(gold, 18, y + 1);
    }
    o(ink, 14, 16, 5, 5);
    o(gold, 15, 17, 3, 3);
    r(lemon, 15, 17);
    r(cream, 11, 1, 4, 2);
    r(sand, 9, 2, 8);
  }),
  Flag: draw(
    22,
    28,
    ({ r, p, o }, f) => {
      r(brown, 3, 3, 3, 24);
      r(cream, 3, 3, 1, 22);
      o(gold, 2, 1, 5, 4);
      p(rose, 6, 5, 20, 6 + f, 16, 10 + f, 20, 15 + f, 6, 14);
      p(red, 6, 5, 19, 6 + f, 15, 9 + f, 18, 13 + f, 6, 12);
      r(pink, 6, 5, 9);
      r(white, 9, 8, 2, 2);
      r(white, 12, 8, 2, 2);
      p(white, 9, 10, 13, 10, 11, 12);
      r(tan, 1, 25, 8, 2);
    },
    2,
    13,
  ),
  Spring: draw(
    20,
    14,
    ({ r, l }, f) => {
      r(navy, 2, 10, 16, 3);
      r(gray, 3, 10, 14);
      for (let i = 4 + f; i <= 9; i += 3) {
        l(steel, 5, i, 14, i + 1);
        l(ice, 5, i + 1, 14, i);
      }
      r(ink, 1, 1 + f, 18, 5);
      r(red, 1, 1 + f, 18, 4);
      r(pink, 2, 1 + f, 16);
      r(cream, 3, 2 + f, 4);
      r(gold, 9, 2 + f, 2, 2);
    },
    2,
    18,
  ),
  Heart: draw(17, 15, ({ o, p, r, shine }) => {
    o(rose, 1, 1, 8, 9);
    o(rose, 8, 1, 8, 9);
    p(rose, 1, 6, 15, 6, 8, 13);
    o(red, 1, 1, 7, 7);
    o(red, 9, 1, 6, 7);
    p(red, 2, 5, 14, 4, 7, 12);
    r(pink, 3, 2, 4);
    shine(4, 4);
  }),
  Fish: draw(
    21,
    13,
    ({ o, r, p }, f) => {
      p(teal, 1, 2 + f, 7, 7, 1, 11 - f);
      p(blue, 8, 3, 13, 1, 15, 4);
      o(navy, 5, 3, 15, 9);
      o(blue, 5, 2, 15, 9);
      o(ice, 7, 7, 12, 4);
      r(aqua, 8, 3, 7, 2);
      r(ink, 15, 5, 2, 2);
      r(pink, 16, 7, 2);
      p(teal, 9, 6, 12, 7, 9, 9);
    },
    2,
    10,
  ),
  Mushroom: draw(19, 16, ({ o, r }) => {
    o(tan, 6, 6, 7, 9);
    r(cream, 7, 10, 5, 4);
    r(brown, 8, 11, 1, 2);
    r(brown, 10, 11, 1, 2);
    o(rose, 1, 2, 17, 9);
    o(red, 2, 1, 15, 8);
    o(white, 5, 2, 5, 4);
    o(cream, 13, 5, 3, 3);
    r(pink, 3, 7, 4);
    r(sand, 8, 14, 4);
  }),
  Box: draw(20, 20, ({ r, l }) => {
    r(brown, 1, 1, 18, 18);
    for (let i = 3; i < 18; i += 4) r(bark, 3, i, 14, 3);
    for (let i = 0; i < 3; i++) {
      l(tan, 3, 3 + i, 16, 16 + i);
      l(sand, 3, 15 + i, 16, 2 + i);
    }
    for (const x of [1, 16]) r(tan, x, 1, 3, 18);
    for (const y of [1, 16]) {
      r(tan, 1, y, 18, 3);
      r(sand, 1, y, 18);
      r(brown, 2, y + 1);
      r(brown, 17, y + 1);
    }
  }),
};

export type Entry = {
  iso?: { solid: boolean; footWidth: number; footDepth: number };
  directional?: boolean;
  layer?: "Ground" | "World" | "Foreground";
  art: Drawing;
  group: string;
  behavior:
    | "Still"
    | "Collect"
    | "Patrol"
    | "Hazard"
    | "Decoration"
    | "Exit"
    | "Bounce"
    | "Checkpoint";
  props?: Record<string, string | number | boolean>;
};
const cat = (name: Parameters<typeof kitten>[0]): Entry => ({
  art: kitten(name),
  group: "Cats",
  behavior: "Still",
});
const pet = (name: Parameters<typeof friend>[0]): Entry => ({
  art: friend(name),
  group: "Friends",
  behavior: "Still",
});
const critter = (name: Parameters<typeof creature>[0], foe = false): Entry =>
  foe
    ? { art: creature(name), group: "Enemies", behavior: "Patrol", props: { range: 32, speed: 24 } }
    : { art: creature(name), group: "Friends", behavior: "Still" };

export const pack = {
  Tuxedo: cat("Tuxedo"),
  Calico: cat("Calico"),
  Snowshoe: cat("Snowshoe"),
  Wizard: cat("Wizard"),
  Sailor: cat("Sailor"),
  PeachCat: cat("Peach"),
  Bunny: pet("Bunny"),
  Fox: pet("Fox"),
  Puppy: pet("Puppy"),
  Panda: pet("Panda"),
  Bear: pet("Bear"),
  Frog: pet("Frog"),
  Hamster: pet("Hamster"),
  Axolotl: pet("Axolotl"),
  Raccoon: pet("Raccoon"),
  Mouse: pet("Mouse"),
  Owl: critter("Owl"),
  Chick: critter("Chick"),
  Duck: critter("Duck"),
  Robin: critter("Robin"),
  Penguin: critter("Penguin"),
  Turtle: critter("Turtle"),
  Moth: critter("Moth"),
  Bat: critter("Bat", true),
  Ghost: critter("Ghost", true),
  Crab: critter("Crab", true),
  Snail: critter("Snail", true),
  Hedgehog: critter("Hedgehog", true),
  Dragon: critter("Dragon", true),
  Mousebot: critter("Mousebot", true),
  ...expedition,
  ...wilds,
  ...ruins,
  ...orbit,
  ...equipment,
  ...pickups,
  ...valley,
} satisfies Record<string, Entry>;
export type PackArt = keyof typeof pack;
export const packIds = Object.keys(pack) as PackArt[];
export const catalogue: Partial<Record<string, Entry>> = pack;
const baseGroups: Record<string, string> = {
  Cat: "Cats",
  Slime: "Enemies",
  Bee: "Enemies",
  Star: "Prizes",
  Heart: "Prizes",
  Gem: "Prizes",
  Fish: "Prizes",
  Door: "Level tools",
  Spring: "Level tools",
  Flag: "Level tools",
  Button: "Screens",
  Text: "Screens",
  Box: "Level tools",
};
export function group(art: string) {
  return catalogue[art]?.group ?? baseGroups[art] ?? "Garden";
}
