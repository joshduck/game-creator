import type { Game, Item, Level } from "./model";
import { iso } from "./projection";

export function plane(game: Game, i: Item) {
  if (i.screen) return 3;
  const layer = game.objects[i.object]?.layer;
  return layer === "Ground" ? 0 : layer === "Foreground" ? 2 : 1;
}
// Rendering never changes event order. Manually stacked items break depth ties.
export function ordered(items: Item[], player?: string, l?: Level, game?: Game) {
  const depth = l && (iso(l) || l.perspective === "Top down");
  return items.toSorted((a, b) => {
    const layer = game ? plane(game, a) : Number(a.screen);
    const diff = layer - (game ? plane(game, b) : Number(b.screen));
    if (diff) return diff;
    if (depth && layer === 1) {
      const d = iso(l!) ? a.x + a.y - b.x - b.y : a.y - b.y;
      if (d) return d;
    }
    return (
      (a.stack ?? (player === a.id ? Number.MAX_SAFE_INTEGER : 0)) -
      (b.stack ?? (player === b.id ? Number.MAX_SAFE_INTEGER : 0))
    );
  });
}
