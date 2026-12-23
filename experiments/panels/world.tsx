import {
  Box,
  Boxes,
  ChevronDown,
  ChevronRight,
  Clipboard,
  Eraser,
  Gamepad2,
  Grid2X2,
  Hand,
  Images,
  Layers3,
  LibraryBig,
  MapPin,
  Minus,
  MousePointer2,
  Paintbrush,
  Plus,
  Scan,
  Settings2,
  Shapes,
} from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import { dimensions, paintItem, scenery, terrain, tileImage } from "../../src/editor/art";
import { Backdrops } from "../../src/editor/Backdrops";
import { bound, Canvas, coords } from "../../src/editor/Canvas";
import {
  builtinTile,
  copyName,
  type Game,
  type Level,
  type Tile,
  tileSettings,
  tiles,
} from "../../src/editor/model";
import { ProjectSettings } from "../../src/editor/ProjectSettings";
import { TileSettings } from "../../src/editor/Tiles";
import { Thumb } from "../../src/editor/ui";
import { MapBar } from "./flyouts";
import { panels, useLab } from "./model";
import { Icon, InstanceKey, Objects, TypeButton } from "./objects";

export function Scene({ game, level }: { game: Game; level: Level }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    scenery(ctx, level.theme, 0, level.backdrop, game.objects);
    terrain(ctx, game, level, 0, 0);
    for (const i of level.items) {
      const d = game.objects[i.object];
      if (d && i.x < 420 && i.y < 270) paintItem(ctx, i, d, 0);
    }
  }, [game, level]);
  return <canvas className="scene" ref={ref} width="384" height="216" />;
}
function LevelButton({ l, n, outline = false }: { l: Level; n: number; outline?: boolean }) {
  const c = useLab();
  return (
    <button
      type="button"
      className="levelKey"
      aria-label={`Level ${l.name}`}
      aria-pressed={c.level === l}
      onClick={() => c.go(l.id, outline)}
    >
      <Scene game={c.game} level={l} />
      <span>
        <b>
          {n + 1} · {l.name}
        </b>
        <small>
          {n === 0 ? "Starts here · " : ""}
          {l.items.length} instances
        </small>
      </span>
    </button>
  );
}
function Outline() {
  const c = useLab();
  return (
    <div className="indexPane">
      <h2>Project outline</h2>
      <button type="button" className="soft rootNode" onClick={() => c.section("Game")}>
        <Gamepad2 />
        {c.game.name}
        <ChevronRight />
      </button>
      {c.game.levels.map((l, n) => (
        <div className="tree" key={l.id}>
          <div className="lineRow">
            <LevelButton l={l} n={n} outline />
            <button
              type="button"
              className="plain"
              aria-label={`Show ${l.name}`}
              onClick={() => c.go(l.id, true)}
            >
              {l.id === c.level.id ? <ChevronDown /> : <ChevronRight />}
            </button>
          </div>
          {l === c.level && (
            <>
              <button type="button" className="soft wide" onClick={() => c.list(false)}>
                <Settings2 />
                Level settings
              </button>
              <div className="many">
                {l.items.map((i) => (
                  <InstanceKey key={i.id} l={l} i={i} />
                ))}
              </div>
            </>
          )}
        </div>
      ))}
      <button type="button" className="wide" onClick={c.newLevel}>
        <Plus />
        New level
      </button>
    </div>
  );
}
function Settings() {
  const c = useLab();
  const levels = c.panel === "Levels";
  const outline = c.collapsed && c.demo.id === "5B" && levels;
  if (outline && c.showList) return <Outline />;
  return (
    <div className="sectionPage">
      {levels && c.collapsed && (
        <div className="levelSwitch">
          {outline ? (
            <button type="button" className="soft" onClick={() => c.list(true)}>
              <Layers3 />
              Project outline
            </button>
          ) : (
            <button type="button" className="soft" onClick={() => c.open("levels")}>
              <Layers3 />
              {c.level.name}
              <ChevronDown />
            </button>
          )}
          <button type="button" className="plain" onClick={c.newLevel}>
            <Plus />
            New level
          </button>
        </div>
      )}
      <ProjectSettings
        key={c.owner.id}
        panel={levels ? "Levels" : "Game"}
        coding={c.mode === "Python"}
        game={c.game}
        level={c.level}
        change={c.change}
        go={(id) => c.go(id)}
        edit={c.edit}
        code={(n) => c.code(c.owner.id, n)}
      />
    </div>
  );
}
export function Levels() {
  const c = useLab();
  return (
    <div className="levelList">
      {c.game.levels.map((l, n) => (
        <LevelButton key={l.id} n={n} l={l} />
      ))}
      <button type="button" className="wide" onClick={c.newLevel}>
        <Plus />
        New level
      </button>
    </div>
  );
}
function Tiles() {
  const c = useLab();
  const custom = (Object.keys(c.game.tileTypes ?? {}) as Tile[]).filter((id) => !builtinTile(id));
  return (
    <div className="tileBar">
      {[...tiles, ...custom].map((t) => (
        <button
          type="button"
          className="plain"
          key={t}
          aria-pressed={c.tool === t}
          onClick={() => c.pickTile(t)}
        >
          <Thumb img={tileImage(c.game, t)} />
          {tileSettings(c.game, t).name}
        </button>
      ))}
      <button type="button" className="soft" onClick={() => c.drawTile()}>
        <Plus />
        New tile
      </button>
    </div>
  );
}
function MapTools() {
  const c = useLab();
  return (
    <div className="sectionPage mapPalette">
      <div className="lineRow">
        <h2>Draw the map</h2>
        <button
          type="button"
          className="plain"
          aria-pressed={c.tool === "Erase"}
          onClick={() => (c.tool === "Erase" ? c.pickTile(c.tile) : c.setTool("Erase"))}
        >
          <Eraser />
          Erase
        </button>
      </div>
      <div className="shapeTools">
        {(["Brush", "Block", "Outline"] as const).map((s) => (
          <button
            type="button"
            className="plain"
            key={s}
            aria-pressed={c.shape === s && c.tool !== "Hand" && c.tool !== "Select"}
            onClick={() => c.paintShape(s)}
          >
            {s}
          </button>
        ))}
      </div>
      <p>
        {c.shape === "Brush"
          ? "Tap or drag to paint one tile at a time."
          : `Tap opposite corners for a ${c.shape === "Block" ? "filled rectangle." : "hollow frame."}`}
      </p>
      {c.demo.id !== "4A" && <Tiles />}
      <TileSettings
        key={c.tile}
        id={c.tile}
        game={c.game}
        edit={c.edit}
        select={c.pickTile}
        draw={c.drawTile}
      />
    </div>
  );
}
const tabIcons = {
  Objects: Shapes,
  Map: Grid2X2,
  Backdrops: Images,
  Levels: Layers3,
  Game: Gamepad2,
};
export function RightPanel() {
  const c = useLab();
  return (
    <div className="propertiesPanel">
      {c.collapsed && (
        <div className="panelTabs">
          {panels.map((p) => {
            const Glyph = tabIcons[p];
            return (
              <button
                type="button"
                className="plain"
                key={p}
                aria-pressed={c.panel === p}
                onClick={() => c.section(p)}
              >
                <Glyph />
                {p}
              </button>
            );
          })}
        </div>
      )}
      <div className="detail" key={c.panel}>
        {c.panel === "Objects" ? (
          <Objects />
        ) : c.panel === "Map" ? (
          <MapTools />
        ) : c.panel === "Backdrops" ? (
          <div className="indexPane">
            <h2>Backdrops</h2>
            <Backdrops game={c.game} level={c.level} change={c.change} />
          </div>
        ) : (
          <Settings />
        )}
      </div>
    </div>
  );
}

