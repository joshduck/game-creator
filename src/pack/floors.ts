import { surface } from "../scene";
import { type Brush, brushes } from "./ink";

// One repeat spans 24 × 14 map cells, including the half row below the screen.
// These original pixel patterns use no horizon or directional shadows.
export const floors = [
  "Garden grass",
  "Sand dunes",
  "Shallows",
  "Snowfield",
  "Dungeon",
  "Cabin floor",
  "Space deck",
  "Game board",
] as const;
export type Floor = (typeof floors)[number];
export function floorLayers(floor: Floor) {
  return { sky: "Blank", far: "None", near: "None", floor } as const;
}

type Ground = (b: Brush, random: (limit: number) => number) => void;
const patterns: Record<Floor, Ground> = {
  "Garden grass": ({ r, o }, rand) => {
    r("#6db056", 0, 0, 384, 224);
    for (let i = 0; i < 36; i++) {
      const x = rand(335),
        y = rand(200);
      const c = i % 3 ? "#76b95c" : "#64a954";
      o(c, x, y, 30, 11);
      o(c, x + 12, y + 3, 36, 13);
      o(c, x + 6, y + 10, 16, 8);
    }
    for (let i = 0; i < 137; i++) {
      const x = rand(378),
        y = rand(216) + 3;
      r("#56984e", x + 1, y, 4);
      r("#56984e", x, y - 1, 2);
      r("#97ce62", x + 2, y - 2, 1, 2);
      r("#a3d668", x + 4, y - 1);
      if (i % 8 === 0) {
        r("#528a48", x + 1, y - 3, 1, 3);
        r("#fff1b8", x, y - 3, 3);
        r("#f4b346", x + 1, y - 3);
      }
    }
  },
  "Sand dunes": ({ r, o }, rand) => {
    r("#e8b673", 0, 0, 384, 224);
    for (let i = 0; i < 40; i++) {
      const x = rand(338),
        y = rand(206),
        w = rand(20) + 12;
      o("#efc07b", x, y, w + 10, 10);
      r("#dca76a", x, y + 6, 6);
      r("#dca76a", x + 6, y + 5, w - 6);
      r("#dca76a", x + w, y + 4, 7);
      r("#ffda91", x + 3, y + 5, 3);
      r("#ffda91", x + 6, y + 4, w - 6);
    }
    for (let i = 0; i < 120; i++) {
      const x = rand(378),
        y = rand(218);
      r("#cb935e", x, y + 1, 2);
      r("#ffd892", x, y, 2);
      r("#d8a263", x + 4, y + 3);
    }
  },
  Shallows: ({ r, o, shine }, rand) => {
    r("#298ab2", 0, 0, 384, 224);
    for (let i = 0; i < 52; i++) {
      const x = rand(322),
        y = rand(200),
        c = i % 2 ? "#259bb9" : "#297fac";
      o(c, x, y, 42, 12);
      o(c, x + 14, y + 4, 43, 15);
    }
    for (let i = 0; i < 103; i++) {
      const x = rand(362),
        y = rand(214) + 2;
      r("#57c4cf", x, y, 7);
      r("#57c4cf", x + 7, y - 1, 6);
      r("#45b3c5", x + 13, y, 5);
      r("#73d4d8", x + 6, y + 3, 5);
      if (i % 7 === 0) shine(x + 7, y - 1, "#bcf6df");
    }
  },
  Snowfield: ({ r, o }, rand) => {
    r("#c1e2eb", 0, 0, 384, 224);
    for (let i = 0; i < 42; i++) {
      const x = rand(333),
        y = rand(200);
      o("#adcfdf", x, y + 4, 37, 14);
      o("#d5eef2", x + 1, y + 2, 37, 14);
      o("#d5eef2", x + 14, y, 34, 11);
      r("#e8fcff", x + 12, y + 2, 12);
    }
    for (let i = 0; i < 68; i++) {
      const x = rand(375),
        y = rand(215);
      r("#99c5da", x, y + 2, 6);
      r("#8db8d3", x + 1, y, 1, 2);
      r("#91b9d0", x + 4, y, 1, 2);
      r("#edffff", x + 1, y + 3, 5);
    }
    for (let i = 0; i < 4; i++) {
      const x = rand(310),
        y = rand(188);
      for (let j = 0; j < 7; j++) {
        const a = x + j * 8,
          b = y + j * 3 + (j % 2) * 6;
        r("#9bbfd3", a, b, 3, 2);
        r("#9bbfd3", a + 3, b);
        r("#f0ffff", a, b + 2, 3);
      }
    }
  },
  Dungeon: ({ r, l }, rand) => {
    r("#302e4a", 0, 0, 384, 224);
    for (let y = 0; y < 224; y += 16)
      for (let x = -(y % 32); x < 384; x += 32) {
        r(rand(3) ? "#44405f" : "#494563", x, y, 31, 15);
        r("#5a5370", x + 1, y, 29);
        r("#3b3855", x, y + 13, 31, 2);
        r("#383650", x + 29, y + 2, 2, 11);
        if (!rand(6)) {
          l("#302e4a", x + 10, y, x + 7, y + 4);
          l("#302e4a", x + 7, y + 4, x + 9, y + 6);
          r("#302e4a", x + 5, y + 4, 3);
        }
        if (!rand(4)) {
          r("#373351", x + 20, y + 8, 3, 2);
          r("#57516b", x + 20, y + 10, 3);
          r("#373351", x + 24, y + 6);
        }
      }
  },
  "Cabin floor": ({ r, o }, rand) => {
    r("#814b3c", 0, 0, 384, 224);
    for (let y = 0; y < 224; y += 16)
      for (let x = -(y % 64); x < 384; x += 64) {
        r((x + y) % 128 ? "#b77651" : "#c38258", x, y, 63, 15);
        r("#d59765", x + 1, y, 62);
        r("#995c43", x, y + 13, 63, 2);
        for (const dx of [3, 59]) for (const dy of [3, 11]) r("#804d40", x + dx, y + dy, 2);
        const a = x + rand(30) + 10;
        r("#a66849", a, y + 4, 15);
        r("#d68f58", a - 4, y + 10, 22);
        if (!rand(3)) {
          o("#a16047", a + 3, y + 5, 9, 4);
          r("#cb8454", a + 5, y + 6, 5);
        }
      }
  },
  "Space deck": ({ r }, rand) => {
    r("#1d2840", 0, 0, 384, 224);
    for (let y = 0; y < 224; y += 32)
      for (let x = 0; x < 384; x += 32) {
        r("#36465e", x + 1, y + 2, 30, 28);
        r("#36465e", x + 3, y, 26, 31);
        r("#51647b", x + 4, y + 1, 24);
        r("#2a3850", x + 4, y + 29, 24);
        for (const a of [4, 26]) for (const b of [4, 25]) r("#1e2c43", x + a, y + b, 2, 2);
        const panel = rand(5);
        if (panel === 0) {
          for (let j = 0; j < 4; j++) {
            r("#1c2d44", x + 8, y + 9 + j * 4, 16, 2);
            r("#4b6074", x + 8, y + 11 + j * 4, 16);
          }
        } else if (panel === 1) {
          r("#1d2840", x + 10, y + 26, 12, 3);
          r("#47c6ce", x + 11, y + 27, 10);
        }
      }
  },
  "Game board": ({ r }) => {
    for (let y = 0; y < 224; y += 16)
      for (let x = 0; x < 384; x += 16) {
        r((x + y) % 32 ? "#a595d1" : "#c2b2e3", x, y, 16, 16);
        r((x + y) % 32 ? "#b4a1da" : "#d3c3ef", x, y, 16);
        r("#9282bf", x, y, 2, 2);
      }
  },
};
const cache = new Map<Floor, HTMLCanvasElement>();
export function floorImage(name: Floor) {
  const hit = cache.get(name);
  if (hit) return hit;
  // Deterministic texture, identical in thumbnails, exports and replays.
  let seed = 431;
  const canvas = surface(384, 224, (g) =>
    patterns[name](brushes(g), (limit) => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return Math.floor((seed / 4294967296) * limit);
    }),
  );
  cache.set(name, canvas);
  return canvas;
}
