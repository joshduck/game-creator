import { tileImage } from "./art";
import { cell, freeTileBase, stamp, tilePosition } from "./grid";
import type { Game, Level, Tile } from "./model";

type Position = { x: number; y: number; width: 16 | 32 };
export type Placement = Position & { key: number; id: Tile; order: number };
const masks = new WeakMap<HTMLCanvasElement, Uint8ClampedArray>();
function alpha(game: Game, t: Placement) {
  const image = tileImage(game, t.id);
  let mask = masks.get(image);
  if (!mask) {
    mask = image.getContext("2d")!.getImageData(0, 0, image.width, 16).data;
    masks.set(image, mask);
  }
  return (x: number, y: number) =>
    x >= t.x && x < t.x + t.width && y >= t.y && y < t.y + 16
      ? mask![4 * ((y - t.y) * t.width + x - t.x) + 3]!
      : 0;
}

// Query a small window of the sparse grid. Older maps retain their old row
// order until painted. Integer object keys alone do not retain insertion order.
export function tilesIn(l: Level, left: number, top: number, w: number, h: number) {
  const result: Placement[] = [];
  function add(key: number) {
    const id = l.ground[key];
    if (id) result.push({ ...tilePosition(key, l), key, id, order: l.paintOrder?.[key] ?? 0 });
  }
  for (let y = Math.floor(top / 8) * 8 - 8; y < top + h; y += 8) {
    const shift = y % 16 === 0 ? 0 : 16;
    for (
      let x = Math.max(0, Math.ceil((left - 16 - shift) / 32)) * 32 + shift;
      x < left + w + 16;
      x += 32
    )
      if (y >= -8) add(stamp(x, y));
    if (y >= 0 && !shift)
      for (let x = Math.max(0, Math.floor(left / 16)) * 16; x < left + w; x += 16) add(cell(x, y));
  }
  if (l.freeTiles)
    for (const [k, p] of Object.entries(l.freeTiles))
      if (p.x < left + w && p.x + p.width > left && p.y < top + h && p.y + 16 > top) add(Number(k));
  return result.sort((a, b) => a.order - b.order || a.y - b.y || b.width - a.width || a.x - b.x);
}

export function tileAt(game: Game, l: Level, x: number, y: number) {
  x = Math.floor(x);
  y = Math.floor(y);
  return tilesIn(l, x, y, 1, 1).findLast((t) => alpha(game, t)(x, y) > 0);
}
export function eraseTile(l: Level, key: number) {
  delete l.ground[key];
  if (l.paintOrder) delete l.paintOrder[key];
  if (l.freeTiles) delete l.freeTiles[key];
}

export function paintTile(game: Game, l: Level, id: Tile, target: number | Position) {
  const serial = (l.paintSerial ?? 0) + 1;
  l.paintSerial = serial;
  const key = typeof target === "number" ? target : freeTileBase + serial;
  const p = typeof target === "number" ? tilePosition(key, l) : target;
  if (p.width === 32) l.drawingOrder ??= "Automatic";
  l.paintOrder ??= {};
  const order = l.paintOrder;
  // A transparent replacement can leave part of the previous tile visible.
  const previous = l.ground[key];
  if (previous && previous !== id) {
    const under = freeTileBase + serial;
    l.freeTiles ??= {};
    l.freeTiles[under] = p;
    l.ground[under] = previous;
    order[under] = order[key] ?? 0;
  }
  if (typeof target !== "number") {
    l.freeTiles ??= {};
    l.freeTiles[key] = target;
  }
  l.ground[key] = id;
  order[key] = serial;
  const near = tilesIn(l, p.x - 32, p.y - 16, p.width + 64, 48);
  const masks = near.map((t) => alpha(game, t));
  // A tile can be covered by several newer neighbours together.
  for (let i = near.length - 2; i >= 0; i--) {
    const t = near[i]!;
    if (t.x >= p.x + p.width || t.x + t.width <= p.x || t.y >= p.y + 16 || t.y + 16 <= p.y)
      continue;
    let visible = false;
    pixels: for (let y = t.y; y < t.y + 16; y++)
      for (let x = t.x; x < t.x + t.width; x++) {
        if (!masks[i]!(x, y)) continue;
        let covered = false;
        for (let j = i + 1; j < near.length; j++)
          if (masks[j]!(x, y) === 255) {
            covered = true;
            break;
          }
        if (!covered) {
          visible = true;
          break pixels;
        }
      }
    if (!visible) eraseTile(l, t.key);
  }
  return key;
}
