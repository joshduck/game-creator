import type { Item } from "./model";

// Paint order is independent of simulation, numbering and event order.
export function ordered(items: Item[], player?: string) {
  return items.toSorted(
    (a, b) =>
      Number(a.screen) - Number(b.screen) ||
      (a.stack ?? (player === a.id ? Number.MAX_SAFE_INTEGER : 0)) -
        (b.stack ?? (player === b.id ? Number.MAX_SAFE_INTEGER : 0)),
  );
}