function Tray() {
  const c = useLab();
  const d = c.def;
  if (c.demo.id === "5A" && c.batch !== "row")
    return (
      <div className="tray film">
        <Levels />
      </div>
    );
  if (c.panel === "Map" && c.demo.id === "4A")
    return (
      <div className="tray">
        <Tiles />
      </div>
    );
  if (c.panel !== "Objects") return null;
  if (d && c.batch === "row")
    return (
      <div className="tray rowBuilder">
        <Icon def={d} />
        <b>{d.name} row</b>
        <button
          className="soft"
          aria-label="Fewer instances"
          type="button"
          disabled={c.count <= 2}
          onClick={() => c.howMany(c.count - 1)}
        >
          <Minus />
        </button>
        <strong>{c.count}</strong>
        <button
          className="soft"
          type="button"
          aria-label="More instances"
          disabled={c.count >= 20}
          onClick={() => c.howMany(c.count + 1)}
        >
          <Plus />
        </button>
        <div className="sampleRow">
          {Array.from({ length: c.count }, (_, i) => (
            <Icon key={String(i + 1)} def={d} />
          ))}
        </div>
      </div>
    );
  // The B layouts keep the map clear and rely on the Add object flyout.
  if (c.demo.id.endsWith("B") && !c.collapsed) return null;
  if (c.demo.id === "1A" && d && !c.showList)
    return (
      <div className="tray">
        <button
          type="button"
          className="soft"
          onClick={() => {
            c.stop();
            c.list(true);
          }}
        >
          <Boxes />
          Types
        </button>
        <div className="trayScroll">
          {c.types.map((t) => (
            <TypeButton d={t} key={t.id} />
          ))}
        </div>
      </div>
    );
  const stamp = c.demo.id === "2A";
  return (
    <div className="tray">
      <button type="button" className="soft" onClick={() => c.open("library")}>
        <LibraryBig />
        Library
      </button>
      <div className="trayScroll">
        {c.types.map((t) => (
          <TypeButton d={t} key={t.id} stamp={stamp} />
        ))}
      </div>
    </div>
  );
}
function Tools() {
  const c = useLab();
  return (
    <div className="canvasTools">
      <button
        type="button"
        title="Select (V)"
        aria-label="Select"
        className="plain"
        aria-pressed={c.tool === "Select" && !c.batch}
        onClick={c.stop}
      >
        <MousePointer2 />
        <span>Select</span>
      </button>
      <button
        type="button"
        title="Pan (H)"
        aria-label="Pan"
        className="plain"
        aria-pressed={c.tool === "Hand"}
        onClick={() => c.setTool("Hand")}
      >
        <Hand />
        <span>Pan</span>
      </button>
      <button
        type="button"
        title="Snap to grid (G)"
        aria-label="Snap to grid"
        className="plain"
        aria-pressed={c.grid}
        onClick={() => c.snap(!c.grid)}
      >
        <Grid2X2 />
        <span>Snap</span>
      </button>
      {c.clipboard && (
        <button
          type="button"
          className="soft"
          aria-label="Paste"
          onClick={() => c.clipboard && c.paste(c.clipboard)}
        >
          <Clipboard />
          Paste
        </button>
      )}
      <Hint />
      <button
        type="button"
        className="plain"
        aria-label="Zoom out"
        disabled={c.zoom === 100}
        onClick={() => c.scale(Math.max(100, c.zoom - 25))}
      >
        <Minus />
      </button>
      <button
        type="button"
        title="Fit to screen"
        aria-label="Fit to screen"
        className="plain"
        onClick={() => c.scale(100)}
      >
        <Scan />
        {c.zoom}%
      </button>
      <button
        type="button"
        className="plain"
        aria-label="Zoom in"
        disabled={c.zoom === 400 || c.rectangle || c.batch === "row"}
        onClick={() => c.scale(Math.min(400, c.zoom + 25))}
      >
        <Plus />
      </button>
    </div>
  );
}
function Hint() {
  const c = useLab();
  const d = c.def;
  const text =
    c.batch === "move"
      ? "Tap a new position"
      : c.batch === "row"
        ? `${c.corner ? "Tap the end" : "Tap the start"} of the row`
        : c.batch === "repeat"
          ? `Tap to stamp ${d?.name}`
          : c.batch
            ? `Tap to place ${d?.name}`
            : c.rectangle
              ? c.corner
                ? "Tap the opposite corner"
                : "Tap the first corner"
              : c.tool === "Hand"
                ? "Drag to pan"
                : c.tool === "Erase"
                  ? "Erase tiles"
                  : c.tool !== "Select"
                    ? `Paint ${tileSettings(c.game, c.tile).name}`
                    : c.panel === "Objects" && d && !c.showList && c.demo.id === "1A"
                      ? c.item
                        ? `Only ${copyName(c.item, d)} will change`
                        : `Editing all ${c.total} instances of ${d.name}`
                      : c.panel === "Objects"
                        ? d && c.item
                          ? "Drag to move this instance"
                          : "Tap an instance to inspect it"
                        : c.level.name;
  const Glyph = c.batch ? MapPin : c.panel === "Map" ? Paintbrush : Box;
  return (
    <div className="canvasTip" data-active={!!c.brush || c.tool !== "Select"}>
      <Glyph />
      <span>{text}</span>
      {(c.batch || c.tool !== "Select") && (
        <button type="button" className="plain" onClick={c.stop}>
          {c.corner ? "Cancel" : "Done"}
        </button>
      )}
    </div>
  );
}
export function World() {
  const c = useLab();
  const { game, level, cam, top, zoom, corner } = c;
  const screen = c.def && ["Button", "Label"].includes(c.def.behavior);
  return (
    <div className="worldColumn">
      <MapBar />
      <div className="worldView">
        <fieldset
          className="board"
          aria-label="Map and objects"
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes("application/x-studio-object")) {
              e.preventDefault();
              e.dataTransfer.dropEffect = "copy";
            }
          }}
          onDrop={(e) => {
            const id = e.dataTransfer.getData("application/x-studio-object");
            const surface = e.currentTarget.querySelector<HTMLCanvasElement>("canvas[data-stage]");
            if (!id || !surface) return;
            e.preventDefault();
            const { x, y } = coords(surface, e.clientX, e.clientY);
            c.drop(id, x, y);
          }}
        >
          <Canvas
            key={level.id}
            game={game}
            level={level}
            tool={c.rectangle ? "Select" : c.tool}
            selected={c.item?.id ?? ""}
            brush={c.brush}
            grid={c.grid}
            zoom={zoom}
            cam={cam}
            top={top}
            setTop={(v) => c.raise(bound(v, level.height - 216))}
            setCam={(v) => c.pan(bound(v, level.width - 384))}
            setZoom={(v) => {
              if (!c.rectangle && c.batch !== "row") c.scale(Math.max(100, bound(v, 400)));
            }}
            select={c.pick}
            place={c.place}
            update={c.change}
            pickTile={c.panel === "Map" ? c.pickTile : undefined}
          />
          {c.demo.id === "1A" && c.def && !c.showList && !c.batch && !c.item && zoom === 100 && (
            <div className="startPoint highlights" aria-hidden="true">
              {c.instances
                .filter(
                  (i) =>
                    i.screen || (i.x >= cam && i.x < cam + 384 && i.y >= top && i.y <= top + 216),
                )
                .map((i) => {
                  const d = game.objects[i.object]!;
                  const { w, h } = dimensions(d, i);
                  return (
                    <span
                      key={i.id}
                      style={{
                        left: `${((i.x - (i.screen ? 0 : cam)) / 384) * 100}%`,
                        top: `${((i.y - (i.screen ? 0 : top) - h / 2) / 216) * 100}%`,
                        width: `${((w + 5) / 384) * 100}%`,
                        height: `${((h + 5) / 216) * 100}%`,
                      }}
                    >
                      <em>{copyName(i, d)}</em>
                    </span>
                  );
                })}
            </div>
          )}
          {corner && (
            <div className="startPoint">
              <b
                style={{
                  left: `${((corner.x - (screen ? 0 : cam) + (c.rectangle ? 8 : 0)) / 384) * 100}%`,
                  top: `${((corner.y - (screen ? 0 : top) + (c.rectangle ? 8 : 0)) / 216) * 100}%`,
                }}
              >
                1
              </b>
            </div>
          )}
        </fieldset>
        {level.height > 216 && (
          <div className="scrollY">
            <input
              aria-label="Scroll vertically"
              type="range"
              className="scrollLevel"
              value={top}
              min="0"
              max={level.height - 216}
              onChange={(e) => c.raise(Number(e.target.value))}
            />
          </div>
        )}
      </div>
      {level.width > 384 && (
        <input
          aria-label="Scroll horizontally"
          type="range"
          className="scrollLevel"
          min="0"
          max={level.width - 384}
          value={cam}
          onChange={(e) => c.pan(Number(e.target.value))}
        />
      )}
      <div className="toolLine">
        <Tools />
      </div>
      <Tray />
    </div>
  );
}
