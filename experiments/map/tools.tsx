import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Boxes,
  Check,
  ChevronDown,
  Clipboard,
  Eraser,
  Grid2X2,
  Hand,
  Images,
  LibraryBig,
  MapPin,
  Minus,
  MousePointer2,
  Paintbrush,
  Palette,
  Plus,
  Ruler,
  Settings2,
  X,
} from "lucide-react";
import { useState } from "react";
import { tileImage } from "../../src/editor/art";
import { Backdrops } from "../../src/editor/Backdrops";
import { builtinTile, type Tile, tileSettings, tiles } from "../../src/editor/model";
import { TileSettings } from "../../src/editor/Tiles";
import { Thumb } from "../../src/editor/ui";
import { ManageLevels } from "../panels/flyouts";
import { type Batch, blank, type Shape, useLab } from "../panels/model";
import { Icon } from "../panels/objects";
import type { Trial } from "./design";

const commands = [
  ["Pan", Hand],
  ["Select", MousePointer2],
  ["Place object", Boxes],
  ["Draw map", Paintbrush],
  ["Background", Images],
] as const;

import { LevelActions, type Menu, Popup, Size } from "../../src/workspace/menus";

export { LevelActions, type Menu, Popup, Size };

type Pick = (name?: Menu) => void;
function Pan() {
  const c = useLab();
  return (
    <div className="menuRow">
      <button
        type="button"
        aria-label="Zoom out"
        className="soft square"
        disabled={c.zoom <= 100}
        onClick={() => c.scale(Math.max(100, c.zoom - 25))}
      >
        <Minus />
      </button>
      <button type="button" aria-label="Reset zoom" className="plain" onClick={() => c.scale(100)}>
        {c.zoom}%
      </button>
      <button
        type="button"
        aria-label="Zoom in"
        className="soft square"
        disabled={c.zoom >= 400}
        onClick={() => c.scale(Math.min(400, c.zoom + 25))}
      >
        <Plus />
      </button>
      {c.level.width > 384 && (
        <>
          <button
            type="button"
            className="plain square"
            aria-label="Pan left"
            disabled={!c.cam}
            onClick={() => c.pan(Math.max(0, c.cam - 96))}
          >
            <ArrowLeft />
          </button>
          <button
            type="button"
            className="plain square"
            aria-label="Pan right"
            disabled={c.cam >= c.level.width - 384}
            onClick={() => c.pan(Math.min(c.level.width - 384, c.cam + 96))}
          >
            <ArrowRight />
          </button>
        </>
      )}
      {c.level.height > 216 && (
        <>
          <button
            type="button"
            className="plain square"
            aria-label="Pan up"
            disabled={!c.top}
            onClick={() => c.raise(Math.max(0, c.top - 54))}
          >
            <ArrowUp />
          </button>
          <button
            type="button"
            className="plain square"
            aria-label="Pan down"
            disabled={c.top >= c.level.height - 216}
            onClick={() => c.raise(Math.min(c.level.height - 216, c.top + 54))}
          >
            <ArrowDown />
          </button>
        </>
      )}
      <small>Drag the map to pan</small>
    </div>
  );
}
function Select({ choose, selected }: { choose: Pick; selected: boolean }) {
  const c = useLab();
  return (
    <div className="menuRow">
      <button type="button" className="plain" aria-pressed={c.grid} onClick={() => c.snap(!c.grid)}>
        <Grid2X2 />
        Snap to grid
      </button>
      <button type="button" className="soft" onClick={() => choose("Object types")}>
        <Boxes />
        Object types
      </button>
      {selected && c.item && (
        <button
          type="button"
          className="plain"
          onClick={() => {
            c.stamp(c.type, "move");
            choose();
          }}
        >
          <MapPin />
          Move by tap
        </button>
      )}
      {c.clipboard && (
        <button
          type="button"
          className="plain"
          onClick={() => {
            if (c.clipboard) c.paste(c.clipboard);
            choose();
          }}
        >
          <Clipboard />
          Paste
        </button>
      )}
    </div>
  );
}
function Place({ choose, shelf, browse }: { choose: Pick; shelf: boolean; browse: boolean }) {
  const c = useLab();
  const [kind, how] = useState<Batch>(c.batch && c.batch !== "move" ? c.batch : "single");
  return (
    <>
      {!browse && (
        <div className="menuRow">
          {(["single", "repeat", "row"] as const).map((k) => (
            <button
              key={k}
              type="button"
              className="plain"
              aria-pressed={kind === k}
              onClick={() => {
                how(k);
                if (c.batch) c.stamp(c.type, k);
              }}
            >
              {{ single: "One", repeat: "Stamp", row: "Row" }[k]}
            </button>
          ))}
          {kind === "row" && (
            <>
              <button
                type="button"
                className="soft square"
                aria-label="Fewer objects"
                disabled={c.count <= 2}
                onClick={() => c.howMany(c.count - 1)}
              >
                <Minus />
              </button>
              <b>{c.count}</b>
              <button
                type="button"
                className="soft square"
                aria-label="More objects"
                disabled={c.count >= 20}
                onClick={() => c.howMany(c.count + 1)}
              >
                <Plus />
              </button>
            </>
          )}
        </div>
      )}
      <p>
        {browse
          ? "Choose the shared properties for a type."
          : kind === "row"
            ? "Pick a type, then tap both ends of your row."
            : kind === "repeat"
              ? "Pick a type and tap once for each instance."
              : "Choose a type and tap the map to place it."}
      </p>
      <div className="flyList typeGrid">
        {c.types.map((d) => (
          <button
            type="button"
            key={d.id}
            className="typeChip"
            aria-pressed={!!c.batch && d === c.def}
            aria-label={(browse ? "Inspect type " : "Place ") + d.name}
            onClick={() => {
              if (browse) c.chooseType(d.id);
              else c.stamp(d.id, kind);
              if (!shelf || browse) choose();
            }}
          >
            <Icon def={d} />
            <span>
              {d.name}
              <small>{c.level.items.filter((i) => i.object === d.id).length} here</small>
            </span>
          </button>
        ))}
      </div>
      {!browse && (
        <div className="menuRow moreChoices">
          <button
            type="button"
            className="soft"
            onClick={() => {
              choose();
              c.nextBatch(kind);
              c.open("library");
            }}
          >
            <LibraryBig />
            Library
          </button>
          <button
            type="button"
            className="soft"
            onClick={() => {
              choose();
              c.draw(blank(), kind);
            }}
          >
            <Palette />
            Draw new
          </button>
        </div>
      )}
    </>
  );
}
function Drawing({ shelf, choose }: { shelf: boolean; choose: Pick }) {
  const c = useLab();
  const [shape, pick] = useState<Shape>(c.shape);
  const custom = Object.keys(c.game.tileTypes ?? {}).filter(
    (t) => !builtinTile(t as Tile),
  ) as Tile[];
  function paint(tile: Tile, style: Shape, erase = false) {
    c.pickTile(tile);
    c.paintShape(style);
    if (erase) c.setTool("Erase");
    if (!shelf) choose();
  }
  return (
    <>
      <div className="menuRow">
        {(["Brush", "Block", "Outline"] as const).map((s) => (
          <button
            type="button"
            className="plain"
            key={s}
            aria-pressed={shape === s}
            onClick={() => {
              pick(s);
              if (shelf) paint(c.tile, s);
            }}
          >
            {s}
          </button>
        ))}
        <button
          type="button"
          className="plain"
          aria-pressed={c.tool === "Erase"}
          onClick={() => paint(c.tile, shape, true)}
        >
          <Eraser />
          Erase
        </button>
      </div>
      <p>
        {shape === "Brush"
          ? "Select a tile and tap or drag to paint."
          : "Select a tile, then tap opposite corners."}
      </p>
      <div className="flyList tileBar">
        {[...tiles, ...custom].map((t) => (
          <button
            type="button"
            className="plain"
            key={t}
            aria-pressed={c.tile === t && c.tool === t}
            onClick={() => paint(t, shape)}
          >
            <Thumb img={tileImage(c.game, t)} />
            {tileSettings(c.game, t).name}
          </button>
        ))}
      </div>
      <div className="menuRow moreChoices">
        <button
          type="button"
          className="soft"
          onClick={() => {
            choose();
            c.drawTile();
          }}
        >
          <Plus />
          New tile
        </button>
        <button type="button" className="soft" onClick={() => choose("Tile properties")}>
          <Settings2 />
          Edit tile
        </button>
        <button type="button" className="soft" onClick={() => choose("Map size")}>
          <Ruler />
          Size
        </button>
      </div>
    </>
  );
}
export function Options({
  name,
  choose,
  shelf,
  selected = true,
}: {
  name: Menu;
  choose: Pick;
  shelf: boolean;
  selected?: boolean;
}) {
  const c = useLab();
  switch (name) {
    case "Pan":
      return <Pan />;
    case "Select":
      return <Select choose={choose} selected={selected} />;
    case "Place object":
    case "Object types":
      return <Place key={name} choose={choose} shelf={shelf} browse={name === "Object types"} />;
    case "Levels":
      return (
        <>
          <ManageLevels />
          <LevelActions choose={choose} />
        </>
      );
    case "Map size":
      return <Size choose={choose} />;
    case "Draw map":
      return <Drawing choose={choose} shelf={shelf} />;
    case "Tile properties":
      return (
        <TileSettings
          id={c.tile}
          game={c.game}
          select={c.pickTile}
          edit={c.edit}
          draw={(t, copy) => {
            choose();
            c.drawTile(t, copy);
          }}
        />
      );
    case "Background":
      return <Backdrops key={c.level.id} game={c.game} level={c.level} change={c.change} />;
  }
}
export function Toolbox({ trial, menu, choose }: { trial: Trial; menu?: Menu; choose: Pick }) {
  const c = useLab();
  const paint = c.tool !== "Select" && c.tool !== "Hand";
  const active =
    c.tool === "Hand" ? "Pan" : paint ? "Draw map" : c.batch ? "Place object" : "Select";
  const inline =
    menu === "Pan" || menu === "Select" || (trial.shelf && commands.some(([n]) => n === menu));
  const hint =
    c.batch === "row"
      ? (c.corner ? "Tap the end" : "Tap the start") + " · " + c.count + " " + c.def?.name
      : c.batch === "move"
        ? "Tap a new position"
        : c.batch
          ? (c.batch === "repeat" ? "Stamp " : "Place ") + c.def?.name
          : paint
            ? (c.tool === "Erase" ? "Erase" : tileSettings(c.game, c.tile).name) +
              " · " +
              (c.shape === "Brush"
                ? "Drag to paint"
                : c.corner
                  ? "Tap the other corner"
                  : "Tap the first corner")
            : "";
  return (
    <>
      <section className="mapTools" aria-label="Map tools">
        {commands.map(([name, Glyph]) => (
          <button
            className="plain"
            type="button"
            key={name}
            data-menu={name}
            aria-expanded={menu === name}
            aria-pressed={menu === name || (!menu && active === name)}
            onClick={() => {
              if (name === "Pan") c.setTool("Hand");
              else if (name === "Select") c.stop();
              else if (name !== active) c.stop();
              choose(menu === name ? undefined : name);
            }}
          >
            <Glyph />
            <span>{name}</span>
            <ChevronDown />
          </button>
        ))}
      </section>
      {menu && inline ? (
        <section className="subTools" aria-label={menu + " settings"} data-menu={menu}>
          <div className="choices">
            <Options key={menu} name={menu} choose={choose} shelf />
          </div>
          <button
            type="button"
            className="plain square"
            aria-label="Close submenu"
            onClick={() => choose()}
          >
            <X />
          </button>
        </section>
      ) : null}
      {hint && (
        <div className="toolHint" role="status">
          <MapPin />
          {hint}
          <button
            type="button"
            className="plain"
            onClick={() => {
              c.stop();
              choose();
            }}
          >
            <Check />
            Done
          </button>
        </div>
      )}
      {menu && !inline && (
        <Popup key={menu} name={menu} choose={choose}>
          <Options name={menu} choose={choose} shelf={false} />
        </Popup>
      )}
    </>
  );
}
