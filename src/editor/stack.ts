import { pieces, shape } from "./hitbox";
import type { Game, Item, Level } from "./model";
import type { Quad } from "./quad";

function plane(game: Game, i: Item) {
  if (i.screen) return 3;
  const layer = game.objects[i.object]?.layer;
  return layer === "Ground" ? 0 : layer === "Foreground" ? 2 : 1;
}

function footprint(game: Game, i: Item) {
  const d = game.objects[i.object];
  if (!d || i.screen) return;
  const q = shape(d, i);
  let left = Infinity,
    right = -Infinity,
    bottom = -Infinity,
    top = Infinity;
  for (const [x, y] of q) {
    left = Math.min(left, x);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
    top = Math.min(top, y);
  }
  return {
    parts: d.mask ? pieces(d, i) : [q],
    left: left + i.x,
    right: right + i.x,
    top: top + i.y,
    bottom: bottom + i.y,
  };
}

// Find the front edge of a footprint at a particular world X. With a
// sloping wall, the building's lowest corner can be many pixels away.
function edge(parts: Quad[], item: Item, x: number) {
  const u = x - item.x;
  let y = -Infinity;
  for (const q of parts)
    for (let n = 0; n < 4; n++) {
      const [a, b] = q[n]!,
        [c, d] = q[(n + 1) % 4]!;
      if (a === c || u < Math.min(a, c) || u > Math.max(a, c)) continue;
      y = Math.max(y, b + ((u - a) * (d - b)) / (c - a));
    }
  return y + item.y;
}

export function ordered(items: Item[], player?: string, l?: Level, game?: Game) {
  const automatic = game && l?.drawingOrder === "Automatic";
  const shaped =
    automatic &&
    items.some(
      (i) =>
        !i.screen &&
        (game.objects[i.object]?.mask || game.objects[i.object]?.hitbox || i.props.rotation),
    );
  const feet = new Map<Item, NonNullable<ReturnType<typeof footprint>>>();
  if (shaped && game)
    for (const item of items) {
      const foot = footprint(game, item);
      if (foot) feet.set(item, foot);
    }
  function layer(a: Item, b: Item) {
    const diff = game ? plane(game, a) - plane(game, b) : Number(a.screen) - Number(b.screen);
    return diff || Number(a.props.z ?? 0) - Number(b.props.z ?? 0);
  }
  function bottom(i: Item) {
    return automatic && !i.screen ? (feet.get(i)?.bottom ?? i.y) : 0;
  }
  const sorted = items.toSorted(
    (a, b) =>
      layer(a, b) ||
      bottom(a) - bottom(b) ||
      (a.stack ?? (player === a.id ? Number.MAX_SAFE_INTEGER : 0)) -
        (b.stack ?? (player === b.id ? Number.MAX_SAFE_INTEGER : 0)),
  );
  if (!shaped) return sorted;

  // Compare only nearby footprints. Don't put pair-specific comparisons
  // inside Array.sort, where a third object can make them inconsistent.
  const behind = new Map<Item, Item[]>();
  let changed = false;
  for (let n = 0; n < sorted.length; n++) {
    const a = sorted[n]!,
      f = feet.get(a);
    if (!f) continue;
    for (let k = n - 1; k >= 0; k--) {
      const b = sorted[k]!,
        g = feet.get(b);
      if (!g || g.bottom < f.top || layer(a, b)) break;
      const left = Math.max(f.left, g.left),
        right = Math.min(f.right, g.right);
      if (left >= right) continue;
      const x = (left + right) / 2;
      const first = edge(f.parts, a, x),
        second = edge(g.parts, b, x);
      if (!Number.isFinite(first) || !Number.isFinite(second)) continue;
      const reverse = first < second;
      if (reverse) changed = true;
      const front = reverse ? b : a;
      const deps = behind.get(front) ?? [];
      deps.push(reverse ? a : b);
      behind.set(front, deps);
    }
  }
  if (!changed) return sorted;
  const done = new Set<Item>(),
    out: Item[] = [];
  function draw(item: Item) {
    if (done.has(item)) return;
    done.add(item);
    for (const back of behind.get(item) ?? []) draw(back);
    out.push(item);
  }
  for (const item of sorted) draw(item);
  return out;
}
