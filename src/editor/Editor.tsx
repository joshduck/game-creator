import {
  Box,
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
  Minus,
  MousePointer2,
  PanelsTopLeft,
  Pencil,
  Play,
  Plus,
  Redo2,
  Scan,
  ScrollText,
  Search,
  Settings2,
  Shapes,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { Fragment, lazy, type PointerEvent, Suspense, useEffect, useRef, useState } from "react";
import { group } from "../pack";
import { Player, type Report } from "../runtime/Player";
import { blocks, image } from "./art";
import { Backdrops } from "./Backdrops";
import { Behaviors } from "./Behaviors";
import { effectsOf } from "./behaviors";
import { bound, Canvas, coords, type Tool } from "./Canvas";
import { Counters } from "./Counters";
import { Files } from "./Files";
import {
  type Art,
  artNames,
  cell,
  copyName,
  createItem,
  type Definition,
  emptyLevel,
  type Item,
  type Level,
  nextNumber,
  type Props,
  tiles,
  uid,
} from "./model";
import { Pixel } from "./Pixel";
import { RunLog } from "./RunLog";
import { Field, Properties, Thumb } from "./ui";
import { useProject } from "./useProject";
import "./editor.css";
import "./views.css";

const Code = lazy(() => import("../python/Code").then((m) => ({ default: m.Code })));
const isPlayer = (def: Definition) => def.behavior === "Player" || def.behavior === "Explorer";
const panels = {
  Objects: Shapes,
  Terrain: Grid2X2,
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
  const { history, open, edit, status, undo, redo, failure } = useProject();
  const [panel, setPanel] = useState<Panel>("Objects");
  const [levelId, choose] = useState("");
  const [selection, select] = useState("");
  const [tool, setTool] = useState<Tool>("Select");
  const [brush, setBrush] = useState("");
  const [shared, share] = useState(false);
  const [grid, setGrid] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [vertical, raise] = useState(0);
  const [cam, pan] = useState(0);
  const [view, switchTo] = useState<View>("Canvas");
  const [lastRun, report] = useState<Report>();
  const [dirty, mark] = useState(false);
  const [art, setArt] = useState<Definition>();
  const [hasOpenedCode, showCode] = useState(false);
  const [line, jumpTo] = useState(0);
  const [playing, play] = useState("");
  const [files, showFiles] = useState(false);
  const [filter, category] = useState("");
  const [query, search] = useState("");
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
  if (!history) return <div className="loading">Opening Game Studio…</div>;
  const { game } = history;
  const currentLevel = game.levels.find((l) => l.id === levelId) ?? game.levels[0];
  if (!currentLevel) return null;
  const level = currentLevel;
  const lid = level.id;
  const { width: worldWidth, height: worldHeight } = level;
  const item = level.items.find((i) => i.id === selection);
  const def = game.objects[item?.object ?? (panel === "Objects" ? brush : "")];
  const drivers = level.items.filter((i) => {
    const o = game.objects[i.object];
    return !i.screen && o && isPlayer(o);
  });
  const driving = drivers.find((i) => i.id === level.controller) ?? drivers[0];
  const top = bound(vertical, level.height - 216);
  const camera = bound(cam, level.width - 384);
  const uses = def
    ? game.levels.reduce((n, l) => n + l.items.filter((i) => i.object === def.id).length, 0)
    : 0;
  const owner = def ?? (panel === "Levels" ? level : game);
  function code(id: string, n = 0) {
    if (id !== owner.id) {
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
  function draw(next: Definition) {
    if (art?.id !== next.id) {
      if (dirty && !confirm("Replace your unfinished drawing? Cancel to keep editing it."))
        return false;
      mark(false);
      setArt(next);
    }
    switchTo("Pixels");
    return true;
  }
  const switchView = (next: View) => {
    if (view === next) return;
    if (next === "Python") code(owner.id);
    else if (next === "Pixels") {
      draw(
        dirty && art ? art : def && !["Label", "Button"].includes(def.behavior) ? def : blankArt(),
      );
    } else switchTo(next);
  };
  function filesMenu() {
    if (
      dirty &&
      !confirm(
        "Your drawing is still a draft. Save artwork in Pixels before exporting or changing games. Open Files anyway?",
      )
    )
      return;
    showFiles(true);
  }
  function change(fn: (l: Level) => void) {
    edit((g) => {
      const l = g.levels.find((l) => l.id === lid);
      if (l) fn(l);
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
        const obj = g.objects[def.id];
        if (obj) Object.assign(obj, props);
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
    share(false);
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
    if (view !== "Python" || p === "Terrain" || p === "Backdrops") switchTo("Canvas");
    category("");
    search("");
    activate("Select");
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
    category("");
    search("");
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
    share(false);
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
          id,
          name: (def.name + " copy").slice(0, 80),
        };
      }
    });
    share(true);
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
  const mine = catalog.filter(inGame);
  const browsing = browse || !mine.length;
  const library = (browsing ? catalog : mine).sort(
    (a, b) => Number(present.has(b.id)) - Number(present.has(a.id)),
  );
  const sectionOf = (o: Definition) => (o.pixels || o.id !== o.art ? "My art" : group(o.art));
  const groups = Array.from(new Set(library.map(sectionOf)));
  const filtered = library.filter(
    (o) =>
      (!filter ||
        (filter === "Here"
          ? present.has(o.id)
          : filter === "Scripts"
            ? !!o.code.trim()
            : sectionOf(o) === filter)) &&
      (o.name + " " + sectionOf(o) + " " + o.behavior + " " + effectsOf(o).join(" "))
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
  );
  function scopeProps(props: Props) {
    edit((g) => {
      g.props = props;
    });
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
    if (playing || files || event.isComposing || event.defaultPrevented || event.altKey) return;
    const key = event.key.toLowerCase();
    const mod = event.metaKey || event.ctrlKey;
    const target = event.target instanceof HTMLElement ? event.target : null;
    if (mod && event.shiftKey && key === "f" && view === "Python") {
      event.preventDefault();
      editor.current?.querySelector<HTMLInputElement>(".referenceHead input")?.select();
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
        handle(() => (view === "Canvas" ? activate("Select") : switchView("Canvas")));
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
        <fieldset className="viewTabs" aria-label="Workspace">
          {(Object.keys(views) as View[]).map((name) => {
            const Icon = views[name];
            return (
              <button
                type="button"
                key={name}
                aria-pressed={view === name}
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
        <button
          className="soft square"
          type="button"
          title="Play from start (Ctrl/⌘ Shift Enter)"
          aria-label="Play from start"
          onClick={() => play(game.entry)}
        >
          <Clapperboard size={19} />
        </button>
        <button
          className="playNow"
          title="Play level (Ctrl/⌘ Enter)"
          type="button"
          onClick={() => play(lid)}
        >
          <Play size={17} fill="currentColor" />
          {view === "Python" ? "Run" : "Play"}
        </button>
      </div>
      {playing && (
        <Player
          start={playing}
          game={game}
          close={(result, showLog) => {
            report(result);
            play("");
            if (showLog) switchTo("Log");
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
        <nav>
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
        <aside className="library" key={panel}>
          <div className="row">
            <h2>{panel}</h2>
            {showObjects && (
              <button
                type="button"
                className="soft square"
                title="Draw new"
                aria-label="Draw new"
                onClick={() => draw(blankArt())}
              >
                <Pencil size={18} />
              </button>
            )}
          </div>
          {showObjects && (
            <>
              <div className="pair sources">
                <button
                  type="button"
                  className="soft"
                  aria-pressed={!browsing}
                  onClick={() => {
                    browseAll(false);
                    category("");
                    search("");
                  }}
                  disabled={!mine.length}
                >
                  In game
                </button>
                <button
                  type="button"
                  className="soft"
                  aria-pressed={browsing}
                  onClick={() => {
                    browseAll(true);
                    category("");
                    search("");
                  }}
                >
                  Library
                </button>
              </div>
              <label className="search">
                <Search size={18} />
                <input
                  placeholder={"Search " + panel.toLowerCase()}
                  value={query}
                  onChange={(e) => {
                    category("");
                    search(e.target.value);
                  }}
                />
              </label>
              {browsing && (
                <select
                  className="wide packFilter"
                  aria-label="Category"
                  value={filter}
                  onChange={(e) => {
                    category(e.target.value);
                    search("");
                  }}
                >
                  <option value="">
                    All {panel.toLowerCase()} ({library.length})
                  </option>
                  <option value="Here">In this level ({present.size})</option>
                  <option value="Scripts">With Python</option>
                  {groups.map((name) => (
                    <option value={name} key={name}>
                      {name}
                    </option>
                  ))}
                </select>
              )}
              <div className="groupLabel">
                {browsing ? "All objects" : "Object types"} · {filtered.length}
              </div>
              <div className={"catalog" + (browsing ? "" : " typeList")}>
                {filtered.map((o) => (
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
                      {browsing ? (
                        inGame(o) && <small className="codeTag">In game</small>
                      ) : (
                        <small>
                          {o.code.trim() ? "Python" : o.behavior === "Still" ? "" : o.behavior}
                        </small>
                      )}
                    </button>
                    {!browsing && view !== "Pixels" && def?.id === o.id && present.has(def.id) && (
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
              {!filtered.length && <p>No matches</p>}
            </>
          )}
          {panel === "Terrain" && (
            <>
              <p>Choose a tile and paint across the level.</p>
              <div className="catalog">
                {tiles.map((tile) => (
                  <button
                    type="button"
                    key={tile}
                    aria-pressed={tool === tile}
                    onClick={() => activate(tile)}
                  >
                    <span>
                      <Thumb img={blocks[tile]} />
                    </span>
                    {tile}
                  </button>
                ))}
              </div>
              <button type="button" className="soft wide" onClick={() => section("Backdrops")}>
                Mix backgrounds
              </button>
            </>
          )}
          {panel === "Backdrops" && (
            <Backdrops key={lid} game={game} level={level} change={change} />
          )}
          {panel === "Game" && (
            <>
              <Field
                label="Name"
                value={game.name}
                change={(v) =>
                  edit((g) => {
                    g.name = String(v) || "My game";
                  })
                }
              />
              <label className="field">
                Start
                <select
                  value={game.entry}
                  onChange={(e) =>
                    edit((g) => {
                      g.entry = e.target.value;
                    })
                  }
                >
                  {game.levels.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </label>
              <details>
                <summary>Touch controls</summary>
                {(
                  [
                    ["moveRight", "Move on right"],
                    ["large", "Bigger buttons"],
                  ] as const
                ).map(([key, label]) => (
                  <Field
                    key={key}
                    label={label}
                    value={game.controls?.[key] ?? false}
                    change={(value) =>
                      edit((g) => {
                        g.controls = { ...g.controls, [key]: Boolean(value) };
                      })
                    }
                  />
                ))}
              </details>
              <details>
                <summary>Counters</summary>
                <Counters game={game} level={level} edit={edit} />
              </details>
              <h4>Game properties</h4>
              <Properties defaults={game.props} change={scopeProps} />
            </>
          )}
          {panel === "Levels" && (
            <>
              <button type="button" className="wide soft" onClick={addLevel}>
                <FilePlus2 size={18} />
                New level
              </button>
              {game.levels.map((l, index) => (
                <button
                  type="button"
                  key={l.id}
                  className="levelTab"
                  aria-pressed={l.id === lid}
                  onClick={() => go(l.id)}
                >
                  {index + 1}. {l.name}
                </button>
              ))}
              <h4>Level settings</h4>
              <Field
                label="Name"
                value={level.name}
                change={(v) =>
                  change((l) => {
                    l.name = String(v) || "Level";
                  })
                }
              />
              <Field
                label="Width"
                value={level.width}
                change={(v) =>
                  change((l) => {
                    l.width = Math.max(
                      384,
                      bound(Number(v), 10000000),
                      l.items.reduce((x, i) => Math.max(x, i.x), 0),
                    );
                  })
                }
              />
              <Field
                label="Height"
                value={level.height}
                change={(v) =>
                  change((l) => {
                    l.height = Math.max(
                      216,
                      bound(Number(v), 10000000),
                      l.items.reduce((n, i) => Math.max(n, i.y), 0),
                    );
                  })
                }
              />
              <button
                className="soft wide"
                type="button"
                onClick={() =>
                  change((l) => {
                    l.width = Math.min(10000000, l.width + 384);
                  })
                }
              >
                Wider +384
              </button>
              <button
                className="soft wide"
                type="button"
                onClick={() =>
                  change((l) => {
                    l.height = Math.min(10000000, l.height + 216);
                  })
                }
              >
                Taller +216
              </button>
              <Field
                label="Music"
                value={level.music}
                change={(v) =>
                  change((l) => {
                    l.music = Boolean(v);
                  })
                }
              />
              <Properties
                defaults={level.props}
                change={(props) =>
                  change((l) => {
                    l.props = props;
                  })
                }
              />
              <button
                type="button"
                className="plain"
                onClick={() => {
                  const items = level.items.map((i) => ({ ...i, id: uid() }));
                  const next = {
                    ...level,
                    id: uid(),
                    name: (level.name + " copy").slice(0, 80),
                    items,
                    controller: items[level.items.findIndex((i) => i.id === level.controller)]?.id,
                  };
                  edit((g) => {
                    g.levels.push(next);
                  });
                  go(next.id);
                }}
              >
                <Copy size={16} />
                Copy level
              </button>
              <button
                type="button"
                className="plain danger"
                disabled={game.levels.length === 1}
                onClick={() => {
                  if (!confirm("Remove this level? You can undo this.")) return;
                  edit((g) => {
                    g.levels = g.levels.filter((l) => l.id !== lid);
                    if (g.entry === lid && g.levels[0]) g.entry = g.levels[0].id;
                  });
                  go("");
                }}
              >
                <Trash2 size={16} />
                Remove
              </button>
            </>
          )}
        </aside>
        {hasOpenedCode && (
          <div className="mode" hidden={view !== "Python"}>
            <Suspense fallback="Opening Python…">
              <Code
                target={owner.id}
                navigate={({ id, copy, level: levelKey, line }) => {
                  const target = game.objects[id];
                  if (target) {
                    section("Objects");
                    browseAll(!inGame(target));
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
              <strong>{art.name}</strong>
              <button type="button" className="soft" onClick={() => draw(blankArt())}>
                <Plus size={17} />
                New
              </button>
              <span>
                {dirty
                  ? "Draft · Save artwork to use in Play"
                  : "Draw one pixel at a time or fill a shape."}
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
              key={art.id}
              object={art}
              active={view === "Pixels"}
              mark={mark}
              save={(next) => {
                const isNew = !game.objects[next.id];
                edit((g) => {
                  const current = g.objects[next.id];
                  if (!current) g.objects[next.id] = next;
                  else {
                    const { pixels, frames, pixelWidth, pixelHeight } = next;
                    Object.assign(current, { pixels, frames, pixelWidth, pixelHeight });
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
          <div className="tools">
            <button type="button" className="plain levelName" onClick={() => section("Levels")}>
              <Layers3 size={17} />
              {level.name}
              <ChevronDown size={15} />
            </button>
            <div className="grow" />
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
                title={name + " (" + (name === "Select" ? "V" : name === "Hand" ? "H" : "E") + ")"}
                aria-label={name}
                aria-pressed={!brush && tool === name}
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
          <div className="worldView">
            <div className="board">
              {view === "Canvas" && (
                <Canvas
                  key={lid}
                  game={game}
                  level={level}
                  tool={tool}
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
                      category("");
                      search("");
                    }
                    select(v);
                    share(false);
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
                : tool === "Select"
                  ? item
                    ? "Drag to move"
                    : "Choose an object, then tap the level"
                  : tool === "Hand"
                    ? "Drag to pan"
                    : tool === "Erase"
                      ? "Tap to remove"
                      : "Drag to paint " + tool}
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
        {view === "Canvas" && def && (
          <aside className="inspector" key={item?.id ?? def.id}>
            <div className="row">
              <div>
                <small className="scopeLabel">{item ? "Placed copy" : "Object type"}</small>
                <h2>{item ? copyName(item, def) : def.name}</h2>
              </div>
              <button
                type="button"
                className="plain square"
                aria-label="Close inspector"
                onClick={() => activate("Select")}
              >
                <X />
              </button>
            </div>
            <div className="portrait">
              <Thumb img={image(def)} />
            </div>
            {item && def.behavior === "Player" && !Object.keys(level.ground).length && (
              <>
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
              </>
            )}
            {!item && !inGame(def) && (
              <button
                type="button"
                className="soft wide"
                onClick={() => {
                  redefine({ inGame: true });
                  browseAll(false);
                  category("");
                  search("");
                }}
              >
                {" "}
                <Plus size={16} /> Add to game
              </button>
            )}
            {drivers.length > 1 && driving && isPlayer(def) && (
              <div className="placeHint">
                <p>
                  Controls move {game.objects[driving.object]?.name} {driving.number} at X{" "}
                  {driving.x}.
                </p>
                {item && item.id !== driving.id && (
                  <button
                    className="wide soft"
                    type="button"
                    onClick={() =>
                      change((l) => {
                        l.controller = item.id;
                      })
                    }
                  >
                    Control this one
                  </button>
                )}
              </div>
            )}
            {item && (
              <div className="pair">
                <button
                  type="button"
                  className="soft"
                  aria-pressed={!shared}
                  onClick={() => share(false)}
                >
                  This copy
                </button>
                <button
                  type="button"
                  className="soft"
                  aria-pressed={shared}
                  onClick={() => share(true)}
                >
                  All ({uses})
                </button>
              </div>
            )}
            {shared || !item ? (
              <>
                <Behaviors
                  def={def}
                  uses={uses}
                  edit={edit}
                  screen={item?.screen ?? false}
                  code={(n) => code(def.id, n)}
                  game={game}
                />

                {!["Button", "Label"].includes(def.behavior) && (
                  <button className="wide soft" type="button" onClick={() => draw(def)}>
                    <Pencil size={17} />
                    Edit artwork
                  </button>
                )}
                <Field
                  label="Name"
                  value={def.name}
                  change={(v) => redefine({ name: String(v) || def.art })}
                />
                <h4>Default properties</h4>
                <Properties
                  levels={game.levels}
                  defaults={def.props}
                  change={(props) => redefine({ props })}
                />
              </>
            ) : (
              <>
                {isPlayer(def) && !def.pixels && (
                  <label className="field">
                    Look (all)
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
                )}
                <Field
                  label="X"
                  value={item.x}
                  change={(v) => patch({ x: bound(Number(v), item.screen ? 384 : level.width) })}
                />
                <Field
                  label="Y"
                  value={item.y}
                  change={(v) => patch({ y: bound(Number(v), item.screen ? 216 : level.height) })}
                />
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
                <h4>Properties</h4>
                <Properties
                  values={item.props}
                  levels={game.levels}
                  defaults={def.props}
                  change={(props) => patch({ props })}
                />
                <div className="row">
                  <button
                    type="button"
                    className="soft square"
                    aria-label="Duplicate"
                    title="Duplicate (Ctrl/⌘ D)"
                    onClick={() => paste(item, true)}
                  >
                    <CopyPlus size={19} />
                  </button>
                  <button
                    type="button"
                    className="soft square"
                    aria-label="Copy"
                    title="Copy (Ctrl/⌘ C)"
                    onClick={() => copy(item)}
                  >
                    <Copy size={19} />
                  </button>
                  <button
                    type="button"
                    className="soft square danger"
                    aria-label="Delete"
                    title="Delete (Delete)"
                    onClick={() => remove(item)}
                  >
                    <Trash2 size={19} />
                  </button>
                </div>
              </>
            )}
            {item && (
              <button type="button" className="plain wide" onClick={unique}>
                <Box size={16} />
                Make unique
              </button>
            )}
          </aside>
        )}
      </div>
      {files && (
        <Files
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
      <div className="groupLabel">Copies here · {copies.length}</div>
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
