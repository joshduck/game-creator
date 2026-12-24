// Original 16 × 16 artwork. Use the existing custom tile format on disk so
// earlier editions can play levels with the same art and collision rules.
type Collision = "scenery" | "wall" | "platform";
type Stamp = (color: string, x: number, y: number, w?: number, h?: number) => void;
type Design = { name: string; collision: Collision; pixels: string[] };
export const tilePack = new Map<`tile-${string}`, Design>();
function design(
  n: number,
  name: string,
  collision: Collision,
  base: string,
  paint: (r: Stamp) => void,
) {
  const pixels = Array<string>(256).fill(base);
  paint((color, x, y, w = 1, h = 1) => {
    for (let j = Math.max(0, y); j < Math.min(16, y + h); j++)
      pixels.fill(color, j * 16 + Math.max(0, x), j * 16 + Math.min(16, x + w));
  });
  // Stable IDs, independent of the order in the palette. Never reuse a number.
  tilePack.set(`tile-9d35c72a-03f8-4d27-80bc-${String(n).padStart(12, "0")}`, {
    name,
    collision,
    pixels,
  });
}

design(1, "Path", "scenery", "#dfa76b", (r) => {
  r("#ebb979", 0, 2, 9, 3);
  r("#ebb979", 12, 11, 4, 3);
  r("#ebb979", 0, 11, 2, 3);
  r("#c98e59", 5, 8, 4, 2);
  r("#ffe2a3", 5, 8, 3);
  r("#bf8055", 12, 4, 2);
  r("#efc581", 4, 13, 3);
  r("#ffd592", 11, 1, 3);
  r("#cb8d59", 2, 10);
});
design(2, "Lawn", "scenery", "#72b956", (r) => {
  for (const [x, y] of [
    [2, 4],
    [11, 10],
    [5, 14],
  ] as const) {
    r("#509b4c", x, y, 3);
    r("#509b4c", x - 1, y - 1);
    r("#a7d963", x + 1, y - 2, 1, 2);
    r("#a7d963", x + 3, y - 1);
  }
  r("#91ca5e", 8, 6, 3);
  r("#91ca5e", 0, 10, 2);
});
design(3, "Sand", "scenery", "#f3cc88", (r) => {
  r("#e1ad6a", 0, 5, 5);
  r("#e1ad6a", 5, 4, 5);
  r("#ffe3a3", 4, 3, 6);
  r("#ffe3a3", 12, 12, 4);
  r("#e7b675", 11, 13, 5);
  r("#e7b675", 1, 9, 2);
  r("#c4915d", 8, 11);
  r("#fff0b7", 8, 10, 2);
  r("#cb9965", 13, 5, 2);
});
design(4, "Cobbles", "scenery", "#757184", (r) => {
  for (let y = 0; y < 16; y += 8)
    for (let x = -y / 2; x < 16; x += 8) {
      r("#9b98a5", x, y + 1, 7, 6);
      r("#9b98a5", x + 1, y, 5);
      r("#c4bfc0", x + 1, y, 5);
      r("#b0acb2", x, y + 1, 6, 4);
      r("#858398", x + 1, y + 6, 5);
    }
  r("#858398", 3, 2, 2);
  r("#858398", 8, 12);
});
design(5, "Boards", "scenery", "#874e43", (r) => {
  for (let i = 0; i < 4; i++) {
    const y = i * 4,
      x = (i * 7 + 2) % 16;
    r(i % 2 ? "#bd7551" : "#cf855b", 0, y, 16, 3);
    r("#e49f67", 0, y, 16);
    r("#884a42", x, y, 1, 3);
    r("#884a42", x + 2, y + 1);
    r("#a66046", (x + 6) % 16, y + 2, 4);
  }
});
design(6, "Pond", "wall", "#278cb4", (r) => {
  r("#2ca5bf", 0, 0, 16, 5);
  r("#2ca5bf", 4, 4, 8, 2);
  r("#2a76a7", 0, 11, 7, 3);
  r("#2a76a7", 11, 9, 5, 4);
  r("#63dadd", 1, 5, 5);
  r("#abf8e0", 6, 4, 3);
  r("#4dc5d7", 9, 12, 5);
  r("#94ecde", 13, 11, 3);
  r("#5fd5d6", 3, 15, 2);
});
design(7, "Hedge", "wall", "#21554b", (r) => {
  r("#29674c", 0, 1, 16, 13);
  r("#398d4d", 0, 1, 16, 10);
  for (const [x, y] of [
    [0, 3],
    [6, 2],
    [12, 3],
    [2, 8],
    [9, 7],
    [14, 9],
  ] as const) {
    r("#2c7849", x, y, 5, 4);
    r("#60ae4b", x, y - 1, 5, 3);
    r("#60ae4b", x + 1, y - 2, 3);
    r("#a7d453", x + 1, y - 2, 2);
    r("#a7d453", x, y - 1);
    r("#91c945", x + 2, y + 3, 2);
  }
  r("#459751", 1, 13, 2);
  r("#459751", 7, 12, 2);
  r("#459751", 10, 13);
});
design(8, "Brick", "wall", "#683847", (r) => {
  for (let y = 0; y < 16; y += 4)
    for (let x = -(y % 8); x < 16; x += 8) {
      r("#bb5043", x, y, 7, 3);
      r("#ea8056", x, y, 7);
      r("#fdac69", x, y, 2);
      r("#933947", x + 5, y + 2, 2);
    }
});
design(9, "Castle", "wall", "#443b58", (r) => {
  r("#77708b", 0, 1, 15, 12);
  r("#a299aa", 0, 0, 15, 9);
  r("#d7cad0", 1, 0, 13);
  r("#bdb4bc", 0, 1, 1, 7);
  r("#7d7792", 13, 2, 2, 7);
  r("#c3bbca", 2, 8, 11);
  r("#443b58", 0, 9, 15);
  r("#544f71", 0, 13, 15, 2);
  r("#837d98", 6, 2, 2);
  r("#837d98", 5, 3);
  r("#5a5676", 10, 11, 2);
});
design(10, "Snow", "wall", "#577eae", (r) => {
  r("#85bfd9", 0, 2, 16, 11);
  r("#afdeed", 0, 1, 16, 8);
  r("#efffff", 0, 0, 16, 5);
  for (const [x, y] of [
    [0, 4],
    [5, 6],
    [11, 5],
  ] as const) {
    r("#efffff", x, y - 2, 5, 3);
    r("#d1f4ff", x, y + 1, 5);
    r("#cff3ff", x + 1, y + 2, 2, 3);
    r("#94d9e8", x + 3, 12, 2, 3);
  }
  r("#d0edf8", 3, 1, 3);
  r("#d0edf8", 10, 3, 2);
});
design(11, "Cliff", "wall", "#6b3d49", (r) => {
  r("#995049", 0, 1, 16, 13);
  for (const x of [0, 6, 12]) {
    r("#c76848", x, 3, 4, 10);
    r("#7a3a41", x + 4, 6, 1, 9);
    r("#ed8950", x, 2, 1, 8);
  }
  r("#ed9359", 0, 0, 16, 6);
  r("#ffbe6f", 0, 0, 16, 2);
  r("#ffbe6f", 0, 5, 8);
  r("#ca6846", 11, 3, 3);
  r("#ffd580", 3, 2, 4);
  r("#b6583d", 0, 12, 6);
});
design(12, "Crate", "wall", "#613b3d", (r) => {
  r("#d18343", 1, 1, 14, 14);
  r("#81443a", 3, 3, 10, 10);
  for (const x of [4, 7, 10]) r("#ae5d39", x, 4, 2, 8);
  for (let i = 2; i < 13; i++) {
    r("#d18343", i, 13 - i, 2, 2);
    r("#fcb95f", i, 13 - i, 2);
  }
  r("#ffd275", 1, 1, 14);
  r("#f0a558", 1, 1, 1, 14);
  for (const x of [2, 13]) for (const y of [2, 13]) r("#653b3b", x, y);
});
design(13, "Steel", "wall", "#302f48", (r) => {
  r("#565475", 1, 1, 14, 14);
  r("#8587aa", 1, 1, 14, 11);
  r("#aaaec9", 1, 1, 14, 2);
  r("#616385", 4, 4, 8, 6);
  r("#76779a", 5, 5, 7, 5);
  for (const x of [2, 13])
    for (const y of [3, 10]) {
      r("#464766", x, y);
      r("#c1c7df", x, y + 1);
    }
  r("#298bad", 5, 13, 6);
  r("#75f0ea", 5, 13, 4);
});
design(14, "Basalt", "wall", "#302941", (r) => {
  for (const [x, y] of [
    [0, 0],
    [8, 0],
    [0, 8],
    [8, 8],
  ] as const) {
    r("#53465a", x, y + 1, 7, 6);
    r("#706076", x + 1, y, 5, 2);
    r("#90778b", x + 2, y, 3);
    r("#41364e", x + 2, y + 5, 5, 2);
    r("#41364e", x + 4, y + 4, 2);
  }
  r("#fb753d", 4, 7, 6);
  r("#ffbb47", 6, 7, 2);
  r("#ba4542", 7, 8, 1, 3);
});
design(15, "Bridge", "platform", "", (r) => {
  r("#65333c", 0, 4, 16, 4);
  r("#a3543b", 0, 4, 16, 2);
  for (let x = 0; x < 16; x += 8) {
    r("#683842", x, 0, 7, 6);
    r("#d78248", x, 0, 7, 4);
    r("#ffbe68", x, 0, 7);
    r("#7a423a", x + 2, 2);
    r("#683842", x + 2, 8, 2, 5);
    r("#e0a254", x + 2, 8, 1, 4);
  }
});
design(16, "Girder", "platform", "", (r) => {
  r("#33354e", 0, 0, 16, 9);
  r("#8392ab", 0, 0, 16, 2);
  r("#cad6d7", 0, 0, 16);
  r("#484c6e", 0, 6, 16, 2);
  for (let i = -4; i < 16; i += 8) for (let j = 0; j < 3; j++) r("#ffb631", i - j, 2 + j, 4);
  r("#b6cae0", 3, 6, 2);
  r("#b6cae0", 11, 6, 2);
});
for (const [n, name] of [
  [17, "Road"],
  [18, "Road N–S"],
  [19, "Road E–W"],
  [20, "Crossing"],
] as const) {
  design(n, name, "scenery", "#4b5062", (r) => {
    r("#53596c", 2, 3, 3);
    r("#414658", 12, 12, 2);
    r("#575d71", 3, 13, 2);
    if (n === 18) r("#ffc757", 7, 3, 2, 10);
    if (n === 19) r("#ffc757", 3, 7, 10, 2);
    if (n === 20) for (let x = 1; x < 16; x += 4) r("#d2d6d9", x, 2, 2, 12);
  });
}
