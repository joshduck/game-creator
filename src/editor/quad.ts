export type Corner = [number, number];
export type Quad = [Corner, Corner, Corner, Corner];
export function box(w: number, h: number): Quad {
  return [
    [0, 0],
    [w, 0],
    [w, h],
    [0, h],
  ];
}
export function diamond(w: number, h: number): Quad {
  return [
    [w / 2, 0],
    [w, h / 2],
    [w / 2, h],
    [0, h / 2],
  ];
}
export function base(w: number, h: number, width: number, depth: number): Quad {
  const a = Math.min(w / 2, h, width * 16),
    b = Math.min(w / 2, h, depth * 16);
  return [
    [w / 2 - a + b, h - (a + b) / 2],
    [w / 2 + b, h - b / 2],
    [w / 2, h],
    [w / 2 - a, h - a / 2],
  ];
}
export function valid(q: Quad) {
  return q.every(([x, y], i) => {
    const [u, v] = q[(i + 1) % 4]!,
      [s, t] = q[(i + 2) % 4]!;
    return (u - x) * (t - y) > (v - y) * (s - x);
  });
}
