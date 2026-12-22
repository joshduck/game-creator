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
  lilac,
  lime,
  moss,
  navy,
  orange,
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

type Kitty = "Tuxedo" | "Calico" | "Snowshoe" | "Sailor" | "Wizard" | "Ginger" | "Peach";
export function kitten(style: Kitty) {
  const [fur, shade, ear, scarf] = (
    {
      Ginger: [orange, "#cd613b", orange, teal],
      Tuxedo: ["#514464", "#332c4d", "#514464", red],
      Calico: [cream, "#e8ad83", orange, moss],
      Snowshoe: ["#ead6bf", "#ae837e", "#79596a", blue],
      Sailor: ["#98a5cd", gray, "#8496bb", navy],
      Wizard: [plum, navy, plum, gold],
      Peach: ["#ffbba5", "#dc7c7e", "#ffbba5", rose],
    } as const
  )[style];
  const wizard = style === "Wizard";
  return draw(
    24,
    wizard ? 28 : 21,
    ({ g, o, r, p, shine }, f) => {
      if (wizard) g.translate(0, 7);
      // Tail wraps up the silhouette, with a lighter tip.
      const swing = f === 1 ? 1 : 0;
      o(shade, 2, 10 + swing, 9, 7);
      r(fur, 2, 8 + swing, 4, 5);
      o(fur, 1, 6 + swing, 5, 5);
      r(cream, 1, 7 + swing, 5, 2);
      r(shade, 2, 10 + swing, 4);
      r(ink, 6, 10, 2);
      o(shade, 5, 10, 15, 9);
      o(fur, 5, 10, 15, 7);
      o(cream, 11, 12, 9, 6);
      r(ink, 12, 16, 1, 3);
      for (const x of [6, 10, 15, 18]) {
        const y = 17 + ((f === 2 && x === 6) || (f === 1 && x === 18) ? -1 : 0);
        r(ink, x - 1, y, 4, 3);
        r(fur, x, y, 3, 2);
        r(cream, x, y + 1, 3, 2);
      }
      if (style === "Ginger" || style === "Calico") {
        r(shade, 7, 12, 2, 4);
        r(shade, 5, 13, 2, 2);
      }
      r(ink, 9, 12, 11, 3);
      r(scarf, 9, 12, 11, 2);
      r(gold, 16, 14, 3, 2);
      r(cream, 16, 14);
      for (const x of [8, 18]) {
        const left = x === 8;
        p(style === "Calico" && !left ? ink : ear, x, 6, x + (left ? 0 : 4), 1, x + 4, 6);
        r(pink, x + (left ? 1 : 2), 4, 2, 2);
      }
      o(ink, 7, 4, 16, 10);
      o(fur, 7, 4, 16, 9);
      r(fur, 9, 4, 12, 4);
      if (style === "Calico") {
        o(orange, 8, 4, 6, 5);
        o(ink, 17, 4, 5, 5);
        o(ink, 6, 12, 4, 3);
      }
      if (style === "Snowshoe") o(ear, 10, 6, 12, 6);
      if (style === "Peach") {
        o(rose, 7, 3, 5, 3);
        o(red, 11, 2, 4, 4);
        r(gold, 10, 3, 2, 2);
      }
      if (style === "Ginger" || style === "Sailor")
        for (const x of [12, 15, 18]) r(shade, x, 4, 1, x === 15 ? 3 : 2);
      o(cream, 11, 9, 10, 4);
      for (const x of [11, 19]) {
        r(ink, x, 7, 2, f === 3 ? 1 : 3);
        if (f !== 3) r(white, x, 7);
        r(pink, x - 1, 10, 2);
      }
      r(brown, 15, 10, 2);
      r(brown, 15, 11, 2);
      r(brown, 13, 11);
      r(brown, 18, 11);
      r(brown, 14, 12);
      r(brown, 17, 12);
      if (wizard) {
        p(navy, 9, 3, 13, -6, 19, -5, 15, -4, 18, 3);
        p(purple, 10, 2, 13, -5, 15, -5, 14, 2);
        r(gold, 10, 0, 8, 2);
        r(plum, 6, 2, 15, 2);
        r(lilac, 8, 2, 11);
        shine(13, -2, cream);
      }
      if (style === "Sailor") {
        o(white, 10, 1, 10, 4);
        r(blue, 10, 4, 10);
        r(gold, 14, 1, 2, 2);
      }
    },
    4,
    14,
  );
}

type Pet =
  | "Bunny"
  | "Fox"
  | "Puppy"
  | "Panda"
  | "Bear"
  | "Frog"
  | "Hamster"
  | "Axolotl"
  | "Raccoon"
  | "Mouse";
