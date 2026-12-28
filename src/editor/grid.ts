import type { Level } from "./model";

type Point = { x: number; y: number };

// Keep the original compact keys for square tiles, including large maps.
const extended = 16777216,
  columns = 625000;
export function cell(x: number, y: number) {
  const col = Math.floor(x / 16),
    row = Math.floor(y / 16);
  return row < 16 ? col * 16 + row : extended + (row - 16) * columns + col;
}
export function decodeCell(key: number) {
  return key < extended
    ? { col: Math.floor(key / 16), row: key % 16 }
    : { col: (key - extended) % columns, row: 16 + Math.floor((key - extended) / columns) };
}

// A stamp stores its horizontal centre and top in screen pixels. The extra row
// allows the top half of a picture to extend beyond the map. No art transforms.
const start = 1_000_000_000_000,
  stride = 1_000_000;
export function stamp(x: number, top: number) {
  return start + (top / 8 + 1) * stride + x / 16;
}
// Beyond all square and diamond cells, including a 10-million-pixel world.
export const freeTileBase = 3_000_000_000_000;
export function nextTileKey(level: Level) {
  return freeTileBase + ((level.paintSerial ?? 0) + 1);
}
export function isStamp(key: number) {
  return key >= start;
}
export function tilePosition(key: number, level?: Level): { x: number; y: number; width: 16 | 32 } {
  if (level?.freeTiles?.[key]) return level.freeTiles[key];
  if (isStamp(key)) {
    const n = key - start;
    return { x: (n % stride) * 16 - 16, y: (Math.floor(n / stride) - 1) * 8, width: 32 };
  }
  const { col, row } = decodeCell(key);
  return { x: col * 16, y: row * 16, width: 16 };
}
// Two staggered rows repeat every 16 pixels. A tap outside a diamond's
// sloping edge belongs to its neighbour in the next row.
function diamondPoint(x: number, y: number): Point {
  const u = Math.round(x / 32) * 32,
    v = Math.round(y / 16) * 16;
  if (Math.abs(x - u) + 2 * Math.abs(y - v) <= 16) return { x: u, y: v };
  return { x: u + (x < u ? -16 : 16), y: v + (y < v ? -8 : 8) };
}
export function snap(level: Level, x: number, y: number, enabled: boolean) {
  if (!enabled) return { x, y };
  if (level.grid !== "Diamond") return { x: Math.round(x / 16) * 16, y: Math.round(y / 16) * 16 };
  // Each family of corners is a rectangular lattice. Compare actual distances,
  // especially near the centre where the vertical corners are much closer.
  const a = { x: Math.round(x / 32) * 32, y: Math.round(y / 16) * 16 };
  const b = { x: Math.round((x - 16) / 32) * 32 + 16, y: Math.round((y - 8) / 16) * 16 + 8 };
  return Math.hypot(a.x - x, a.y - y) < Math.hypot(b.x - x, b.y - y) ? a : b;
}
export function brushCell(level: Pick<Level, "grid">, x: number, y: number) {
  if (level.grid !== "Diamond") return cell(x, y);
  // Sample the centre of each pixel so clicks on a stepped edge select
  // the stamp whose artwork actually covers it.
  const p = diamondPoint(Math.floor(x) + 0.5, Math.floor(y) + 0.5 - 8);
  return stamp(p.x, p.y);
}
export function cameraFor(l: Level, item?: Point) {
  const focus = item ?? l.cameraCentre;
  return {
    x: Math.max(0, Math.min(l.width - 384, Math.round((focus?.x ?? 0) - 192))),
    y: Math.max(0, Math.min(l.height - 216, Math.round((focus?.y ?? 0) - 120))),
  };
}
