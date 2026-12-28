import { shape } from "./hitbox";
import type { Game, Item, Level } from "./model";

export function plane(game: Game, i: Item) {
  if (i.screen) return 3;
  const layer = game.objects[i.object]?.layer;
  return layer === "Ground" ? 0 : layer === "Foreground" ? 2 : 1;
}

// Use the same lower edge as Python's self.bottom. An unturned full picture
// ends at the anchor. A smaller or rotated outline can end above or below it.
export function bottom(game: Game, i: Item) {
  const d = game.objects[i.object];
  if (!d || (!d.hitbox && !i.props.rotation)) return i.y;
  const q = shape(d, i);
  return i.y + Math.max(q[0][1], q[1][1], q[2][1], q[3][1]);
}
export function ordered(items: Item[], player?: string, l?: Level, game?: Game) {
  const automatic = game && l?.drawingOrder === "Automatic";
  const edges = automatic
    ? new Map(items.filter((i) => !i.screen).map((i) => [i, bottom(game, i)]))
    : undefined;
  return items.toSorted((a, b) => {
    const diff = game ? plane(game, a) - plane(game, b) : Number(a.screen) - Number(b.screen);
    if (diff) return diff;
    const z = Number(a.props.z ?? 0) - Number(b.props.z ?? 0);
    if (z) return z;
    if (edges && !a.screen) {
      const d = edges.get(a)! - edges.get(b)!;
      if (d) return d;
    }
    return (
      (a.stack ?? (player === a.id ? Number.MAX_SAFE_INTEGER : 0)) -
      (b.stack ?? (player === b.id ? Number.MAX_SAFE_INTEGER : 0))
    );
  });
}