export function friend(kind: Pet) {
  const [coat, shadow, patch] = (
    {
      Bunny: [white, "#e6bbbd", pink],
      Fox: [orange, bark, ink],
      Puppy: [sand, tan, brown],
      Panda: [white, steel, ink],
      Bear: [tan, bark, brown],
      Frog: [lime, moss, leafGreen],
      Hamster: [sand, orange, coral],
      Axolotl: ["#ffccd0", pink, red],
      Raccoon: [steel, gray, navy],
      Mouse: ["#c5bad4", gray, pink],
    } as const
  )[kind];
  const tall = kind === "Bunny";
  return draw(
    24,
    tall ? 27 : 22,
    ({ o, p, l, r, g }, f) => {
      if (tall) g.translate(0, 5);
      if (kind === "Mouse") {
        l(pink, 7, 18, 2, 17);
        r(pink, 1, 12, 1, 5);
        r(pink, 2, 11, 2);
      }
      if (kind === "Fox" || kind === "Raccoon") {
        o(coat, 1, 8, 9, 11);
        p(coat, 1, 7, 7, 12, 2, 14);
        if (kind === "Fox") p(cream, 1, 7, 6, 10, 2, 13);
        else {
          r(ink, 1, 10, 6, 2);
          r(ink, 2, 14, 7, 2);
        }
      }
      if (kind === "Bunny") o(white, 3, 14, 6, 5);
      o(shadow, 6, 11, 14, 9);
      o(coat, 6, 11, 14, 7);
      o(cream, 10, 12, 8, 7);
      for (const x of [7, 15]) {
        r(ink, x, 18, 5, 2);
        r(coat, x, 19, 4, 2);
      }
      for (const x of [5, 16]) {
        if (tall) {
          o(shadow, x + 1, -4, 5, 13);
          o(white, x, -4, 5, 12);
          o(pink, x + 1, -2, 3, 9);
        } else if (kind === "Axolotl") {
          const a = x === 5 ? 5 : 19,
            b = x === 5 ? 2 : 22;
          for (let i = -1; i <= 1; i++) {
            l(red, a, 9, b, 9 + i * 4);
            r(coral, b - 1, 8 + i * 4, 2, 2);
          }
        } else if (kind === "Fox" || kind === "Raccoon") {
          p(shadow, x - 1, 8, x, 1, x + 5, 6);
          p(patch, x, 5, x, 1, x + 3, 5);
        } else if (kind === "Frog") {
          o(moss, x, 1, 6, 7);
          o(coat, x, 1, 6, 5);
        } else {
          const size = kind === "Mouse" ? 9 : 6;
          o(kind === "Panda" ? ink : shadow, x - 1, 1, size, size);
          o(patch, x, 2, size - 2, size - 2);
        }
      }
      o(shadow, 4, 5, 18, 11);
      o(coat, 4, 4, 18, 11);
      if (kind === "Puppy") {
        o(patch, 3, 4, 5, 9);
        o(patch, 18, 4, 5, 8);
        o(tan, 7, 5, 4, 6);
      }
      if (kind === "Panda" || kind === "Raccoon") for (const x of [6, 15]) o(ink, x, 7, 6, 5);
      if (kind === "Hamster") {
        o(white, 5, 9, 16, 6);
        r(white, 12, 4, 2, 8);
      }
      if (kind === "Fox") {
        p(cream, 4, 10, 13, 13, 21, 10, 17, 14, 9, 14);
        r(ink, 8, 6, 2);
        r(ink, 16, 6, 2);
      }
      if (kind === "Frog") {
        r(leafGreen, 5, 8, 16, 3);
        o(cream, 6, 10, 14, 5);
      }
      for (const x of [8, 16]) {
        const y = kind === "Frog" ? 4 : 8;
        r(ink, x, y, 2, f === 3 ? 1 : 3);
        if (f !== 3) r(white, x, y);
        r(pink, x - 2 + (x === 16 ? 3 : 0), 11, 2);
      }
      if (kind === "Frog" || kind === "Axolotl") {
        r(ink, 11, 11, 4);
        r(ink, 10, 10);
        r(ink, 15, 10);
      } else {
        o(cream, 10, 10, 6, 4);
        r(kind === "Mouse" ? pink : ink, 12, 11, 2);
        r(brown, 12, 12, 2);
        r(brown, 11, 11);
        r(brown, 14, 11);
      }
      for (const x of [7, 16]) {
        o(shadow, x, 14, 4, 4);
        o(coat, x, 14, 3, 3);
      }
      if (kind === "Bunny") {
        r(moss, 13, 13, 1, 3);
        l(leafGreen, 12, 15, 10, 13);
        p(orange, 10, 15, 15, 15, 13, 19);
        r(coral, 13, 16, 3);
      }
      if (kind === "Panda") {
        l(moss, 9, 18, 14, 13);
        l(leafGreen, 12, 15, 17, 14);
      }
      if (kind === "Bear") {
        r(red, 9, 14, 8, 2);
        r(red, 15, 15, 2, 4);
        r(coral, 16, 16, 2);
      }
      if (kind === "Mouse") {
        l(ink, 7, 12, 3, 11);
        l(ink, 18, 12, 22, 11);
      }
    },
    4,
    18,
  );
}
const leafGreen = "#75bc4c";

