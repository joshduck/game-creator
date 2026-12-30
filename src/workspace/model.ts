import { createContext, useContext, useMemo, useState } from "react";
import { levelPlayer as player, updateDefinition } from "../editor/behaviors";
import { bound, type Tool } from "../editor/Canvas";
import { brushCell, cameraFor, snap as snapTo, tilePosition } from "../editor/grid";
import {
  builtinTile,
  createItem,
  type Definition,
  copyName as displayName,
  emptyLevel,
  type Game,
  type Item,
  includeTile,
  type Level,
  nextNumber,
  placedTypes,
  type Tile,
  tileSettings,
  uid,
} from "../editor/model";
import type { Drawing, PixelHistory } from "../editor/Pixel";
import { eraseTile, paintTile, tileAt } from "../editor/paint";
import { renameChoice } from "../editor/propertyKinds";
import { tileDrawing } from "../editor/Tiles";
import type { useProject } from "../editor/useProject";
import { catalogue } from "../pack";
import { lawn } from "../pack/isotiles";
import type { Destination } from "../python/CodeSearch";
import type { Report } from "../runtime/Player";

export type Project = ReturnType<typeof useProject>;
export const panels = ["Objects", "Map", "Backdrops", "Levels", "Game"] as const;
export type Panel = (typeof panels)[number];
export type Mode = "Canvas" | "Python" | "Pixels" | "Log";
export type Batch = "single" | "repeat" | "row" | "move";
export type Shape = "Brush" | "Block" | "Outline";
type Point = { x: number; y: number };
export function blank(): Definition {
  return {
    id: uid(),
    name: "New object",
    art: "Box",
    behavior: "Still",
    props: {},
    code: "",
    pixels: Array(576).fill(""),
  };
}
type Layout = { id: string; pair: number };
export function useWorkspace(
  project: Project,
  initialPanel?: Panel,
  layout: Layout = { id: "", pair: 0 },
) {
  const { edit } = project;
  const { game } = project.history!;
  const [levelId, setLevel] = useState(() => editingLevel(game).id);
  const [panel, setPanel] = useState<Panel>(
    initialPanel ?? (layout.pair === 4 ? "Map" : layout.pair === 5 ? "Levels" : "Objects"),
  );
  const [scope, scopeTo] = useState<"type" | "instance">("type");
  const [type, setType] = useState(layout.pair === 2 ? "Star" : "Slime");
  const [selection, select] = useState("");
  const [reveal, requestReveal] = useState(0);
  const [placing, setPlacing] = useState<Batch | undefined>(
    layout.id === "2A" ? "repeat" : layout.id === "2B" ? "row" : undefined,
  );
  const [corner, anchor] = useState<Point>();
  const [count, howMany] = useState(4);
  const [shape, setShape] = useState<Shape>(layout.id === "4B" ? "Block" : "Brush");
  const [palette, setPalette] = useState<{ id: string; diamond: boolean }>();
  const [selectedTile, selectTile] = useState<number>();
  const [paint, tileTo] = useState<Tile>("Grass");
  const [active, activate] = useState<Tool>(layout.pair === 4 ? "Grass" : "Select");
  const [labGrid, snap] = useState(false);
  const grid = Boolean(import.meta.env.PANEL_LAB && labGrid);
  const [zoom, scale] = useState(100);
  const [initialCam] = useState(() => {
    const initial = editingLevel(game);
    return cameraFor(initial, player(game, initial));
  });
  const [horizontal, pan] = useState(initialCam.x);
  const [vertical, raise] = useState(initialCam.y);
  const [trigger, expand] = useState<"movement" | "contact" | "actions" | null>(null);
  const [mode, view] = useState<Mode>("Canvas");
  const [pixelHistory, setPixelHistory] = useState<PixelHistory>({});
  const [draftName, setDraftName] = useState<string>();
  const [drawingTarget, drawing] = useState<Drawing>();
  const [origin, rememberOrigin] = useState<{ id: string; scroll: number }>();
  function rememberCopy(id: string) {
    if (import.meta.env.PANEL_LAB) return;
    if (mode === "Log") rememberOrigin(undefined);
    else if (item && item.object === id)
      rememberOrigin({
        id: item.id,
        scroll: document.querySelector(".propertyColumn .itemProperties")?.scrollTop ?? 0,
      });
    else if (mode === "Canvas" || id !== type) rememberOrigin(undefined);
  }

  const [placeAfterDrawing, setPlacement] = useState<Batch>();
  const [dirty, mark] = useState(false);
  const [clipboard, copy] = useState<Item>();
  const [collapsed, collapse] = useState(false);
  const [libraryBatch, nextBatch] = useState<Batch>("single");
  const [modal, open] = useState<
    "types" | "library" | "files" | "compare" | "help" | "reset" | "levels"
  >();
  const [playing, play] = useState("");
  const [report, record] = useState<Report>();
  const [replaySource, showSource] = useState<{ id: string; rule?: string }>();
  const [line, jump] = useState(0);
  const [showList, list] = useState(false);
  const [fold, unfold] = useState("Slime");
  const level = game.levels.find((l) => l.id === levelId) ?? editingLevel(game);
  // Keep the selected level by ID, including after a file change or undo.
  if (level.id !== levelId) {
    setLevel(level.id);
    camera(level, player(game, level));
  }
  const cam = bound(horizontal, level.width - 384),
    top = bound(vertical, level.height - 216);
  const diamondTiles = palette?.id === level.id ? palette.diamond : level.grid === "Diamond";
  function chooseTiles(diamond: boolean) {
    setPalette({ id: level.id, diamond });
    anchor(undefined);
  }
  const valid = (t: Tile) =>
    (builtinTile(t) || !!game.tileTypes?.[t]) &&
    (tileSettings(game, t).pixels?.length === 512) === diamondTiles;
  const tile = valid(paint) ? paint : diamondTiles ? lawn : "Grass";
  const tool =
    active === "Select" || active === "Erase" || active === "Hand" || valid(active) ? active : tile;
  const brushLevel: Level =
    palette?.id === level.id ? { ...level, grid: diamondTiles ? "Diamond" : "Square" } : level;
  const def = panel === "Objects" ? game.objects[type] : undefined;
  if (panel === "Objects" && !def && !import.meta.env.PANEL_LAB) setPanel("Game");
  const selected = level.items.find((i) => i.id === selection && i.object === type);
  const item = def && scope === "instance" ? selected : undefined;
  const returnCopy = origin && !item && def && selected?.id === origin.id ? selected : undefined;
  const owner = def ?? (panel === "Levels" ? level : game);
  // The inspector and the two editors share this selection. The instance we
  // came from is only used when closing the editor.
  const selectionName =
    panel === "Map"
      ? tileSettings(game, tile).name
      : item && def
        ? displayName(item, def)
        : owner.name;
  const codeInstance =
    !import.meta.env.PANEL_LAB && item && def && (def.instanceCode ?? def.behavior === "Button")
      ? item
      : undefined;
  if (!import.meta.env.PANEL_LAB && mode === "Python" && item && !codeInstance) scopeTo("type");
  const art = useMemo(() => {
    if (import.meta.env.PANEL_LAB) return drawingTarget;
    if (mode !== "Pixels" || !drawingTarget) return;
    if ("tile" in drawingTarget) {
      if (panel !== "Map" || drawingTarget.id !== tile) return;
      return tileDrawing(game, tile);
    }
    return !item && def?.id === drawingTarget.id ? def : undefined;
  }, [drawingTarget, game, mode, panel, tile, def, item]);
  if (mode === "Pixels" && !art) view("Canvas");
  const used = useMemo(() => placedTypes(game.levels), [game.levels]);
  const inGame = (d: Definition) => !!(used.has(d.id) || d.pixels || d.code || d.inGame);
  const types = Object.values(game.objects).filter(inGame);
  const groups = useMemo(
    () =>
      game.levels
        .map((l) => ({ level: l, items: l.items.filter((i) => i.object === type) }))
        .filter((g) => g.items.length),
    [game.levels, type],
  );
  const instances = groups.find((group) => group.level === level)?.items ?? [];
  const total = groups.reduce((n, g) => n + g.items.length, 0);
  const batch = def && (!item || placing === "move") ? placing : undefined;
  const rectangle =
    mode === "Canvas" &&
    panel === "Map" &&
    tool !== "Select" &&
    tool !== "Hand" &&
    shape !== "Brush";
  const brush = rectangle
    ? "@rectangle"
    : batch && def
      ? batch === "move"
        ? "@move"
        : def.id
      : "";
  function change(fn: (l: Level, draft: Game) => void) {
    edit((g) => {
      const l = g.levels.find((l) => l.id === level.id);
      if (l) fn(l, g);
    });
  }
  function patch(props: Partial<Item>) {
    change((l, g) => {
      const i = l.items.find((i) => i.id === selection);
      if (i && props.screen && l.controller === i.id) delete l.controller;
      if (i) {
        const d = g.objects[i.object];
        const before = d && displayName(i, d);
        Object.assign(i, props);
        if (d && before && "name" in props)
          renameChoice(g, "instance", before, displayName(i, d), l);
      }
    });
  }
  function redefine(props: Partial<Definition>) {
    edit((g) => {
      const d = g.objects[type];
      if (d && props.name) {
        renameChoice(g, "object", d.name, props.name);
        for (const l of g.levels)
          for (const i of l.items)
            if (i.object === d.id && !i.name)
              renameChoice(
                g,
                "instance",
                displayName(i, d),
                displayName(i, { ...d, name: props.name }),
                l,
              );
      }
      updateDefinition(g, type, props);
    });
  }
  function stop() {
    selectTile(undefined);
    if (!import.meta.env.PANEL_LAB && panel === "Map") setPanel("Game");
    setPlacing(undefined);
    anchor(undefined);
    activate("Select");
  }
  function goTo(p: Panel) {
    stop();
    open(undefined);
    setPanel(p);
    view("Canvas");
    jump(0);
    list(p === "Objects" || (collapsed && p === "Levels" && layout.id === "5B"));
    if (p === "Map") {
      activate(tile);
      if (shape !== "Brush") scale(100);
    }
  }
  function section(p: Panel) {
    if (p === "Objects" && panel === "Objects" && showList && def) list(false);
    else goTo(p);
  }
  function camera(l: Level, i?: Item) {
    scale(100);
    const p = cameraFor(l, i?.screen ? undefined : i);
    pan(p.x);
    raise(p.y);
  }
  function go(id: string, outline = false) {
    const l = game.levels.find((l) => l.id === id);
    setLevel(id);
    goTo("Levels");
    select("");
    list(outline);
    if (l) camera(l, player(game, l));
    else {
      pan(0);
      raise(0);
      scale(100);
    }
  }
  function newLevel() {
    let number = game.levels.length + 1;
    while (game.levels.some((l) => l.name === "Level " + number)) number++;
    const next = emptyLevel(`Level ${number}`);
    edit((g) => {
      g.levels.push(next);
    });
    go(next.id);
  }
  function chooseType(id: string, retain = false) {
    stop();
    open(undefined);
    setPanel("Objects");
    list(false);
    unfold(id);
    requestReveal((n) => n + 1);
    setType(id);
    expand(null);
    scopeTo("type");
    jump(0);
    if (!retain || id !== type) select("");
    if (mode !== "Python") view("Canvas");
  }
  function chooseInstance(i: Item, l = level, center = true) {
    chooseType(i.object);
    select(i.id);
    scopeTo("instance");
    setLevel(l.id);
    if (center) camera(l, i);
  }
  function pick(id: string) {
    const i = level.items.find((x) => x.id === id);
    if (i) chooseInstance(i, level, false);
    else if (item) chooseType(type, true);
  }
  function stamp(id: string, kind: Batch = "single") {
    if (kind !== "move") chooseType(id);
    view("Canvas");
    open(undefined);
    list(false);
    activate("Select");
    setPlacing(kind);
    anchor(undefined);
    if (kind === "row") scale(100);
  }
  function addToLibrary(d: Definition) {
    edit((g) => {
      const t = g.objects[d.id];
      if (t) {
        if (!t.inGame && !t.code && !t.pixels) t.code = catalogue[t.art]?.starterCode ?? "";
        t.inGame = true;
      }
    });
    stamp(d.id, libraryBatch);
    nextBatch("single");
  }
  function inspectTile(t: Tile, key?: number) {
    pickTile(t);
    activate("Select");
    selectTile(key);
  }
  function pickTile(t: Tile) {
    goTo("Map");
    if (game.tileTypes?.[t] || builtinTile(t))
      chooseTiles(tileSettings(game, t).pixels?.length === 512);
    tileTo(t);
    activate(t);
  }
  function paintShape(s: Shape) {
    anchor(undefined);
    setShape(s);
    if (s !== "Brush") scale(100);
    if (tool === "Select" || tool === "Hand") activate(tile);
  }
  function setTool(t: Tool) {
    stop();
    activate(t);
    if (t === "Erase") setPanel(import.meta.env.PANEL_LAB ? "Map" : "Game");
  }
  function saveInstances(
    id: string,
    points: Point[],
    screen: boolean,
    source?: Item,
    repeat = false,
  ) {
    let n = nextNumber(level, id);
    const next = points.map((p) => ({
      ...createItem(id, p.x, p.y, screen),
      ...source,
      name: undefined,
      id: uid(),
      number: n++,
      props: { ...source?.props },
      ...p,
    }));
    edit((g) => {
      const d = g.objects[id];
      if (d) d.inGame = true;
      const l = g.levels.find((l) => l.id === level.id);
      if (l) l.items.push(...next);
    });
    const last = next.at(-1)!;
    if (repeat) {
      select(last.id);
      return;
    }
    chooseInstance(last, level, false);
    view("Canvas");
  }
  function mapPoint(x: number, y: number, screen: boolean) {
    const p = snapTo(brushLevel, x + (screen ? 0 : cam), y + (screen ? 0 : top), grid && !screen);
    return {
      x: bound(p.x, screen ? 384 : level.width),
      y: bound(p.y, screen ? 216 : level.height),
    };
  }
  function drop(id: string, x: number, y: number) {
    const d = types.find((t) => t.id === id);
    if (!d || x < 0 || x >= 384 || y < 0 || y >= 216) return;
    const screen = ["Button", "Label"].includes(d.behavior);
    const point = mapPoint(x, y, screen);
    if (point) saveInstances(id, [point], screen);
  }
  function place(_id: string, x: number, y: number) {
    if (x < 0 || x >= 384 || y < 0 || y >= 216) return;
    if (rectangle) {
      const pos = tilePosition(brushCell(brushLevel, x + cam, y + top));
      const end = { x: pos.x + pos.width / 2, y: pos.y + 8 };
      if (!corner) {
        anchor(end);
        return;
      }
      const left = Math.min(corner.x, end.x),
        right = Math.max(corner.x, end.x);
      const upper = Math.min(corner.y, end.y),
        lower = Math.max(corner.y, end.y);
      if ((right - left + 16) * (lower - upper + 16) > 256 * 20000) {
        alert("This shape is too big. Pick closer corners.");
        anchor(undefined);
        return;
      }
      change((l, draft) => {
        if (tool !== "Erase") includeTile(draft, tile);
        const staggered = diamondTiles;
        const step = staggered ? 8 : 16;
        for (let row = upper; row <= lower; row += step)
          for (let col = left; col <= right; col += 16) {
            if (staggered && (col / 16 + row / 8) % 2 === 0) continue;
            if (
              shape === "Outline" &&
              col - left >= 16 &&
              right - col >= 16 &&
              row - upper >= step &&
              lower - row >= step
            )
              continue;
            const key = brushCell(brushLevel, col, row);
            if (tool === "Erase") {
              const hit = tileAt(game, level, col, row);
              if (hit) eraseTile(l, hit.key);
            } else paintTile(draft, l, tile, key);
          }
      });
      anchor(undefined);
      return;
    }
    if (!def || !batch) return;
    const screen =
      batch === "move" && item ? item.screen : ["Button", "Label"].includes(def.behavior);
    const point = mapPoint(x, y, screen);
    if (!point) return;
    if (batch === "move") {
      patch(point);
      stop();
      return;
    }
    if (batch === "row") {
      if (!corner) {
        anchor(point);
        return;
      }
      const start = corner;
      saveInstances(
        def.id,
        Array.from({ length: count }, (_, n) => ({
          x: Math.round(start.x + ((point.x - start.x) * n) / (count - 1)),
          y: Math.round(start.y + ((point.y - start.y) * n) / (count - 1)),
        })),
        screen,
      );
    } else saveInstances(def.id, [point], screen, undefined, batch === "repeat");
  }
  function paste(source: Item, duplicate = false) {
    const x = duplicate
      ? source.x + (source.x > (source.screen ? 384 : level.width) - 30 ? -26 : 26)
      : (source.screen ? 0 : cam) + 192;
    const y = duplicate ? source.y : (source.screen ? 0 : top) + (source.y % 216);
    const target = { x, y };
    if (!target) return;
    saveInstances(source.object, [target], source.screen, source);
    open(undefined);
  }
  function remove() {
    if (!item) return;
    change((l) => {
      if (l.controller === item.id) delete l.controller;
      l.items = l.items.filter((i) => i.id !== item.id);
    });
    chooseType(type);
    open(undefined);
  }
  function copiedType(source: Definition) {
    const d = structuredClone(source);
    const names = new Set(Object.values(game.objects).map((object) => object.name.toLowerCase()));
    d.id = uid();
    d.inGame = true;
    for (let n = 1; ; n++) {
      const suffix = " copy" + (n === 1 ? "" : " " + n);
      d.name = source.name.slice(0, 80 - suffix.length) + suffix;
      if (!names.has(d.name.toLowerCase())) return d;
    }
  }
  function duplicateType() {
    if (!def || item) return;
    const d = copiedType(def);
    edit((g) => {
      g.objects[d.id] = d;
    });
    chooseType(d.id);
  }
  function unique() {
    if (!def || !item) return;
    const d = copiedType(def);
    const id = d.id;
    edit((g) => {
      const i = g.levels.find((l) => l.id === level.id)?.items.find((i) => i.id === item.id);
      if (i) {
        g.objects[id] = d;
        i.object = id;
        i.number = 1;
      }
    });
    setType(id);
    scopeTo("type");
    open(undefined);
  }
  function draw(d: Drawing, placement?: Batch) {
    if (!import.meta.env.PANEL_LAB) {
      rememberCopy(d.id);
      let name = d.name;
      setPlacement(placement);
      const fresh =
        "tile" in d ? !game.tileTypes?.[d.id] && !builtinTile(d.id) : !game.objects[d.id];
      if (fresh) {
        const names = new Set(
          ("tile" in d ? Object.values(game.tileTypes ?? {}) : Object.values(game.objects)).map(
            (t) => t?.name,
          ),
        );
        const base = d.name.slice(0, 56);
        for (let n = 2; names.has(name); n++) name = base + " " + n;
      }
      drawing(d);
      if ("tile" in d) {
        if (fresh) {
          edit((g) => {
            g.tileTypes ??= {};
            g.tileTypes[d.id] = { name, pixels: d.pixels, collision: d.collision };
          });
        }
        // Keep the selected cell and Select tool while editing its shared art.
        if (panel !== "Map" || selectedTile === undefined || level.ground[selectedTile] !== d.id)
          pickTile(d.id);
        chooseTiles(d.pixels.length === 512);
      } else {
        if (fresh)
          edit((g) => {
            g.objects[d.id] = { ...d, name, inGame: true };
          });
        chooseType(d.id, true);
      }
      open(undefined);
      view("Pixels");
      return;
    }
    if (art?.id !== d.id && dirty && !confirm("Discard your unfinished drawing?")) return;
    if (art?.id !== d.id) {
      mark(false);
      drawing(d);
      const fresh =
        "tile" in d ? !game.tileTypes?.[d.id] && !builtinTile(d.id) : !game.objects[d.id];
      setDraftName(fresh ? d.name : undefined);
      setPlacement(placement);
    }
    stop();
    open(undefined);
    view("Pixels");
  }
  function drawTile(t?: Tile, duplicate?: boolean) {
    draw(tileDrawing(game, t, duplicate, diamondTiles));
  }
  function saveArt(
    data: Pick<
      Definition,
      "name" | "pixels" | "frames" | "pixelWidth" | "pixelHeight" | "hitbox" | "mask"
    >,
    keepArt = false,
  ) {
    if (!art) return;
    if ("tile" in art) {
      edit((g) => {
        g.tileTypes ??= {};
        const old = g.tileTypes[art.id];
        g.tileTypes[art.id] = {
          name: data.name === art.name && old ? old.name : data.name,
          pixels: data.pixels ?? art.pixels,
          collision: old?.collision ?? art.collision,
        };
      });
      if (!import.meta.env.PANEL_LAB) return;
      pickTile(art.id);
    } else {
      const id = art.id;
      edit((g) => {
        const d = g.objects[id] ?? art;
        g.objects[id] = {
          ...d,
          ...(keepArt
            ? {
                hitbox: data.hitbox,
                mask: data.mask,
                pixelWidth: data.pixelWidth,
                pixelHeight: data.pixelHeight,
              }
            : data),
          name: data.name === art.name ? d.name : data.name,
          inGame: true,
        };
      });
      if (!import.meta.env.PANEL_LAB) return;
      if (placeAfterDrawing) stamp(id, placeAfterDrawing);
      else chooseType(id);
    }
    mark(false);
    drawing(undefined);
    view("Canvas");
  }
  function navigate({ id, copy: instance, level: lid, line: n }: Destination) {
    rememberCopy(id);
    if (mode !== "Log" && replaySource && id !== replaySource.id) showSource(undefined);
    const l = game.levels.find((l) => l.id === lid);
    const parent = game.levels.find((level) => level.items.some((i) => i.id === id));
    const local = parent?.items.find((i) => i.id === id);
    if (local && parent) {
      chooseInstance(local, parent, false);
    } else if (game.objects[id]) {
      if (instance && l) {
        chooseInstance(instance, l);
        // A search hit on a copy points to shared code, even for a button
        // that also has an instance script.
        if (!import.meta.env.PANEL_LAB) scopeTo("type");
      } else chooseType(id, true);
    } else if (id === game.id) goTo("Game");
    else go(id);
    jump(n ?? 0);
    view("Python");
    list(false);
  }
  function replayCode(id: string, n: number, rule?: string) {
    showSource({ id, rule });
    code(id, n);
  }
  function code(id = owner.id, n = 0) {
    navigate({ id, line: n });
  }
  function playtest(id: string) {
    if (dirty && !confirm("Your drawing isn’t saved yet. Play without it?")) return;
    open(undefined);
    showSource(undefined);
    play(id);
  }
  function opened() {
    go("");
    copy(undefined);
    drawing(undefined);
    mark(false);
    record(undefined);
    setType("Slime");
    select("");
    goTo(initialPanel ?? "Objects");
    scopeTo("type");
  }
  return {
    layout,
    project,
    game,
    edit,
    level,
    reveal,
    go,
    newLevel,
    panel,
    section,
    mode,
    view,
    playing,
    play,
    playtest,
    modal,
    open,
    owner,
    report,
    record,
    item,
    selected,
    def,
    type,
    types,
    total,
    inGame,
    groups,
    instances,
    scope,
    showList,
    collapsed,
    collapse,
    nextBatch,
    list,
    fold,
    unfold,
    camera,
    chooseInstance,
    chooseType,
    trigger,
    expand,
    pick,
    change,
    patch,
    redefine,
    batch,
    placing,
    stamp,
    brush,
    place,
    drop,
    stop,
    count,
    howMany,
    corner,
    anchor,
    grid,
    snap,
    zoom,
    scale,
    top,
    cam,
    pan,
    raise,
    tile,
    diamondTiles,
    chooseTiles,
    brushLevel,
    inspectTile,
    tileKey:
      panel === "Map" && selectedTile !== undefined && level.ground[selectedTile] === tile
        ? selectedTile
        : undefined,
    tool,
    setTool,
    pickTile,
    shape,
    paintShape,
    rectangle,
    addToLibrary,
    remove,
    unique,
    duplicateType,
    clipboard,
    copy,
    paste,
    art,
    drawing,
    mark,
    pixelHistory,
    setPixelHistory,
    draftName,
    setDraftName,
    dirty,
    draw,
    drawTile,
    saveArt,
    selectionName,
    codeInstance,
    replayCode,
    replaySource,
    closeEditor() {
      if (replaySource && mode === "Python") {
        showSource(undefined);
        view("Log");
        return;
      }
      if (mode === "Pixels") {
        if (art && "tile" in art) {
          if (selectedTile === undefined || level.ground[selectedTile] !== art.id) pickTile(art.id);
        } else if (art && placeAfterDrawing) stamp(art.id, placeAfterDrawing);
        drawing(undefined);
        setPlacement(undefined);
      }
      if (returnCopy && origin && (mode === "Python" || mode === "Pixels")) {
        chooseInstance(returnCopy, level, false);
        requestAnimationFrame(() => {
          const scroll = document.querySelector(".propertyColumn .itemProperties");
          if (scroll) scroll.scrollTop = origin.scroll;
        });
      }
      rememberOrigin(undefined);
      showSource(undefined);
      view("Canvas");
    },
    navigate,
    code,
    line,
    opened,
  };
}
export type Workspace = ReturnType<typeof useWorkspace>;
export const Context = createContext<Workspace | null>(null);
export function useStudio() {
  const c = useContext(Context);
  if (!c) throw Error("Choose a workspace");
  return c;
}
export { player };

// A title screen still plays first. Start design work on the first playable map.
function editingLevel(game: Game) {
  const first = game.levels[0]!;
  if (first.items.some((i) => game.objects[i.object]?.behavior === "Button"))
    return game.levels.find((l) => player(game, l)) ?? first;
  return first;
}
