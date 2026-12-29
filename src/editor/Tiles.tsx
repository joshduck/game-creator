import { Braces, Copy, Footprints, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { lawn } from "../pack/isotiles";
import { tileImage } from "./art";
import { Inspector, Section } from "./Inspector";
import {
  builtinTile,
  defaultTile,
  type Game,
  includeTile,
  paletteTiles,
  type Tile,
  type TileType,
  tileSettings,
  uid,
} from "./model";
import { readPixels } from "./Pixel";
import { eraseTile } from "./paint";
import { ButtonField, Field, Thumb } from "./ui";
import type { Edit } from "./useProject";

export function tileDrawing(game: Game, source?: Tile, copy = false, iso = false) {
  const width = source ? tileImage(game, source).width : iso ? 32 : 16;
  const id: Tile = source && !copy ? source : `tile-${uid()}`;
  const name = source ? tileSettings(game, source).name : "My tile";
  return {
    tile: true as const,
    id,
    name: copy ? name.slice(0, 59) + " copy" : name,
    pixels: source
      ? readPixels(tileImage(game, source), width, 16)
      : Array<string>(width * 16).fill(""),
    collision: source
      ? tileSettings(game, source).collision
      : width === 32
        ? ("scenery" as const)
        : ("wall" as const),
  };
}

type Props = {
  game: Game;
  select: (id: Tile) => void;
  draw: (source?: Tile, copy?: boolean) => void;
};
export function TilePalette({ game, select, draw, selected }: Props & { selected?: Tile }) {
  return (
    <>
      <button type="button" className="wide" onClick={() => draw()}>
        <Plus size={18} />
        Create new
      </button>
      <p>Pick a tile, then tap or drag to paint.</p>
      <div className="catalog tilePalette">
        {paletteTiles(game).map((id) => (
          <button type="button" key={id} aria-pressed={selected === id} onClick={() => select(id)}>
            <span>
              <Thumb img={tileImage(game, id)} />
            </span>
            {tileSettings(game, id).name}
          </button>
        ))}
      </div>
    </>
  );
}

const options = [
  ["wall", "Solid", "Block movement from every side."],
  ["platform", "Platform", "Jump up through it and land on top."],
  ["scenery", "Scenery", "Walk or fall right through it."],
] as const;
export function TileSettings({
  game,
  select,
  draw,
  id,
  edit,
  chooseTiles,
  renderPanel,
}: Props & {
  renderPanel?: (body: ReactNode, footer: ReactNode) => ReactNode;
  id: Tile;
  edit: Edit;
  chooseTiles?: (diamond: boolean) => void;
}) {
  const settings = tileSettings(game, id);
  const wide = settings.pixels?.length === 512;
  function variant(diamond: boolean) {
    if (diamond === wide) return;
    const next: Tile = ("tile-" + uid()) as Tile;
    const source = tileImage(game, id);
    const pixels = readPixels(source, source.width, 16);
    const width = diamond ? 32 : 16;
    // Centre the original pixels in the new frame. Never stretch or overwrite the source.
    const art = Array.from({ length: width * 16 }, (_, n) => {
      const x = (n % width) + (source.width - width) / 2;
      return x < 0 || x >= source.width
        ? ""
        : (pixels[Math.floor(n / width) * source.width + x] ?? "");
    });
    edit((g) => {
      g.tileTypes ??= {};
      g.tileTypes[next] = {
        name: settings.name.slice(0, 52) + (diamond ? " diamond" : " square"),
        pixels: art,
        collision: settings.collision === "platform" && diamond ? "wall" : settings.collision,
      };
    });
    chooseTiles?.(diamond);
    select(next);
  }
  const original = builtinTile(id);
  const initial = defaultTile(id);
  const unchanged =
    original &&
    settings.name === initial.name &&
    settings.collision === initial.collision &&
    (settings.pixels === initial.pixels ||
      (settings.pixels &&
        initial.pixels &&
        settings.pixels.every((p, i) => p === initial.pixels?.[i])));
  function update(values: Partial<TileType>) {
    edit((g) => {
      g.tileTypes ??= {};
      g.tileTypes[id] = { ...settings, ...values };
    });
  }
  function remove() {
    if (!original && !confirm("Delete this tile and erase it from every level? You can undo this."))
      return;
    edit((g) => {
      if (g.tileTypes) delete g.tileTypes[id];
      if (original) includeTile(g, id);
      else
        for (const level of g.levels) {
          for (const [key, tile] of Object.entries(level.ground))
            if (tile === id) eraseTile(level, Number(key));
        }
    });
    if (!original) select(settings.pixels?.length === 512 ? lawn : "Grass");
  }
  const actions = (
    <>
      <button type="button" className="soft" onClick={() => draw(id, true)}>
        <Copy size={16} />
        {renderPanel ? "Duplicate tile" : "Copy tile"}
      </button>
      <button
        type="button"
        className={original ? "soft" : "danger soft"}
        disabled={!!unchanged}
        onClick={remove}
      >
        {original ? <RotateCcw size={16} /> : <Trash2 size={16} />}
        {original ? "Reset tile" : "Delete tile"}
      </button>
    </>
  );
  const identity = (
    <>
      <Field
        label="Name"
        value={settings.name}
        change={(v) => update({ name: String(v).trim().slice(0, 64) || settings.name })}
      />
      {chooseTiles && (
        <>
          <ButtonField label="Shape">
            {["Square", "Diamond"].map((label) => (
              <button
                type="button"
                className="soft"
                key={label}
                aria-pressed={wide === (label === "Diamond")}
                onClick={() => variant(label === "Diamond")}
              >
                {label}
              </button>
            ))}
          </ButtonField>
          <small className="fieldHint">{wide ? 32 : 16} × 16 pixels</small>
          <p>
            {wide ? "Square copies the middle 16 pixels." : "Diamond makes a wider copy."} Existing
            tiles stay put.
          </p>
        </>
      )}
    </>
  );
  const collision = (
    <Section title={renderPanel ? "Collision" : "How it works"} icon={Footprints} tone="teal">
      <div className="tileOptions">
        {options
          .filter(([key]) => !wide || key !== "platform")
          .map(([collision, label, tip]) => (
            <button
              type="button"
              className="plain"
              key={collision}
              aria-pressed={settings.collision === collision}
              onClick={() => update({ collision })}
            >
              <strong>{label}</strong>
              <span>{tip}</span>
            </button>
          ))}
      </div>
      {settings.collision === "platform" && (
        <p>In a top-down game, platforms act like solid walls.</p>
      )}
    </Section>
  );
  if (renderPanel)
    return renderPanel(
      <>
        <Section title="Type properties" icon={Braces}>
          {identity}
        </Section>
        {collision}
      </>,
      actions,
    );
  return (
    <Inspector
      title={settings.name}
      kind="Tile"
      picture={<Thumb img={tileImage(game, id)} />}
      actions={
        <>
          <button type="button" className="soft full" onClick={() => draw(id)}>
            <Pencil size={16} /> Edit artwork
          </button>
          {actions}
        </>
      }
    >
      <div className="settingGroup identityFields">
        {identity}
        <p>
          {wide ? 32 : 16} × 16 pixels. Changes apply everywhere this tile appears. Use Copy tile to
          make a new version.
        </p>
      </div>
      {collision}
    </Inspector>
  );
}
