import {
  ArrowLeft,
  Box,
  Braces,
  Check,
  ChevronDown,
  Clapperboard,
  Clipboard,
  CodeXml,
  Copy,
  CopyPlus,
  Eraser,
  FilePlus2,
  FolderOpen,
  Gamepad2,
  Grid2X2,
  Hand,
  Images,
  Layers3,
  LibraryBig,
  Minus,
  MousePointer2,
  Move,
  Palette,
  PanelsTopLeft,
  Pencil,
  Play,
  Plus,
  Redo2,
  Scan,
  ScrollText,
  Settings2,
  Shapes,
  Trash2,
  Undo2,
} from "lucide-react";
import { Fragment, lazy, type PointerEvent, Suspense, useEffect, useRef, useState } from "react";
import { Player, type Report } from "../runtime/Player";
import { image } from "./art";
import { Backdrops } from "./Backdrops";
import { Behaviors } from "./Behaviors";
import {
  behaviorKeys,
  choosePlayer,
  driftLabels,
  levelPlayer,
  partsOf,
  settingsOf,
  updateDefinition,
} from "./behaviors";
import { bound, Canvas, coords, type Tool } from "./Canvas";
import { Files } from "./Files";
import { Inspector, PythonButton, Section, TypeSummary } from "./Inspector";
import {
  type Art,
  artNames,
  builtinTile,
  cell,
  copyName,
  createItem,
  type Definition,
  emptyLevel,
  type Game,
  type Item,
  type Level,
  nextNumber,
  type Tile,
  tileSettings,
  uid,
} from "./model";
import { ObjectLibrary } from "./ObjectLibrary";
import { OrientationTools } from "./Orientation";
import { type Drawing, Pixel, useFrameClipboard } from "./Pixel";
import { ProjectSettings } from "./ProjectSettings";
import { RunLog } from "./RunLog";
import { TilePalette, TileSettings, tileDrawing } from "./Tiles";
import { Field, Properties, Thumb } from "./ui";
import { useProject } from "./useProject";
import "./editor.css";
import "./views.css";
import "./inspector.css";

