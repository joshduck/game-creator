import type { Definition, Item, Level } from "./model";
export type Point = { x: number; y: number };
export const iso = (l: Level) => l.perspective === "Isometric";
export function extent(l: Level) {
  const span = l.width + l.height;
  return iso(l) ? { width: span, height: Math.ceil(span / 2) + 64 } : l;
}
// Projection is confined to view and pointer boundaries. World coordinates
// and physics stay on the same 16-pixel square grid in every perspective.
export function project(l: Level, x: number, y: number) {
  return iso(l) ? { x: l.height + x - y, y: 48 + (x + y) / 2 } : { x, y };
}
export function unproject(l: Level, x: number, y: number) {
  const u = (x - l.height) / 2;
  return iso(l) ? { x: y - 48 + u, y: y - 48 - u } : { x, y };
}
export function viewItem(l: Level, i: Item) {
  return !iso(l) || i.screen ? i : { ...i, ...project(l, i.x, i.y) };
}
export function align(l: Level, n: number, grid: boolean) {
  const size = iso(l) ? (l.snap ?? 16) : grid ? 16 : 0;
  return size ? Math.round(n / size) * size : n;
}
export function cameraFor(l: Level, item?: Point) {
  const bounds = extent(l);
  const p = item ? project(l, item.x, item.y) : { x: bounds.width / 2, y: bounds.height / 2 };
  return {
    x: Math.max(0, Math.min(bounds.width - 384, Math.round(p.x - 192))),
    y: Math.max(0, Math.min(bounds.height - 216, Math.round(p.y - 120))),
  };
}
export function footprint(d: Definition) {
  return { w: (d.footWidth ?? 1) * 16, h: (d.footDepth ?? 1) * 16 };
}
