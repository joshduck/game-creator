import { dimensions } from "./art";
import type { Definition, Item, Level } from "./model";
import { iso } from "./projection";
import { box, type Corner, type Quad } from "./quad";

// Local offsets from the bottom centre. Z changes the picture, never the ground contact.
export function shape(level: Level, d: Definition, item?: Item): Quad {
  const { w, h } = dimensions(d, item);
  const pose = item?.orientation ?? d.orientation;
  const turns = pose?.turns ?? 0,
    odd = turns % 2;
  const width = odd ? h : w,
    height = odd ? w : h;
  const props = item?.props ?? d.props;
  const scale = typeof props.scale === "number" ? Math.min(8, Math.max(0.1, props.scale)) : 1;
  const angle = ((typeof props.rotation === "number" ? props.rotation : 0) * Math.PI) / 180;
  const cos = Math.cos(angle),
    sin = Math.sin(angle);
  const projected = iso(level) && !item?.screen;
  return (d.hitbox ?? box(width, height)).map(([x, y]): Corner => {
    x -= width / 2;
    y -= height / 2;
    for (let n = 0; n < turns; n++) [x, y] = [-y, x];
    if (!!pose?.flipX !== (props.flipped === true)) x = -x;
    if (pose?.flipY) y = -y;
    const u = scale * (x * cos - y * sin),
      v = scale * (x * sin + y * cos - h / 2);
    return projected ? [v + u / 2, v - u / 2] : [u, v];
  }) as Quad;
}
export function bounds(q: Quad) {
  const xs = q.map((p) => p[0]),
    ys = q.map((p) => p[1]),
    left = Math.min(...xs),
    top = Math.min(...ys);
  return { left, top, w: Math.max(...xs) - left, h: Math.max(...ys) - top };
}
export function geometry(l: Level, d: Definition, i?: Item) {
  const q = shape(l, d, i),
    { left, top, w, h } = bounds(q);
  return { _quad: q, _left: left, _top: top, width: w, height: h };
}
export function placed(q: Quad, x: number, y: number): Quad {
  return q.map(([u, v]) => [u + x, v + y]) as Quad;
}
// For each edge normal, find the interval in which the moving origin
// would put its shape inside the other one. Rust clips movement to it.
export function intervals(a: Quad, b: Quad) {
  const axes: [number, number, number, number][] = [];
  for (const q of [a, b])
    for (let i = 0; i < 4; i++) {
      const [u, v] = q[i]!,
        [s, t] = q[(i + 1) % 4]!;
      const len = Math.hypot(v - t, s - u),
        x = (v - t) / len,
        y = (s - u) / len;
      if (axes.some(([nx, ny]) => Math.abs(nx * y - ny * x) < 1e-10)) continue;
      const project = ([u, v]: Corner) => u * x + v * y,
        pa = a.map(project),
        pb = b.map(project);
      axes.push([x, y, Math.min(...pb) - Math.max(...pa), Math.max(...pb) - Math.min(...pa)]);
    }
  return axes;
}
export function touches(a: Quad, b: Quad, edge = true) {
  const epsilon = edge ? 1e-7 : -1e-7;
  // Most candidate pairs are far apart. Reject them before building axes.
  for (const i of [0, 1] as const) {
    const a0 = a[0][i],
      a1 = a[1][i],
      a2 = a[2][i],
      a3 = a[3][i],
      b0 = b[0][i],
      b1 = b[1][i],
      b2 = b[2][i],
      b3 = b[3][i];
    if (
      Math.max(a0, a1, a2, a3) + epsilon < Math.min(b0, b1, b2, b3) ||
      Math.min(a0, a1, a2, a3) - epsilon > Math.max(b0, b1, b2, b3)
    )
      return false;
  }
  return intervals(a, b).every((axis) => axis[2] <= epsilon && axis[3] >= -epsilon);
}