const Code = lazy(() => import("../python/Code").then((m) => ({ default: m.Code })));
const isPlayer = (def: Definition) => def.behavior === "Player" || def.behavior === "Explorer";
const panels = {
  Objects: Shapes,
  Map: Grid2X2,
  Backdrops: Images,

  Levels: Layers3,
  Game: Settings2,
};
const views = { Canvas: PanelsTopLeft, Python: CodeXml, Pixels: Pencil, Log: ScrollText };
type View = keyof typeof views;
function blankArt(): Definition {
  return {
    id: uid(),
    name: "My object",
    art: "Box",
    behavior: "Still",
    props: {},
    pixels: Array(576).fill(""),
    code: "",
  };
}
type Panel = keyof typeof panels;
export function Editor() {
  const { history, open, edit, status, undo, redo, failure, clearSyncWarning } = useProject();
  const [panel, setPanel] = useState<Panel>("Objects");
  const [levelId, choose] = useState("");
  const [selection, select] = useState("");
  const [tool, setTool] = useState<Tool>("Select");
  const [brush, setBrush] = useState("");
  const [editingType, editType] = useState(false);
  const [grid, setGrid] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [vertical, raise] = useState(0);
  const [cam, pan] = useState(0);
  const [view, switchTo] = useState<View>("Canvas");
  const [lastRun, report] = useState<Report>();
  const [dirty, mark] = useState(false);
  const [art, setArt] = useState<Drawing>();
  const frameClipboard = useFrameClipboard();
  const [hasOpenedCode, showCode] = useState(false);
  const [line, jumpTo] = useState(0);
  const [playing, play] = useState("");
  const [files, showFiles] = useState(false);
  const [clipboard, copy] = useState<Item>();
  const [browse, browseAll] = useState(false);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const board = useRef<HTMLDivElement>(null);
  // On iPad the keyboard shrinks the visual viewport but not the layout viewport.
  const editor = useRef<HTMLDivElement>(null);
  const shortcut = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    const press = (event: KeyboardEvent) => shortcut.current(event);
    window.addEventListener("keydown", press, true);
    return () => window.removeEventListener("keydown", press, true);
  }, []);
  useEffect(() => {
    const surface = editor.current,
      viewport = window.visualViewport;
    if (view !== "Python" || !surface || !viewport) return;
    function resize() {
      if (!surface || !viewport) return;
      surface.style.height = viewport.scale === 1 ? viewport.height + "px" : "";
    }
    resize();
    viewport.addEventListener("resize", resize);
    return () => {
      surface.style.height = "";
      viewport.removeEventListener("resize", resize);
    };
  }, [view]);
  // Open the first playable scene for editing when a game starts with a menu.
  // Remember its ID so moving or undoing a level never changes the selection.
  useEffect(() => {
    const game = history?.game;
    if (!game || game.levels.some((l) => l.id === levelId)) return;
    const first = game.levels[0];
    const menu = first?.items.some((i) => game.objects[i.object]?.behavior === "Button");
    const playable =
      menu &&
      game.levels.find((l) =>
        l.items.some((i) => {
          const d = game.objects[i.object];
          return d && !i.screen && isPlayer(d);
        }),
      );
    if (first) choose(playable ? playable.id : first.id);
  }, [history?.game, levelId]);
  if (!history) return <div className="loading">Opening Game Studio…</div>;
  const { game } = history;
  // Undoing tile creation must never leave a brush pointing at a missing tile.
  const activeTool =
    tool !== "Select" &&
    tool !== "Erase" &&
    tool !== "Hand" &&
    !builtinTile(tool) &&
    !game.tileTypes?.[tool]
      ? "Select"
      : tool;
  const tile =
    activeTool === "Select" || activeTool === "Hand" || activeTool === "Erase"
      ? undefined
      : activeTool;
  const currentLevel = game.levels.find((l) => l.id === levelId) ?? game.levels[0];
  if (!currentLevel) return null;
  const level = currentLevel;
  const lid = level.id;
  const { width: worldWidth, height: worldHeight } = level;
  const selected = level.items.find((i) => i.id === selection);
  const item = editingType ? undefined : selected;
  const def = game.objects[selected?.object ?? (panel === "Objects" ? brush : "")];
  const drivers = level.items.filter((i) => {
    const o = game.objects[i.object];
    return !i.screen && o && isPlayer(o);
  });
  const driving = levelPlayer(game, level);
  const top = bound(vertical, level.height - 216);
  const camera = bound(cam, level.width - 384);
  const uses = def
    ? game.levels.reduce((n, l) => n + l.items.filter((i) => i.object === def.id).length, 0)
    : 0;
  const owner = def ?? (panel === "Levels" ? level : game);
  function code(id: string, n = 0) {
    if (id !== owner.id || (!def && id === game.id && panel !== "Game")) {
      const obj = game.objects[id];
      if (obj) {
        section("Objects");
        setBrush(id);
        browseAll(false);
      } else if (id === game.id) section("Game");
      else {
        section("Levels");
        go(id);
      }
    }
    showCode(true);
    jumpTo(n);
    switchTo("Python");
  }
  function draw(next: Drawing) {
    if (art?.id !== next.id || (!dirty && view !== "Pixels")) {
      if (dirty && !confirm("Replace your unfinished drawing? Cancel to keep editing it."))
        return false;
      mark(false);
      setArt(next);
    }
    switchTo("Pixels");
    return true;
  }
  function drawTile(source?: Tile, copy = false) {
    draw(tileDrawing(game, source, copy));
  }
  function pickTile(id: Tile) {
    activate(id);
    switchTo("Canvas");
  }
  function unavailable(next: View) {
    if (next === "Canvas" || next === view) return;
    if (panel === "Backdrops") return "Choose an object, a level or Game first.";
    if (next === "Log") {
      if (panel === "Map") return "Open Objects, Levels or Game to see the log.";
      if (!lastRun) return "Play your game and stop to see the log.";
    }
    if (
      next === "Python" &&
      panel !== "Levels" &&
      panel !== "Game" &&
      !(panel === "Objects" && def)
    )
      return "Select an object, a level or Game to edit its code.";
    if (
      next === "Pixels" &&
      panel !== "Map" &&
      !(
        panel === "Objects" &&
        ((def && !["Label", "Button"].includes(def.behavior)) || (dirty && art && !("tile" in art)))
      )
    )
      return "Select a picture or a map tile to draw.";
  }
  const switchView = (next: View) => {
    if (view === next || unavailable(next)) return;
    if (next === "Python") code(owner.id);
    else if (next === "Pixels") {
      if (dirty && art) draw(art);
      else if (panel === "Map") drawTile(tile);
      else draw(def && !["Label", "Button"].includes(def.behavior) ? def : blankArt());
    } else switchTo(next);
  };
  function filesMenu() {
    if (
      dirty &&
      !confirm(
        "Your drawing won’t be in the download yet. Choose Cancel to save it in Pixels first. Open Files anyway?",
      )
    )
      return;
    showFiles(true);
  }
  function change(fn: (l: Level, draft: Game) => void) {
    edit((g) => {
      const l = g.levels.find((l) => l.id === lid);
      if (l) fn(l, g);
    });
  }
  function patch(props: Partial<Item>) {
    change((l) => {
      const found = l.items.find((i) => i.id === selection);
      if (found) Object.assign(found, props);
    });
  }
  function redefine(props: Partial<Definition>) {
    if (def)
      edit((g) => {
        updateDefinition(g, def.id, props);
      });
  }
  function reset() {
    setZoom(100);
    pan(0);
    raise(0);
  }
  function activate(t: Tool) {
    setTool(t);
    setBrush("");
    select("");
    editType(false);
  }
  function go(id: string) {
    choose(id);
    reset();
    const next = game.levels.find((l) => l.id === id);
    const hero = next?.items.find((i) =>
      ["Player", "Explorer"].includes(game.objects[i.object]?.behavior ?? ""),
    );
    jumpTo(0);
    if (next && hero) {
      pan(bound(hero.x - 144, next.width - 384));
      raise(bound(hero.y - 132, next.height - 216));
    }
    activate("Select");
  }
  function section(p: Panel) {
    setPanel(p);
    jumpTo(0);
    if (view !== "Python" || p === "Map" || p === "Backdrops" || p === "Objects")
      switchTo("Canvas");

    activate(p === "Map" ? "Grass" : "Select");
  }
  function addLevel() {
    const next = emptyLevel("Level " + (game.levels.length + 1));
    edit((g) => {
      g.levels.push(next);
    });
    go(next.id);
    section("Levels");
  }
  function place(id: string, x: number, y: number) {
    const object = game.objects[id];
    if (!object) return;
    const screen = ["Button", "Label"].includes(object.behavior);
    const snap = (v: number) => (grid ? Math.round(v / 16) * 16 : v);
    const next = createItem(
      id,
      bound(snap(x + (screen ? 0 : camera)), screen ? 384 : worldWidth),
      bound(snap(y + (screen ? 0 : top)), screen ? 216 : worldHeight),
      screen,
    );
    next.number = nextNumber(level, id);
    edit((g) => {
      const type = g.objects[id];
      if (type) type.inGame = true;
      g.levels.find((l) => l.id === lid)?.items.push(next);
    });
    activate("Select");
    select(next.id);
    browseAll(false);
  }
  function paste(obj: Item, duplicate = false) {
    const next = {
      ...obj,
      id: uid(),
      number: nextNumber(level, obj.object),
      y: obj.screen ? obj.y : bound(duplicate ? obj.y : top + (obj.y % 216), worldHeight),
      x: bound(
        duplicate ? obj.x + 24 : (obj.screen ? 0 : camera) + 192,
        obj.screen ? 384 : camera + 384,
      ),
    };
    change((l) => {
      l.items.push(next);
    });
    if (panel !== "Objects") section("Objects");
    select(next.id);
    setBrush("");
    editType(false);
  }
  function unique() {
    if (!def) return;
    const id = uid();
    edit((g) => {
      const placed = g.levels.find((l) => l.id === lid)?.items.find((i) => i.id === selection);
      if (placed) {
        placed.object = id;
        placed.number = 1;
        g.objects[id] = {
          ...def,
          orientation: placed.orientation ?? def.orientation,
          id,
          name: (def.name + " copy").slice(0, 80),
        };
        delete placed.orientation;
      }
    });
    editType(true);
  }
  function pick(id: string) {
    const target = game.objects[id];
    if (
      view === "Pixels" &&
      target &&
      !["Label", "Button"].includes(target.behavior) &&
      !draw(target)
    )
      return;
    activate("Select");
    setBrush(id);
    jumpTo(0);
    if (
      view === "Log" ||
      (view === "Pixels" && target && ["Label", "Button"].includes(target.behavior))
    )
      switchTo("Canvas");
  }
  function drop(e: PointerEvent, id: string) {
    const start = drag.current;
    drag.current = null;
    if (view !== "Canvas") return;
    const surface = board.current?.querySelector<HTMLCanvasElement>("canvas[data-stage]");
    if (!start || !surface || Math.hypot(start.x - e.clientX, start.y - e.clientY) < 8) return;
    const { x, y } = coords(surface, e.clientX, e.clientY);
    if (x >= 0 && x < 384 && y >= 0 && y < 216) place(id, x, y);
  }
  const showObjects = panel === "Objects";
  const present = new Set(level.items.map((i) => i.object));
  const inUse = new Set(game.levels.flatMap((l) => l.items.map((i) => i.object)));
  const inGame = (o: Definition) => inUse.has(o.id) || !!o.code.trim() || !!o.pixels || !!o.inGame;
  const catalog = Object.values(game.objects);
  const mine = catalog
    .filter(inGame)
    .sort((a, b) => Number(present.has(b.id)) - Number(present.has(a.id)));
  function addFromLibrary(o: Definition) {
    browseAll(false);
    if (!inGame(o))
      edit((g) => {
        const d = g.objects[o.id];
        if (d) d.inGame = true;
      });
    pick(o.id);
  }
  function focusCopy(i: Item) {
    activate("Select");
    select(i.id);
    jumpTo(0);
    if (!i.screen) {
      pan(bound(i.x - 192, worldWidth - 384));
      raise(bound(i.y - 122, worldHeight - 216));
    }
    if (view === "Log") switchTo("Canvas");
  }
  function remove(i: Item) {
    change((l) => {
      l.items = l.items.filter((other) => other.id !== i.id);
      if (l.controller === i.id) delete l.controller;
    });
    activate("Select");
  }
  shortcut.current = (event) => {
    if (
      playing ||
      files ||
      document.querySelector("dialog[open]") ||
      event.isComposing ||
      event.defaultPrevented ||
      event.altKey
    )
      return;
    if (event.key === "Escape" && editor.current?.querySelector(".reference")) return;
    const key = event.key.toLowerCase();
    const mod = event.metaKey || event.ctrlKey;
    const target = event.target instanceof HTMLElement ? event.target : null;
    if (mod && event.shiftKey && key === "f" && view === "Python") {
      event.preventDefault();
      const field = editor.current?.querySelector<HTMLInputElement>(".methodSearch");
      field?.focus();
      field?.select();
      return;
    }
    if (key === "f5" || (mod && key === "enter")) {
      event.preventDefault();
      if (!event.repeat) play(event.shiftKey ? game.entry : lid);
      return;
    }
    if (mod && key === "s") {
      event.preventDefault();
      if (target?.matches("input,textarea")) target.blur();
      if (view === "Pixels")
        editor.current?.querySelector<HTMLButtonElement>("[data-save-art]")?.click();
      return;
    }
    if (target?.isContentEditable || target?.closest("input,select,textarea,dialog,.cm-editor"))
      return;
    const handle = (fn: () => void, repeat = false) => {
      event.preventDefault();
      if (repeat || !event.repeat) fn();
    };
    if (mod && (key === "z" || key === "y")) {
      const forward = key === "y" || event.shiftKey;
      handle(() => {
        if (view === "Pixels") {
          editor.current
            ?.querySelector<HTMLButtonElement>(forward ? "[data-redo-art]" : "[data-undo-art]")
            ?.click();
        } else if (forward) redo();
        else undo();
      }, true);
      return;
    }
    if (!mod) {
      const next = (Object.keys(views) as View[])[Number(key) - 1];
      if (next) {
        handle(() => switchView(next));
        return;
      }
      if (key === "escape") {
        handle(() => {
          if (view !== "Canvas") switchView("Canvas");
          else if (editingType) editType(false);
          else activate("Select");
        });
        return;
      }
    }
    if (view !== "Canvas") return;
    if (mod) {
      if (key === "v" && clipboard) handle(() => paste(clipboard));
      else if (item && key === "d") handle(() => paste(item, true));
      else if (item && (key === "x" || key === "c") && !window.getSelection()?.toString())
        handle(() => {
          copy(item);
          if (key === "x") remove(item);
        });
      return;
    }
    if (key === "v") handle(() => activate("Select"));
    if (key === "h") handle(() => activate("Hand"));
    if (key === "e") handle(() => activate("Erase"));
    if (key === "g") handle(() => setGrid(!grid));
    if (!item) return;
    if (key === "delete" || key === "backspace") handle(() => remove(item));
    const step = event.shiftKey ? 10 : grid ? 16 : 1;
    const dx = key === "arrowleft" ? -step : key === "arrowright" ? step : 0;
    const dy = key === "arrowup" ? -step : key === "arrowdown" ? step : 0;
    if (dx || dy)
      handle(
        () =>
          patch({
            x: bound(item.x + dx, item.screen ? 384 : worldWidth),
            y: bound(item.y + dy, item.screen ? 216 : worldHeight),
          }),
        true,
      );
  };
  return (
    <div ref={editor} className="editor">
      <div className="top">
        <div className="brand">
          <span>
            <Gamepad2 size={28} />
          </span>
          <b>Game Studio</b>
        </div>
        <button type="button" className="projectName" onClick={filesMenu}>
          <FolderOpen size={18} />
          <b>{game.name}</b>
          <ChevronDown size={16} />
        </button>
        <span className="saved">
          {status === "Saved" && !dirty && <Check size={15} />}
          {dirty && status === "Saved" ? "Art draft" : status}
        </span>
        <div className="grow" />
        <div
          className="revisionButtons"
          style={{ visibility: view === "Pixels" ? "hidden" : "visible" }}
        >
          <button
            type="button"
            className="plain square"
            title="Undo (Ctrl/⌘ Z)"
            aria-label="Undo"
            disabled={!history.past.length}
            onClick={undo}
          >
            <Undo2 />
          </button>
          <button
            type="button"
            className="plain square"
            title="Redo (Ctrl/⌘ Shift Z)"
            aria-label="Redo"
            disabled={!history.future.length}
            onClick={redo}
          >
            <Redo2 />
          </button>
        </div>
        <button type="button" className="soft" onClick={filesMenu}>
          <FolderOpen size={18} />
          Files
        </button>
        {game.levels.length > 1 && (
          <button
            className="soft playStart"
            type="button"
            title="Play from start (Ctrl/⌘ Shift Enter)"
            aria-label="Play from start"
            onClick={() => play(game.entry)}
          >
            <Clapperboard size={19} /> <span>Play from start</span>
          </button>
        )}
        <button
          className="playNow"
          aria-label={view === "Python" ? "Run" : "Play"}
          aria-description={"Test the current level, " + level.name}
          title="Play level (Ctrl/⌘ Enter)"
          type="button"
          onClick={() => play(lid)}
        >
          <Play size={17} fill="currentColor" />
          {view === "Python" ? "Run" : "Play"}
          {game.levels.length > 1 && <span>level</span>}
        </button>
      </div>
      {playing && (
        <Player
          start={playing}
          game={game}
          close={(result, showLog) => {
            report(result);
            play("");
            if (showLog) {
              if (panel === "Map" || panel === "Backdrops") section("Levels");
              switchTo("Log");
            }
          }}
          fix={code}
        />
      )}
      {failure && (
        <div className="error" role="alert">
          {failure}
        </div>
      )}
      <div className="layout" data-view={view}>
        <nav className="classicNav">
          {(Object.keys(panels) as Panel[]).map((name) => {
            const Icon = panels[name];
            return (
              <button
                type="button"
                key={name}
                aria-pressed={panel === name}
                onClick={() => section(name)}
              >
                <Icon />
                {name}
              </button>
            );
          })}
        </nav>
        {panel !== "Game" && !(view === "Log" && lastRun) && (
          <aside className="library" key={panel}>
            <h2>{panel}</h2>
            {showObjects && (
              <>
                <div className="objectActions">
                  <button type="button" onClick={() => draw(blankArt())}>
                    <Plus size={18} />
                    Create new
                  </button>
                  <button type="button" className="soft" onClick={() => browseAll(true)}>
                    <LibraryBig size={18} />
                    Add from library
                  </button>
                </div>
                <div className="catalog typeList">
                  {mine.map((o) => (
                    <Fragment key={o.id}>
                      <button
                        type="button"
                        aria-label={o.name}
                        aria-pressed={def?.id === o.id}
                        onPointerDown={(e) => {
                          drag.current = { x: e.clientX, y: e.clientY };
                          e.currentTarget.setPointerCapture(e.pointerId);
                        }}
                        onPointerUp={(e) => drop(e, o.id)}
                        onClick={(e) => {
                          const r = e.currentTarget.getBoundingClientRect();
                          if (
                            !e.detail ||
                            (e.clientX >= r.left &&
                              e.clientX <= r.right &&
                              e.clientY >= r.top &&
                              e.clientY <= r.bottom)
                          )
                            pick(o.id);
                        }}
                      >
                        <span>
                          <Thumb img={image(o)} />
                        </span>
                        <b>{o.name}</b>
                        <small>
                          {[...partsOf(o), o.code.trim() && "Python"].filter(Boolean).join(" · ")}
                        </small>
                      </button>
                      {view !== "Pixels" && def?.id === o.id && present.has(def.id) && (
                        <CopyList
                          level={level}
                          key={def.id + lid}
                          def={def}
                          select={focusCopy}
                          selected={selection}
                        />
                      )}
                    </Fragment>
                  ))}
                </div>
                {!mine.length && <p>Draw your first object or pick one from the library.</p>}
              </>
            )}
            {panel === "Map" && (
              <TilePalette
                game={game}
                selected={view === "Pixels" && art && "tile" in art ? art.id : tile}
                draw={drawTile}
                select={pickTile}
              />
            )}
            {panel === "Backdrops" && (
              <Backdrops key={lid} game={game} level={level} change={change} />
            )}
            {panel === "Levels" && (
              <>
                <button type="button" className="wide soft" onClick={addLevel}>
                  <FilePlus2 size={18} />
                  New level
                </button>
                <p>Play from start opens level 1. Move levels up or down to change the order.</p>
                {game.levels.map((l, index) => (
                  <button
                    type="button"
                    key={l.id}
                    className="levelTab"
                    aria-pressed={panel === "Levels" && l.id === lid}
                    onClick={() => {
                      go(l.id);
                    }}
                  >
                    {index + 1}. {l.name}
                  </button>
                ))}
              </>
            )}
          </aside>
        )}
        {browse && (
          <ObjectLibrary
            objects={catalog}
            inGame={inGame}
            close={() => browseAll(false)}
            choose={addFromLibrary}
          />
        )}
        <div className="viewArea">
          <div className="viewBar">
            <fieldset className="viewTabs" aria-label="Workspace">
              {(Object.keys(views) as View[]).map((name) => {
                const Icon = views[name];
                return (
                  <button
                    type="button"
                    key={name}
                    aria-pressed={view === name}
                    disabled={!!unavailable(name)}
                    title={unavailable(name)}
                    onClick={() => switchView(name)}
                  >
                    <Icon size={18} />
                    {name}
                    {((name === "Pixels" && dirty) || (name === "Log" && lastRun?.error)) && (
                      <i aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </fieldset>
            {view === "Canvas" && (
              <div className="tools">
                {(
                  [
                    ["Select", MousePointer2],
                    ["Hand", Hand],
                    ["Erase", Eraser],
                  ] as const
                ).map(([name, Icon]) => (
                  <button
                    key={name}
                    type="button"
                    title={
                      name + " (" + (name === "Select" ? "V" : name === "Hand" ? "H" : "E") + ")"
                    }
                    aria-label={name}
                    aria-pressed={!brush && activeTool === name}
                    className="plain square"
                    onClick={() => activate(name)}
                  >
                    <Icon size={20} />
                  </button>
                ))}
                <button
                  type="button"
                  className="plain square"
                  aria-label="Snap to grid"
                  title="Snap to grid (G)"
                  aria-pressed={grid}
                  onClick={() => setGrid(!grid)}
                >
                  <Grid2X2 size={18} />
                </button>
                {clipboard && (
                  <button
                    type="button"
                    className="plain square"
                    aria-label="Paste"
                    onClick={() => paste(clipboard)}
                  >
                    <Clipboard size={19} />
                  </button>
                )}
              </div>
            )}
          </div>
          {hasOpenedCode && (
            <div className="mode" hidden={view !== "Python"}>
              <Suspense fallback="Opening Python…">
                <Code
                  target={owner.id}
                  active={view === "Python" && !playing}
                  navigate={({ id, copy, level: levelKey, line }) => {
                    const target = game.objects[id];
                    if (target) {
                      section("Objects");
                      switchTo("Python");
                      browseAll(false);
                      const scene = game.levels.find((l) => l.id === levelKey);
                      if (copy && scene) {
                        choose(scene.id);
                        select(copy.id);
                        pan(copy.screen ? 0 : bound(copy.x - 192, scene.width - 384));
                        raise(copy.screen ? 0 : bound(copy.y - 122, scene.height - 216));
                      } else setBrush(id);
                    } else if (id === game.id) section("Game");
                    else {
                      section("Levels");
                      go(id);
                    }
                    jumpTo(line ?? 0);
                  }}
                  instance={def && item ? copyName(item, def) : undefined}
                  game={game}
                  level={level}
                  edit={edit}
                  line={view === "Python" ? line : 0}
                />
              </Suspense>
            </div>
          )}
          {art && (
            <div className="mode pixelMode" hidden={view !== "Pixels"}>
              <div className="artHeader">
                <strong>
                  {"tile" in art ? "Tile · " : ""}
                  {art.name}
                </strong>
                <button
                  type="button"
                  className="soft"
                  onClick={() => ("tile" in art ? drawTile() : draw(blankArt()))}
                >
                  <Plus size={17} />
                  New
                </button>
                <span>
                  {dirty
                    ? "Save your drawing to use it in the game."
                    : "Pick a colour, then tap or drag to draw."}
                </span>
                <button
                  type="button"
                  className="plain"
                  onClick={() => {
                    if (dirty && !confirm("Discard your unfinished drawing?")) return;
                    setArt(undefined);
                    mark(false);
                    switchTo("Canvas");
                  }}
                >
                  Cancel
                </button>
              </div>
              <Pixel
                clipboard={frameClipboard}
                key={art.id}
                object={art}
                active={view === "Pixels"}
                mark={mark}
                save={(data) => {
                  if ("tile" in art) {
                    edit((g) => {
                      g.tileTypes ??= {};
                      const current = g.tileTypes[art.id];
                      g.tileTypes[art.id] = {
                        collision: current?.collision ?? art.collision,
                        name: data.name === art.name && current ? current.name : data.name,
                        pixels: data.pixels,
                      };
                    });
                    mark(false);
                    setArt(undefined);
                    setPanel("Map");
                    pickTile(art.id);
                    return;
                  }
                  const next = { ...art, ...data };
                  const isNew = !game.objects[next.id];
                  edit((g) => {
                    const current = g.objects[next.id];
                    if (!current) g.objects[next.id] = next;
                    else {
                      const { pixels, frames, pixelWidth, pixelHeight, hitbox, mask } = next;
                      Object.assign(current, {
                        pixels,
                        frames,
                        pixelWidth,
                        pixelHeight,
                        hitbox,
                        mask,
                      });
                      if (next.name !== art.name) current.name = next.name;
                    }
                  });
                  mark(false);
                  setArt(undefined);
                  switchTo("Canvas");
                  if (isNew || def?.id !== next.id) {
                    section("Objects");
                    browseAll(false);
                    setBrush(next.id);
                  }
                }}
              />
            </div>
          )}
          {view === "Log" && <RunLog run={lastRun} game={game} code={code} />}
          <main className="workspace" hidden={view !== "Canvas"} ref={board}>
            <div className="worldView">
              <div className="board">
                {view === "Canvas" && (
                  <Canvas
                    key={lid}
                    game={game}
                    level={level}
                    tool={activeTool}
                    pickTile={panel === "Map" ? pickTile : undefined}
                    brush={brush}
                    selected={selection}
                    grid={grid}
                    zoom={zoom}
                    cam={camera}
                    top={top}
                    setTop={(y) => raise(bound(y, level.height - 216))}
                    setCam={(x) => pan(bound(x, level.width - 384))}
                    setZoom={(z) => setZoom(Math.max(100, bound(z, 400)))}
                    select={(v) => {
                      if (v && panel !== "Objects") section("Objects");
                      if (v) {
                        browseAll(false);

                        setBrush("");
                      }
                      select(v);
                      editType(false);
                    }}
                    place={place}
                    update={change}
                  />
                )}
              </div>
              {level.height > 216 && (
                <label className="scrollY">
                  Up
                  <input
                    className="scrollLevel"
                    type="range"
                    min={0}
                    max={level.height - 216}
                    value={top}
                    aria-label="Scroll vertically"
                    onKeyDown={(e) => {
                      // WebKit reverses range End/Home with vertical writing mode.
                      if (!["Home", "End", "ArrowUp", "ArrowDown"].includes(e.key)) return;
                      e.preventDefault();
                      const bottom = level.height - 216;
                      raise(
                        e.key === "Home"
                          ? 0
                          : e.key === "End"
                            ? bottom
                            : bound(top + (e.key === "ArrowUp" ? -16 : 16), bottom),
                      );
                    }}
                    onChange={(e) => raise(Number(e.target.value))}
                  />
                  Down
                </label>
              )}
            </div>
            {level.width > 384 && (
              <input
                type="range"
                aria-label="Scroll level"
                className="scrollLevel"
                min={0}
                max={level.width - 384}
                value={camera}
                onChange={(e) => pan(Number(e.target.value))}
              />
            )}
            <div className="foot">
              <span>
                {brush
                  ? "Tap to place " + game.objects[brush]?.name
                  : activeTool === "Select"
                    ? item
                      ? "Drag to move or set X and Y"
                      : selected && editingType && def
                        ? "Editing the " + def.name + " type"
                        : panel === "Levels"
                          ? level.width + " × " + level.height + " pixels · 16 × 16 grid"
                          : panel === "Game"
                            ? game.levels.length + (game.levels.length === 1 ? " level" : " levels")
                            : panel === "Map"
                              ? "Tap a tile to select it"
                              : "Choose an object, then tap the map"
                    : tool === "Hand"
                      ? level.width > 384 || level.height > 216 || zoom > 100
                        ? "Drag or tap the mini-map"
                        : "Drag to pan"
                      : tool === "Erase"
                        ? "Tap to remove"
                        : "Tap or drag to paint " + (tile && tileSettings(game, tile).name)}
              </span>
              <div className="zoom">
                <button
                  type="button"
                  className="plain square"
                  aria-label="Zoom out"
                  onClick={() => setZoom(Math.max(100, zoom - 25))}
                >
                  <Minus size={18} />
                </button>
                {zoom}%
                <button
                  type="button"
                  className="plain square"
                  aria-label="Zoom in"
                  onClick={() => setZoom(Math.min(400, zoom + 25))}
                >
                  <Plus size={18} />
                </button>
                <button
                  type="button"
                  className="plain square"
                  aria-label="Reset view"
                  onClick={reset}
                >
                  <Scan size={18} />
                </button>
              </div>
            </div>
          </main>
        </div>
        {view === "Canvas" && panel === "Map" && tile && (
          <TileSettings
            key={tile}
            id={tile}
            edit={edit}
            game={game}
            select={pickTile}
            draw={drawTile}
          />
        )}
        {(view === "Python" || (view === "Canvas" && (panel === "Levels" || panel === "Game"))) &&
          !def && (
            <ProjectSettings
              key={owner.id}
              panel={panel === "Levels" ? "Levels" : "Game"}
              coding={view === "Python"}
              game={game}
              level={level}
              go={go}
              change={change}
              edit={edit}
              code={(line) => code(owner.id, line)}
            />
          )}
        {(view === "Canvas" || view === "Python") && def && (
          <Inspector
            key={item?.id ?? def.id}
            title={item ? copyName(item, def) : def.name}
            kind={item ? "Placed object" : "Object Type"}
            picture={<Thumb img={image(def, 0, item)} />}
            actions={
              <>
                {item ? (
                  <>
                    <button type="button" className="editType" onClick={() => editType(true)}>
                      <Pencil size={16} />
                      Edit Type
                    </button>
                    <button
                      type="button"
                      className="soft"
                      title="Duplicate (Ctrl/⌘ D)"
                      onClick={() => paste(item, true)}
                    >
                      <CopyPlus size={17} />
                      Duplicate
                    </button>
                    <button
                      type="button"
                      className="soft"
                      title="Copy (Ctrl/⌘ C)"
                      onClick={() => copy(item)}
                    >
                      <Copy size={17} />
                      Copy
                    </button>
                    <button
                      type="button"
                      className={"soft danger" + (view === "Python" ? " fullWidth" : "")}
                      title="Delete (Delete)"
                      onClick={() => remove(item)}
                    >
                      <Trash2 size={17} />
                      Delete
                    </button>
                    <button type="button" className="soft" onClick={unique}>
                      <Box size={16} />
                      Make unique
                    </button>
                  </>
                ) : (
                  <>
                    {view === "Canvas" && <PythonButton open={() => code(def.id)} />}

                    {selected && (
                      <button type="button" className="soft full" onClick={() => editType(false)}>
                        <ArrowLeft size={17} />
                        Back to {copyName(selected, def)}
                      </button>
                    )}
                    {!inGame(def) && (
                      <button
                        type="button"
                        className="soft full"
                        onClick={() => {
                          redefine({ inGame: true });
                          browseAll(false);
                        }}
                      >
                        <Plus size={16} /> Add to game
                      </button>
                    )}
                    {!["Button", "Label"].includes(def.behavior) && (
                      <button type="button" className="soft" onClick={() => draw(def)}>
                        <Pencil size={16} />
                        Edit artwork
                      </button>
                    )}
                  </>
                )}
                {view === "Canvas" && (
                  <button type="button" className="soft" onClick={() => activate("Select")}>
                    Done
                  </button>
                )}
              </>
            }
          >
            {item ? (
              <>
                <Section title="Object Type" icon={Shapes}>
                  <div className="typeLink">
                    <strong>{def.name}</strong>
                    <TypeSummary uses={uses} />
                    <p>
                      {[...partsOf(def), def.code.trim() && "Python"].filter(Boolean).join(" · ") ||
                        "Still"}
                    </p>
                    <p>
                      <b>Edit Type</b> changes all copies. <b>Make unique</b> lets{" "}
                      {copyName(item, def)} have its own code and behaviours.
                    </p>
                  </div>
                </Section>
                <div className="settingGroup">
                  <OrientationTools
                    def={def}
                    item={item}
                    change={(orientation) => patch({ orientation })}
                  />
                </div>
                <Section title="Position" icon={Move} tone="blue">
                  <div className="fieldPair">
                    <Field
                      label="X"
                      value={item.x}
                      change={(v) =>
                        patch({ x: bound(Number(v), item.screen ? 384 : level.width) })
                      }
                    />
                    <Field
                      label="Y"
                      value={item.y}
                      change={(v) =>
                        patch({ y: bound(Number(v), item.screen ? 216 : level.height) })
                      }
                    />
                  </div>
                  <Field
                    label="Screen layer"
                    value={item.screen}
                    change={(v) =>
                      patch({
                        screen: Boolean(v),
                        x: bound(item.x + (v ? -camera : camera), v ? 384 : level.width),
                        y: bound(item.y + (v ? -top : top), v ? 216 : level.height),
                      })
                    }
                  />
                  <p>
                    {item.screen
                      ? "Pinned to the screen as the map scrolls."
                      : "Turn on to stay fixed as the map scrolls."}
                  </p>
                  {def.behavior === "Player" && !Object.keys(level.ground).length && (
                    <button
                      type="button"
                      className="wide soft"
                      onClick={() =>
                        change((l) => {
                          for (let x = camera; x < camera + 384; x += 16)
                            for (let row = 11; row <= 13; row++)
                              l.ground[cell(x, top + row * 16)] ??= "Grass";
                        })
                      }
                    >
                      Add grass floor
                    </button>
                  )}
                  {drivers.length > 1 && driving && isPlayer(def) && (
                    <div className="placeHint">
                      <p>
                        Controls move {game.objects[driving.object]?.name} {driving.number} at X{" "}
                        {driving.x}.
                      </p>
                      {item.id !== driving.id && (
                        <button
                          className="wide soft"
                          type="button"
                          onClick={() =>
                            change((l) => {
                              choosePlayer(l, item.id);
                            })
                          }
                        >
                          Control this one
                        </button>
                      )}
                    </div>
                  )}
                </Section>
                {Object.keys(def.props).some((key) => !behaviorKeys(def).includes(key)) && (
                  <Section title="Properties" icon={Braces} tone="teal">
                    <p>
                      Only {copyName(item, def)} changes.
                      {Object.keys(item.props).length > 0 && " Reset uses the type’s value again."}
                    </p>
                    <Properties
                      values={item.props}
                      omit={behaviorKeys(def)}
                      labels={def.behavior === "Drift" ? driftLabels : undefined}
                      levels={game.levels}
                      defaults={def.props}
                      change={(props) => patch({ props })}
                    />
                  </Section>
                )}
              </>
            ) : (
              <>
                <div className="settingGroup identityFields">
                  <TypeSummary uses={uses} />
                  <Field
                    label="Name"
                    value={def.name}
                    change={(v) => redefine({ name: String(v) || def.art })}
                  />
                  <OrientationTools def={def} change={(orientation) => redefine({ orientation })} />
                </div>
                <Behaviors
                  hasPlayer={!!driving}
                  def={def}
                  edit={edit}
                  screen={selected?.screen ?? false}
                  code={(n) => code(def.id, n)}
                />

                <Section title="Default properties" icon={Braces}>
                  <p>
                    Each copy starts with these values. Select a numbered copy to give it a
                    different value.
                  </p>
                  <Properties
                    levels={game.levels}
                    defaults={def.props}
                    scope={def}
                    edit={edit}
                    omit={partsOf(def).flatMap((part) => settingsOf(def, part))}
                    change={(props) => redefine({ props })}
                  />
                </Section>
                {isPlayer(def) && !def.pixels && (
                  <Section title="Artwork" icon={Palette} tone="blue">
                    <label className="field">
                      Look
                      <select
                        aria-label="Player look"
                        value={def.art}
                        onChange={(e) => redefine({ art: e.target.value as Art })}
                      >
                        {artNames
                          .filter((art) => !["Button", "Text"].includes(art) || art === def.art)
                          .map((art) => (
                            <option key={art} value={art}>
                              {art}
                            </option>
                          ))}
                      </select>
                    </label>
                  </Section>
                )}
              </>
            )}
          </Inspector>
        )}
      </div>
      {files && (
        <Files
          clearSyncWarning={clearSyncWarning}
          game={game}
          unsaved={dirty || status === "Unsaved"}
          open={(r) => {
            open(r);
            setArt(undefined);
            mark(false);
            showCode(false);
            browseAll(false);
            jumpTo(0);
            report(undefined);
            switchTo("Canvas");
            go("");
            copy(undefined);
            section("Objects");
          }}
          close={() => showFiles(false)}
        />
      )}
    </div>
  );
}

function CopyList({
  level,
  def,
  select,
  selected,
}: {
  level: Level;
  def: Definition;
  select: (i: Item) => void;
  selected: string;
}) {
  const [limit, show] = useState(3);
  const copies = level.items.filter((i) => i.object === def.id);
  const active = copies.find((i) => i.id === selected);
  const visible = copies.slice(0, limit);
  if (active && !visible.includes(active)) visible.push(active);
  return (
    <div className="copies">
      {visible.map((i) => (
        <button
          key={i.id}
          type="button"
          className="plain"
          aria-pressed={selected === i.id}
          onClick={() => select(i)}
        >
          {copyName(i, def)}
          <small aria-hidden="true">
            {i.x}, {i.y}
          </small>
        </button>
      ))}
      {copies.length > visible.length && (
        <button type="button" className="soft" onClick={() => show(limit + 20)}>
          Show more
        </button>
      )}
    </div>
  );
}
