import {
  BookOpen,
  Box,
  Check,
  ChevronDown,
  ChevronLeft,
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
  Zap,
} from "lucide-react";
import { lazy, type PointerEvent, Suspense, useEffect, useRef, useState } from "react";
import { group } from "../pack";
import { Player, type Report } from "../runtime/Player";
import { blocks, image } from "./art";
import { Backdrops } from "./Backdrops";
import { Behaviors } from "./Behaviors";
import { effectsOf } from "./behaviors";
import { bound, Canvas, coords, type Tool } from "./Canvas";
import { Counters } from "./Counters";
import { Events, eventOwner, isPlayer } from "./Events";
import { Files } from "./Files";
import { Guide } from "./Guide";
import {
  type Art,
  addCounters,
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
const panels = {
  Objects: Shapes,
  Terrain: Grid2X2,
  Backdrops: Images,

  Levels: Layers3,
  Events: Zap,
  Game: Settings2,
  Guide: BookOpen,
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
  const [eventItem, setEventItem] = useState("");
  const [coding, setCoding] = useState("");
  const [line, jumpTo] = useState(0);
  const [playing, play] = useState("");
  const [files, showFiles] = useState(false);
  const [filter, category] = useState("");
  const [query, search] = useState("");
  const [clipboard, copy] = useState<Item>();
  const [collapsed, collapse] = useState(false);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const board = useRef<HTMLDivElement>(null);
  // On iPad the keyboard shrinks the visual viewport but not the layout viewport.
  const editor = useRef<HTMLDivElement>(null);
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
  function code(id: string, n = 0) {
    setCoding(id);
    jumpTo(n);
    switchTo("Python");
  }
  function draw(next: Definition) {
    if (art?.id !== next.id) {
      if (dirty && !confirm("Replace your unfinished drawing? Cancel to keep editing it.")) return;
      mark(false);
      setArt(next);
    }
    switchTo("Pixels");
  }
  const switchView = (next: View) => {
    if (view === next) return;
    if (next === "Python") {
      const owner =
        view === "Canvas"
          ? (def?.id ??
            (panel === "Events"
              ? eventOwner(game, level, eventItem).target?.id
              : panel === "Levels"
                ? lid
                : panel === "Game"
                  ? game.id
                  : undefined))
          : undefined;
      const painting = view === "Pixels" && art ? game.objects[art.id] : undefined;
      code(owner || painting?.id || coding || def?.id || game.id);
    } else if (next === "Pixels") {
      const fromCode = view === "Python" && game.objects[coding];
      const target = fromCode || def;
      draw(
        dirty && art
          ? art
          : target && !["Label", "Button"].includes(target.behavior)
            ? target
            : (art ?? blankArt()),
      );
    } else switchTo(next);
  };
  function ownerChanged(id: string) {
    code(id);
    if (game.objects[id]) {
      if (panel === "Events") setEventItem(id);
      else {
        section("Objects");
        setBrush(id);
      }
    } else section(id === game.id ? "Game" : "Levels");
  }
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
    if (next && hero) {
      pan(bound(hero.x - 144, next.width - 384));
      raise(bound(hero.y - 132, next.height - 216));
    }
    activate("Select");
  }
  function section(p: Panel) {
    collapse(false);
    setPanel(p);
    setEventItem(def?.id ?? "");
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
    change((l) => {
      l.items.push(next);
    });
    activate("Select");
    if (panel !== "Guide") select(next.id);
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
    activate("Select");
    setBrush(id === brush ? "" : id);
  }
  function drop(e: PointerEvent, id: string) {
    const start = drag.current;
    drag.current = null;
    const surface = board.current?.querySelector<HTMLCanvasElement>("canvas[data-stage]");
    if (!start || !surface || Math.hypot(start.x - e.clientX, start.y - e.clientY) < 8) return;
    const { x, y } = coords(surface, e.clientX, e.clientY);
    if (x >= 0 && x < 384 && y >= 0 && y < 216) place(id, x, y);
  }
  const showObjects = panel === "Objects";
  const present = new Set(level.items.map((i) => i.object));
  const library = Object.values(game.objects).sort(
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
            aria-label="Undo"
            disabled={!history.past.length}
            onClick={undo}
          >
            <Undo2 />
          </button>
          <button
            type="button"
            className="plain square"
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
          title="Play from start"
          aria-label="Play from start"
          onClick={() => play(game.entry)}
        >
          <Clapperboard size={19} />
        </button>
        <button className="playNow" type="button" onClick={() => play(lid)}>
          <Play size={17} fill="currentColor" />
          {view === "Python" ? "Run" : "Play"}
        </button>
      </div>
      {coding && (
        <div className="mode" hidden={view !== "Python"}>
          <Suspense fallback="Opening Python…">
            <Code
              target={coding}
              select={ownerChanged}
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
            <select
              aria-label="Artwork"
              value={art.id}
              onChange={(e) => draw(game.objects[e.target.value] ?? blankArt())}
            >
              {!game.objects[art.id] && <option value={art.id}>New object</option>}
              {library
                .filter((d) => !["Button", "Label"].includes(d.behavior))
                .map((d) => (
                  <option value={d.id} key={d.id}>
                    {d.name}
                  </option>
                ))}
            </select>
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
                setBrush(next.id);
              }
            }}
          />
        </div>
      )}
      {view === "Log" && <RunLog run={lastRun} game={game} code={code} />}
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
      <div className="layout" hidden={view !== "Canvas"}>
        <nav>
          {(Object.keys(panels) as Panel[]).map((name) => {
            const Icon = panels[name];
            return (
              <button
                type="button"
                key={name}
                aria-pressed={!collapsed && panel === name}
                onClick={() =>
                  panel === name && !collapsed && !def ? collapse(true) : section(name)
                }
              >
                <Icon />
                {name}
              </button>
            );
          })}
        </nav>
        {!collapsed && (
          <aside className="library">
            <div className="row">
              <h2>{panel}</h2>
              <button
                type="button"
                aria-label="Hide library"
                className="square plain"
                onClick={() => collapse(true)}
              >
                <ChevronLeft size={18} />
              </button>
            </div>
            {showObjects && (
              <>
                {!level.items.length && (
                  <button type="button" className="wide soft" onClick={() => section("Guide")}>
                    Build my first level
                  </button>
                )}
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
                <button className="wide soft" type="button" onClick={() => draw(blankArt())}>
                  <Pencil size={17} />
                  Draw new
                </button>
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
                <div className="catalog">
                  {filtered.map((o) => (
                    <button
                      type="button"
                      key={o.id}
                      aria-pressed={brush === o.id}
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
                      {o.name}
                      {o.code.trim() && (
                        <small aria-hidden="true" className="codeTag">
                          Python
                        </small>
                      )}
                    </button>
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
            {panel === "Guide" && (
              <Guide
                counters={() => edit(addCounters)}
                game={game}
                level={level}
                brush={brush}
                choose={pick}
                play={() => play(lid)}
                code={code}
                floor={() =>
                  change((l) => {
                    const start = Math.floor(camera / 16);
                    for (let col = start; col < Math.ceil((camera + 384) / 16); col++)
                      for (let row = 11; row <= 13; row++)
                        l.ground[cell(col * 16, row * 16 + top)] ??= "Grass";
                  })
                }
              />
            )}
            {panel === "Events" && (
              <Events
                key={lid + eventItem}
                game={game}
                level={level}
                initial={eventItem}
                choose={setEventItem}
                edit={edit}
                code={code}
                play={() => play(lid)}
              />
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
                <h4>Touch controls</h4>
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
                <button className="wide soft" type="button" onClick={() => play(game.entry)}>
                  <Clapperboard size={18} /> Start game
                </button>
                <Counters game={game} level={level} edit={edit} />
                <h4>Game properties</h4>
                <Properties defaults={game.props} change={scopeProps} />
                <a href="?lab">Performance lab</a>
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
                <p>Drag with the hand tool or two fingers to explore the world.</p>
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
                    const next = {
                      ...level,
                      id: uid(),
                      name: (level.name + " copy").slice(0, 80),
                      items: level.items.map((i) => ({ ...i, id: uid() })),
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
        )}
        <main className="workspace" ref={board}>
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
                title={name}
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
              title="Snap to grid"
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
                    const target = level.items.find((i) => i.id === v);
                    const obj = target && game.objects[target.object];
                    if (panel === "Events" && !collapsed && obj) {
                      setEventItem(obj.id);
                      return;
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
                : panel === "Events" && !collapsed
                  ? "Tap an object to see its events"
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
        {def && (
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
                <p>Backgrounds are pictures. Your player needs a floor to land on.</p>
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
            {!item && <p className="placeHint">Tap the level to place {def.name}.</p>}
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
            <Behaviors
              def={def}
              uses={uses}
              edit={edit}
              screen={item?.screen ?? false}
              code={(n) => code(def.id, n)}
              events={() => section("Events")}
            />
            {item && (
              <div className="pair">
                <button
                  type="button"
                  className="soft"
                  aria-pressed={!shared}
                  onClick={() => share(false)}
                >
                  This one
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
                {uses > 0 && <p>Changes apply to all {uses} copies.</p>}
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
                <h4>This copy</h4>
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
                    title="Duplicate"
                    onClick={() => paste(item, true)}
                  >
                    <CopyPlus size={19} />
                  </button>
                  <button
                    type="button"
                    className="soft square"
                    aria-label="Copy"
                    title="Copy"
                    onClick={() => copy(item)}
                  >
                    <Copy size={19} />
                  </button>
                  <button
                    type="button"
                    className="soft square danger"
                    aria-label="Delete"
                    title="Delete"
                    onClick={() =>
                      change((l) => {
                        l.items = l.items.filter((i) => i.id !== item.id);
                      })
                    }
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
            setCoding("");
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
