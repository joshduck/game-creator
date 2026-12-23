import {
  Check,
  ChevronDown,
  CodeXml,
  Eraser,
  Gamepad2,
  Hand,
  Images,
  Layers3,
  LibraryBig,
  MousePointer2,
  Paintbrush,
  Palette,
  Plus,
  Ruler,
  Settings2,
  X,
} from "lucide-react";
import { dimensions, tileImage } from "../../src/editor/art";
import {
  builtinTile,
  cell,
  type Definition,
  type Tile,
  tileSettings,
  tiles,
} from "../../src/editor/model";
import { Thumb } from "../../src/editor/ui";
import { type Menu, Options, Popup } from "../map/tools";
import { blank, useLab } from "../panels/model";
import { Icon } from "../panels/objects";
import type { Variant } from "./design";

type Choose = (name?: Menu) => void;

function Tiles({ choose }: { choose: Choose }) {
  const c = useLab();
  const custom = Object.keys(c.game.tileTypes ?? {}).filter(
    (k) => !builtinTile(k as Tile),
  ) as Tile[];
  return (
    <>
      <p>Choose a tile, then tap or drag on the map.</p>
      <div className="flyList tileBar">
        {[...tiles, ...custom].map((t) => (
          <button
            type="button"
            key={t}
            aria-pressed={c.tile === t && c.tool === t}
            className="plain"
            onClick={() => {
              c.pickTile(t);
              choose();
            }}
          >
            <Thumb img={tileImage(c.game, t)} />
            {tileSettings(c.game, t).name}
          </button>
        ))}
      </div>
      <div className="menuRow">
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
function Picker({
  variant,
  add,
  choose,
}: {
  variant: Variant;
  add: (d: Definition) => void;
  choose: Choose;
}) {
  const c = useLab();
  const kind = variant.id === "B" ? "repeat" : "single";
  return (
    <>
      <p>
        {variant.id === "C"
          ? "Choose an object to add it now."
          : variant.id === "A"
            ? "Choose a type, then tap once on the map."
            : "Choose a type, then tap as many places as you like."}
      </p>
      <div className="flyList typeGrid">
        {c.types.map((d) => (
          <button
            type="button"
            key={d.id}
            className="typeChip"
            aria-label={"Add " + d.name}
            onClick={() => add(d)}
          >
            <Icon def={d} />
            <span>
              {d.name}
              <small>{c.level.items.filter((i) => i.object === d.id).length} here</small>
            </span>
          </button>
        ))}
      </div>
      <div className="menuRow">
        <button
          type="button"
          className="soft"
          onClick={() => {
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
    </>
  );
}
export function Tools({
  variant,
  visible,
  menu,
  choose,
}: {
  variant: Variant;
  visible: boolean;
  menu?: Menu;
  choose: Choose;
}) {
  const c = useLab();
  const d = visible ? c.def : undefined;
  const tool =
    c.tool === "Hand"
      ? "Pan"
      : c.tool === "Erase"
        ? "Erase"
        : c.tool !== "Select"
          ? "Draw map"
          : c.batch
            ? "Place object"
            : "Select";
  const active = menu ?? tool;
  const isB = variant.id === "B",
    instant = variant.id === "C";
  function add(type: Definition) {
    choose();
    if (!instant) {
      c.stamp(type.id, isB ? "repeat" : "single");
      return;
    }
    // Positions are measured at the bottom centre of a sprite.
    const { w, h } = dimensions(type);
    const screen = type.behavior === "Button" || type.behavior === "Label";
    const local = c.level.items.map((i) => ({
      x: i.x - (i.screen ? 0 : c.cam),
      y: i.y - (i.screen ? 0 : c.top),
      ...dimensions(c.game.objects[i.object]!, i),
      i,
    }));
    const near = visible && c.item ? local.find((p) => p.i === c.item) : undefined;
    const align = (x: number, offset: number) =>
      c.grid ? Math.round((x + offset) / 16) * 16 - offset : x;
    function free(x: number, y: number) {
      if (x < w / 2 || x + w / 2 >= 384 || y < h || y >= 216) return false;
      if (
        local.some(
          (p) => Math.abs(p.x - x) < (w + p.w) / 2 + 4 && p.y > y - h - 4 && p.y - p.h < y + 4,
        )
      )
        return false;
      if (!screen) {
        for (let a = Math.floor((x - w / 2 + c.cam) / 16) * 16; a < x + w / 2 + c.cam; a += 16) {
          for (let b = Math.floor((y - h + c.top) / 16) * 16; b < y + c.top; b += 16) {
            if (c.level.ground[cell(a, b)]) return false;
          }
        }
      }
      return true;
    }
    for (const dy of [0, -32, 32, -64, 64, -96, 96, -128, 128]) {
      for (const dx of [0, 32, -32, 64, -64, 96, -96, 128, -128, 160, -160, 192, -192, 224, -224]) {
        const x = align((near?.x ?? 192) + dx, screen ? 0 : c.cam),
          y = align((near?.y ?? 108) + dy, screen ? 0 : c.top);
        if (free(x, y)) {
          c.drop(type.id, x, y);
          return;
        }
      }
    }
    // On a crowded screen, let the designer choose where to overlap.
    c.stamp(type.id, "single");
  }
  function toggle(name: Menu) {
    if (name === "Pan") c.setTool("Hand");
    else if (name === "Select") c.stop();
    choose(menu === name ? undefined : name);
  }
  const message =
    c.batch === "move"
      ? "Tap a new position"
      : c.batch === "repeat"
        ? "Tap to stamp " + d?.name
        : c.batch
          ? "Tap to place " + d?.name
          : tool === "Erase"
            ? "Tap an object or tile to erase it"
            : tool === "Draw map"
              ? "Paint " + tileSettings(c.game, c.tile).name
              : "";
  const sub = menu === "Pan" || menu === "Select";
  const canDraw = d && d.behavior !== "Label" && d.behavior !== "Button";
  return (
    <>
      <div className="contextBar" data-hint={!!message}>
        <button
          type="button"
          className="plain"
          aria-label="Game properties"
          onClick={() => c.section("Game")}
        >
          <Gamepad2 />
          <span>
            {c.game.name}
            <small>{c.project.status}</small>
          </span>
        </button>
        {message && (
          <div className="toolHint" role="status">
            <span>{message}</span>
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
        <div className="placementHint">
          {d && !message && (
            <>
              <Icon def={d} />
              <span>{instant ? "Add nearby" : isB ? "Stamp several" : "Place one"}</span>
            </>
          )}
        </div>
        <div className="spacer" />
        <button
          type="button"
          className="plain"
          disabled={!visible}
          onClick={() => c.view("Python")}
        >
          <CodeXml />
          Python
        </button>
        <button
          type="button"
          className="plain"
          disabled={!canDraw && !c.dirty && c.panel !== "Map"}
          onClick={() => {
            if (c.art && c.dirty) c.draw(c.art);
            else if (canDraw) c.draw(d);
            else if (c.panel === "Map") {
              choose();
              c.drawTile(c.tile);
            }
          }}
        >
          <Palette />
          Pixels{c.dirty && <i />}
        </button>
      </div>
      <section aria-label="Map tools" className="mapTools quickTools">
        <button
          type="button"
          aria-label="Levels"
          data-menu="Levels"
          className="plain levelFirst"
          aria-expanded={menu === "Levels"}
          onClick={() => toggle("Levels")}
        >
          <Layers3 />
          <span>{c.level.name}</span>
          <ChevronDown />
        </button>
        <button
          type="button"
          className="plain"
          aria-label="Pan"
          aria-pressed={active === "Pan"}
          aria-expanded={menu === "Pan"}
          onClick={() => toggle("Pan")}
        >
          <Hand />
          <span>Pan</span>
        </button>
        <button
          type="button"
          className="plain"
          aria-label="Select"
          aria-pressed={active === "Select"}
          aria-expanded={menu === "Select"}
          onClick={() => toggle("Select")}
        >
          <MousePointer2 />
          <span>Select</span>
        </button>
        <div className="addSplit" data-menu="Place object">
          <button
            type="button"
            className="plain"
            aria-label={"+ " + (d?.name ?? "Add")}
            aria-pressed={active === "Place object"}
            title={d ? "Add " + d.name : "Add an object"}
            onClick={() => (d ? add(d) : toggle("Place object"))}
          >
            <Plus />
            <span>{d?.name ?? "Add"}</span>
          </button>
          <button
            type="button"
            className="plain changeType"
            aria-label="Choose object type"
            aria-expanded={menu === "Place object"}
            title="Choose object type"
            onClick={() => toggle("Place object")}
          >
            <ChevronDown />
          </button>
        </div>
        <button
          type="button"
          className="plain"
          data-menu="Draw map"
          aria-label="Map"
          aria-pressed={active === "Draw map"}
          aria-expanded={menu === "Draw map"}
          onClick={() => toggle("Draw map")}
        >
          <Paintbrush />
          <span>Map</span>
        </button>
        <button
          type="button"
          className="plain"
          aria-pressed={tool === "Erase"}
          onClick={() => {
            choose();
            if (tool === "Erase") c.stop();
            else c.setTool("Erase");
          }}
        >
          <Eraser />
          <span>Erase</span>
        </button>
        <button
          type="button"
          data-menu="Background"
          className="plain"
          aria-expanded={menu === "Background"}
          onClick={() => toggle("Background")}
        >
          <Images />
          <span>Background</span>
        </button>
      </section>
      {menu && sub && (
        <section className="subTools" aria-label={menu + " options"}>
          <div className="choices">
            <Options name={menu} shelf choose={choose} selected={visible} />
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
      )}
      {menu && !sub && (
        <Popup
          name={menu}
          choose={choose}
          key={menu}
          title={menu === "Draw map" ? "Map" : menu === "Place object" ? "Add an object" : menu}
        >
          {menu === "Draw map" ? (
            <Tiles choose={choose} />
          ) : menu === "Place object" ? (
            <Picker variant={variant} choose={choose} add={add} />
          ) : (
            <Options name={menu} choose={choose} shelf={false} />
          )}
        </Popup>
      )}
    </>
  );
}
