import { FlipHorizontal2, FlipVertical2, RotateCcw, RotateCw } from "lucide-react";
import type { Definition, Item, Orientation } from "./model";

import { ButtonField } from "./ui";

export function OrientationTools({
  def,
  item,
  change,
  reset,
}: {
  def: Definition;
  item?: Item;
  reset?: () => void;
  change: (orientation?: Orientation) => void;
}) {
  const own = item ? item.orientation : def.orientation;
  const { turns, flipX, flipY } = own ??
    def.orientation ?? { turns: 0, flipX: false, flipY: false };
  const swapped = !!(reset && Number(item?.props.rotation) % 180 === 90);
  const turn = (delta: number) =>
    change({ turns: (turns + delta / 90 + 4) % 4, flipX: flipY, flipY: flipX });
  const flips = (
    <>
      <button
        type="button"
        className="soft"
        aria-pressed={swapped ? flipY : flipX}
        title="Flip left to right"
        aria-label="Flip left to right"
        onClick={() =>
          change(swapped ? { turns, flipX, flipY: !flipY } : { turns, flipX: !flipX, flipY })
        }
      >
        <FlipVertical2 size={18} />
        {!reset && "Flip horizontal"}
      </button>
      <button
        type="button"
        className="soft"
        aria-pressed={swapped ? flipX : flipY}
        title="Flip up and down"
        aria-label="Flip up and down"
        onClick={() =>
          change(swapped ? { turns, flipX: !flipX, flipY } : { turns, flipX, flipY: !flipY })
        }
      >
        <FlipHorizontal2 size={18} />
        {!reset && "Flip vertical"}
      </button>
    </>
  );
  const restore = def.behavior !== "Button" && (own || (reset && !!item?.props.rotation)) && (
    <button className="plain" type="button" onClick={reset ?? (() => change(undefined))}>
      Reset direction
    </button>
  );
  if (reset)
    return (
      <>
        <ButtonField label="Flip">{flips}</ButtonField>
        {restore}
      </>
    );
  return (
    <fieldset className="orientation">
      <legend>Flip &amp; rotate · {turns * 90}°</legend>
      <div>
        {flips}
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
      {restore}
    </fieldset>
  );
}