export const slime = draw(
  22,
  18,
  ({ o, r, l }, f) => {
    o(moss, 1, 6, 20, 11);
    o("#72d963", 1, 4 + f, 20, 11 - f);
    o("#baf467", 4, 5 + f, 10, 3);
    l(moss, 11, 5 + f, 13, 2);
    o(lime, 13, 1, 6, 3);
    o(moss, 6, 1, 5, 3);
    r(white, 4, 8, 2);
    r(white, 3, 9);
    r(ink, 7, 10 + f, 2, 2);
    r(ink, 15, 10 + f, 2, 2);
    r(pink, 5, 12, 2);
    r(pink, 17, 12, 2);
    r(ink, 10, 12 + f, 3);
  },
  2,
  17,
);

export const bee = draw(
  18,
  15,
  ({ o, r, l }, f) => {
    l(ink, 1, 9, 5, 10);
    o(ice, 3, 1 + 2 * f, 6, 6 - 2 * f);
    o(white, 8, 1 + f, 5, 6 - f);
    o(ink, 3, 5, 14, 9);
    o(gold, 3, 6, 13, 7);
    r(ink, 6, 6, 2, 7);
    r(brown, 10, 6, 1, 7);
    r(orange, 11, 12, 3);
    r(ink, 13, 8, 2, 2);
    r(pink, 14, 10, 2);
    r(cream, 11, 6, 3);
  },
  2,
  5,
);
export const butterflyWings = draw(
  16,
  12,
  ({ r, p, l }, f) => {
    for (const sign of [-1, 1]) {
      const a = sign === -1 ? 7 : 8;
      const b = a + sign * (f ? 3 : 6);
      p(purple, a, 5, b, 1, b, 6, a, 8);
      p(lilac, a, 6, b, 2, b, 4);
      p(rose, a, 7, b - sign * 2, 10, b, 8, b, 6);
      r(pink, b - sign, 7, 2, 2);
      l(ink, a, 4, a + 2 * sign, 2);
    }
    r(ink, 7, 4, 2, 5);
  },
  2,
  7,
);

