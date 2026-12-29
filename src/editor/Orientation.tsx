import { FlipHorizontal2, FlipVertical2, RotateCcw, RotateCw } from "lucide-react";
import type { Definition, Item, Orientation } from "./model";

export function OrientationTools({
  def,
  item,
  change,
  rotate,
  reset,
}: {
  def: Definition;
  item?: Item;
  rotate?: (degrees: number) => void;
  reset?: () => void;
  change: (orientation?: Orientation) => void;
}) {
  const own = item ? item.orientation : def.orientation;
  const { turns, flipX, flipY } = own ??
    def.orientation ?? { turns: 0, flipX: false, flipY: false };
  const swapped = !!(rotate && Number(item?.props.rotation) % 180 === 90);
  const turn = (delta: number) =>
    rotate
      ? rotate(delta)
      : change({ turns: (turns + delta / 90 + 4) % 4, flipX: flipY, flipY: flipX });
  return (
    <fieldset className="orientation">
      <legend>Flip &amp; rotate{!rotate && " · " + turns * 90 + "°"}</legend>
      <div>
        <button
          type="button"
          className="soft"
          aria-pressed={swapped ? flipY : flipX}
          aria-label="Flip left to right"
          onClick={() =>
            change(swapped ? { turns, flipX, flipY: !flipY } : { turns, flipX: !flipX, flipY })
          }
        >
          <FlipHorizontal2 size={18} />
          Flip horizontal
        </button>
        <button
          type="button"
          className="soft"
          aria-pressed={swapped ? flipX : flipY}
          aria-label="Flip up and down"
          onClick={() =>
            change(swapped ? { turns, flipX: !flipX, flipY } : { turns, flipX, flipY: !flipY })
          }
        >
          <FlipVertical2 size={18} />
          Flip vertical
        </button>
        <button
          type="button"
          className="soft"
          aria-label="Rotate counterclockwise 90 degrees"
          onClick={() => turn(-90)}
        >
          <RotateCcw size={18} /> Turn left
        </button>
        <button
          type="button"
          className="soft"
          aria-label="Rotate clockwise 90 degrees"
          onClick={() => turn(90)}
        >
          <RotateCw size={18} />
          Turn right
        </button>
      </div>
      {(own || (rotate && !!item?.props.rotation)) && (
        <button className="plain" type="button" onClick={reset ?? (() => change(undefined))}>
          {item ? "Use type’s direction" : "Reset direction"}
        </button>
      )}
    </fieldset>
  );
}
