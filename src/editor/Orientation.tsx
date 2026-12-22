import { FlipHorizontal2, FlipVertical2, RotateCw } from "lucide-react";
import type { Definition, Item, Orientation } from "./model";

export function OrientationTools({
  def,
  item,
  change,
}: {
  def: Definition;
  item?: Item;
  change: (orientation?: Orientation) => void;
}) {
  const own = item ? item.orientation : def.orientation;
  const { turns, flipX, flipY } = own ??
    def.orientation ?? { turns: 0, flipX: false, flipY: false };
  return (
    <fieldset className="orientation">
      <legend>Flip &amp; rotate · {turns * 90}°</legend>
      <div>
        <button
          type="button"
          className="soft"
          aria-pressed={flipX}
          aria-label="Flip left to right"
          onClick={() => change({ turns, flipX: !flipX, flipY })}
        >
          <FlipHorizontal2 size={18} />
          Left/right
        </button>
        <button
          type="button"
          className="soft"
          aria-pressed={flipY}
          aria-label="Flip up and down"
          onClick={() => change({ turns, flipX, flipY: !flipY })}
        >
          <FlipVertical2 size={18} />
          Up/down
        </button>
        <button
          type="button"
          className="soft"
          aria-label="Rotate clockwise 90 degrees"
          onClick={() => change({ turns: (turns + 1) % 4, flipX: flipY, flipY: flipX })}
        >
          <RotateCw size={18} />
          Turn 90°
        </button>
      </div>
      {own && (
        <button className="plain" type="button" onClick={() => change(undefined)}>
          {item ? "Use type’s direction" : "Reset direction"}
        </button>
      )}
    </fieldset>
  );
}