export function creature(
  kind:
    | "Bat"
    | "Ghost"
    | "Crab"
    | "Snail"
    | "Owl"
    | "Chick"
    | "Duck"
    | "Robin"
    | "Penguin"
    | "Hedgehog"
    | "Turtle"
    | "Dragon"
    | "Moth"
    | "Mousebot",
) {
  return draw(
    24,
    20,
    (b, f) => {
      const { o, p, r, l, shine } = b;
      if (kind === "Crab") {
        for (const s of [-1, 1]) {
          const x = s < 0 ? 1 : 17;
          o(red, x, 5 + f, 6, 7);
          r(coral, x + 1, 4 + f, 2, 4);
          r(coral, x + 4, 5 + f, 2, 3);
          l(red, x + 3, 10, 12, 13);
          for (let n = 0; n < 3; n++) l(red, 12, 11, 12 + s * (9 - n * 2), 16 + n);
        }
        o(red, 5, 9, 14, 8);
        o(coral, 5, 8, 14, 7);
        for (const x of [8, 14]) {
          o(cream, x - 1, 5, 4, 6);
          r(ink, x, 7, 2, 3);
        }
        r(ink, 11, 13, 2);
        return;
      }
      if (kind === "Ghost") {
        o(lilac, 5, 2 + f, 14, 14);
        o(ice, 5, 1 + f, 14, 13);
        r(ice, 5, 9, 14, 6);
        for (const x of [5, 10, 15]) o(ice, x, 13, 4, 5 - (x === 10 ? f : 0));
        r(white, 8, 4 + f, 4);
        r(white, 7, 5 + f, 2);
        eyes(b, 8, 8 + f);
        o(plum, 11, 12 + f, 2, 2);
        return;
      }
      if (kind === "Snail" || kind === "Hedgehog" || kind === "Turtle") {
        const spikes = kind === "Hedgehog",
          shell = kind === "Snail";
        const base = spikes ? sand : shell ? gold : lime;
        o(spikes ? brown : moss, 1, 11, 21, 7);
        o(base, 2, 11, 20, 6);
        o(spikes ? brown : shell ? plum : pine, 1, 5, 15, 11);
        if (spikes) {
          for (let x = 1; x <= 13; x += 4) {
            p(bark, x, 10, x + 1, 3, x + 5, 9);
            l(tan, x + 1, 6, x + 2, 7);
            l(tan, x, 11, x + 1, 12);
          }
        } else if (shell) {
          o(purple, 2, 4, 13, 10);
          o(lilac, 4, 6, 9, 7);
          o(plum, 6, 7, 6, 5);
          r(pink, 7, 8, 3, 2);
          for (const x of [17, 21]) {
            r(base, x, 6, 1, 7);
            o(ink, x - 1, 5, 3, 3);
          }
        } else {
          o(moss, 2, 5, 13, 8);
          o(leafGreen, 5, 5, 7, 5);
          r(lime, 3, 9, 2, 2);
          r(lime, 12, 9, 2, 2);
          r(sand, 1, 13, 15, 2);
        }
        o(base, 14, 9, 8, 7);
        r(ink, 18, 11, 2, 2);
        r(pink, 16, 13, 2);
        if (!shell) {
          r(base, 5 + f, 17, 3, 2);
          r(base, 14 - f, 17, 3, 2);
        }
        return;
      }
      if (kind === "Bat" || kind === "Moth" || kind === "Dragon") {
        const bat = kind === "Bat",
          moth = kind === "Moth",
          c = bat ? purple : moth ? pink : teal;
        for (const s of [-1, 1]) {
          const x = 12 + s * 10;
          p(
            bat ? navy : plum,
            12,
            10,
            12 + s * 6,
            3 + f * 4,
            x,
            2 + f * 5,
            x,
            12 + f * 3,
            12 + s * 6,
            10 + f * 3,
            12 + s * 4,
            14,
          );
          p(c, 12, 11, x - s, 4 + f * 4, x - s, 9 + f * 3);
          if (moth) o(cream, x - (s > 0 ? 3 : 0), 7 + f * 3, 3, 3);
        }
        o(c, 7, 7, 10, 10);
        p(c, 7, 10, 7, 3, 11, 7);
        p(c, 13, 7, 17, 3, 17, 10);
        r(bat ? coral : gold, 9, 9, 2, 2);
        r(bat ? coral : gold, 14, 9, 2, 2);
        r(ink, 10, 10);
        r(ink, 14, 10);
        if (moth) r(cream, 11, 12, 2, 4);
        else {
          r(cream, 10, 12, 1, 2);
          r(cream, 14, 12, 1, 2);
        }
        if (kind === "Dragon") {
          o(lime, 8, 12, 9, 4);
          r(pine, 10, 13);
          r(pine, 14, 13);
          r(gold, 11, 4, 2, 3);
        }
        return;
      }
      if (kind === "Mousebot") {
        o(gray, 4, 5, 16, 11);
        o(steel, 4, 4, 16, 10);
        r(navy, 6, 7, 12, 6);
        r(aqua, 8, 8, 2, 3);
        r(aqua, 14, 8, 2, 3);
        r(ink, 11, 1, 2, 4);
        r(coral, 10, 1, 4, 2);
        for (const x of [5, 14]) {
          o(ink, x, 14, 5, 5);
          r(steel, x + 1 + f, 15, 2, 2);
        }
        shine(5, 5);
        return;
      }
      const owl = kind === "Owl",
        penguin = kind === "Penguin",
        duck = kind === "Duck",
        robin = kind === "Robin";
      const c = owl ? tan : penguin ? navy : duck ? cream : robin ? brown : gold;
      for (const x of [7, 13]) r(orange, x, 17, 4, 2);
      o(c, 5, 3, 14, 15);
      o(robin ? coral : cream, 7, 10, 10, 7);
      for (const x of [3, 16])
        o(owl ? bark : penguin ? navy : duck ? sand : robin ? bark : orange, x, 9 - 3 * f, 5, 6);
      if (owl) {
        p(bark, 5, 7, 5, 1, 11, 5);
        p(bark, 13, 5, 19, 1, 19, 7);
        o(cream, 5, 5, 7, 7);
        o(cream, 12, 5, 7, 7);
      } else if (penguin) {
        o(white, 6, 6, 7, 9);
        o(white, 11, 6, 7, 9);
        r(red, 5, 12, 14, 2);
        r(red, 15, 14, 2, 4);
      } else {
        l(c, 10, 4, 9, 1);
        l(c, 11, 3, 13, 1);
      }
      eyes(b, 8, 7);
      p(orange, duck ? 8 : 10, 10, duck ? 16 : 14, 10, 12, 12);
    },
    2,
    kind === "Bat" ? 6 : 20,
  );
}
function eyes({ r }: Brush, x: number, y: number) {
  for (const a of [x, x + 6]) {
    r(ink, a, y, 2, 3);
    r(white, a, y);
  }
  r(pink, x - 2, y + 3, 2);
  r(pink, x + 8, y + 3, 2);
}
