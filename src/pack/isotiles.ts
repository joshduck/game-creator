// Original 32 × 16 sprites. The two-pixel steps interlock at (16, 8).
// Each motif is drawn directly in diamond pixels, independent of the square pack.
type ID = `tile-${string}`;
type Design = { name: string; pixels: string[]; collision: "wall" | "scenery" | "platform" };
export const isoTiles = new Map<ID, Design>();
function tile(
  n: number,
  name: string,
  base: string,
  light: string,
  dark: string,
  marks: number[][],
  wall = false,
) {
  const pixels = Array<string>(512).fill("");
  for (let y = 0; y < 16; y++) {
    const edge = 1 + 2 * Math.max(7 - y, y - 8);
    pixels.fill(base, 32 * y + edge, 32 * (y + 1) - edge);
  }
  for (const [x = 0, y = 0, w = 1] of marks) {
    for (let i = 0; i < Math.abs(w); i++) {
      const k = 32 * y + x + i;
      if (pixels[k]) pixels[k] = w > 0 ? light : dark;
    }
  }
  const id: ID = `tile-afc91a34-1c42-4d9b-b520-${String(n).padStart(12, "0")}`;
  isoTiles.set(id, { name, pixels, collision: wall ? "wall" : "scenery" });
  return id;
}
export const lawn = tile(1, "Lawn", "#72b956", "#afe46d", "#418c4b", [
  [5, 7, -3],
  [6, 6, 1],
  [8, 5, 1],
  [20, 9, -4],
  [19, 8, -1],
  [21, 7, 1],
  [23, 8, 2],
  [14, 12, 3],
  [17, 3, -2],
  [12, 2, 2],
]);
tile(2, "Path", "#dda26b", "#ffda90", "#bf7955", [
  [11, 3, 4],
  [10, 4, -3],
  [19, 10, 4],
  [18, 11, -4],
  [6, 8, 2],
  [14, 6, -2],
  [13, 13, 3],
  [23, 6, -2],
  [17, 7, 1],
]);
tile(
  3,
  "Pond",
  "#3d92c0",
  "#9ce6e6",
  "#2d74ac",
  [
    [4, 7, 5],
    [8, 6, 3],
    [12, 3, -7],
    [16, 4, -6],
    [14, 10, 6],
    [19, 9, 5],
    [24, 8, 3],
    [11, 12, -7],
    [14, 13, -3],
    [12, 8, 1],
  ],
  true,
);
const seams = Array.from({ length: 16 }, (_, y) => [
  [(y * 2 + 14) % 32, y, -2],
  [(y * 2 + 30) % 32, y, -2],
  [(y * 2 + 12) % 32, y, 2],
  [(y * 2 + 28) % 32, y, 2],
]).flat();
tile(4, "Boards", "#b97452", "#e8a16c", "#805042", [
  ...seams,
  [6, 8, -2],
  [8, 7, -2],
  [10, 6, -2],
  [20, 10, -2],
  [22, 9, -2],
]);
const bricks = [
  ...seams,
  [12, 6, -2],
  [14, 5, -2],
  [16, 4, -2],
  [18, 3, -2],
  [14, 13, -2],
  [16, 12, -2],
  [18, 11, -2],
  [20, 10, -2],
];
tile(5, "Rock", "#6e7892", "#a7bad2", "#414961", bricks, true);
tile(6, "Paving", "#b7ab9c", "#eadcc8", "#887c79", bricks);
tile(7, "Sand", "#f5c97e", "#ffe6ac", "#d99d63", [
  [10, 4, 4],
  [13, 5, 4],
  [16, 6, 4],
  [18, 7, -3],
  [20, 8, -2],
  [8, 10, -3],
  [14, 12, 4],
  [7, 7, 2],
]);
tile(8, "Snow", "#e0efff", "#ffffff", "#a1c7e8", [
  [9, 6, 5],
  [12, 5, 4],
  [4, 7, -3],
  [17, 11, -5],
  [21, 10, -3],
  [19, 9, 4],
  [15, 12, 4],
  [17, 3, -2],
]);
tile(9, "Ice", "#80d1ef", "#dcffff", "#51adcf", [
  [8, 7, 5],
  [10, 6, 5],
  [12, 5, 5],
  [14, 4, 5],
  [16, 3, 5],
  [18, 10, 2],
  [20, 9, 2],
  [22, 8, 2],
  [9, 10, -6],
  [14, 11, -3],
]);
tile(
  10,
  "Lava",
  "#e74839",
  "#ffc953",
  "#a52d42",
  [
    [5, 8, -6],
    [10, 9, -3],
    [12, 10, -3],
    [14, 11, 5],
    [18, 10, 6],
    [20, 9, 3],
    [10, 4, 6],
    [15, 5, 3],
    [21, 6, -5],
    [14, 7, -3],
  ],
  true,
);
tile(11, "Flowers", "#70b354", "#fff4bb", "#e65769", [
  [7, 7, 3],
  [8, 6, 1],
  [8, 8, 1],
  [19, 9, -3],
  [20, 8, -1],
  [20, 10, -1],
  [15, 3, -2],
  [12, 12, 2],
  [24, 6, 2],
]);
tile(12, "Slate", "#474867", "#707997", "#2a304f", bricks);
