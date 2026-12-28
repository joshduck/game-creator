import type { Game, Item, Level } from "./model";
import { iso } from "./projection";

export function plane(game: Game, i: Item) {
  if (i.screen) return 3;
  const layer = game.objects[i.object]?.layer;
  return layer === "Ground" ? 0 : layer === "Foreground" ? 2 : 1;
}
export function depth(l: Level, i: Item) {
  return iso(l) ? i.x + i.y : 0;
}
// Rendering never changes event order. Manually stacked items break depth ties.
export function ordered(items: Item[], player?: string, l?: Level, game?: Game) {
  const automatic = l && iso(l);
  return items.toSorted((a, b) => {
    const layer = game ? plane(game, a) : Number(a.screen);
    const diff = layer - (game ? plane(game, b) : Number(b.screen));
    if (diff) return diff;
    if (automatic && layer === 1) {
      const d = depth(l, a) - depth(l, b);
      if (d) return d;
    }
    if (!automatic || a.screen) {
      const z = Number(a.props.z ?? 0) - Number(b.props.z ?? 0);
      if (z) return z;
    }
    return (
      (a.stack ?? (player === a.id ? Number.MAX_SAFE_INTEGER : 0)) -
      (b.stack ?? (player === b.id ? Number.MAX_SAFE_INTEGER : 0))
    );
  });
}
