import type { Quad } from "./quad";

// A row is a string of 0s and 1s. Coalesce adjacent pixels once per saved
// mask so a solid picture costs one rectangle, independent of resolution.
const cache = new WeakMap<string[], Quad[]>();
export function rectangles(rows: string[]) {
  const known = cache.get(rows);
  if (known) return known;
  const result: Quad[] = [];
  let above = new Map<number, Quad>();
  for (const [y, row] of rows.entries()) {
    const next = new Map<number, Quad>();
    for (const match of row.matchAll(/1+/g)) {
      const x = match.index,
        right = x + match[0].length;
      const q = above.get(x);
      if (q && q[1][0] === right) {
        q[2][1] = q[3][1] = y + 1;
        next.set(x, q);
      } else {
        const rect: Quad = [
          [x, y],
          [right, y],
          [right, y + 1],
          [x, y + 1],
        ];
        next.set(x, rect);
        result.push(rect);
      }
    }
    above = next;
  }
  cache.set(rows, result);
  return result;
}

export function raster(width: number, height: number, q?: Quad) {
  return Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) =>
      !q ||
      q.every(([a, b], i) => {
        const [c, d] = q[(i + 1) % 4]!;
        return (c - a) * (y + 0.5 - b) >= (d - b) * (x + 0.5 - a);
      })
        ? "1"
        : "0",
    ).join(""),
  );
}
