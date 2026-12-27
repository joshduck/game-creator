import { type PointerEvent, useEffect, useRef, useState } from "react";
import { dimensions, paintItem, scenery, terrain } from "./art";
import { levelPlayer } from "./behaviors";
import { presets } from "./landscape";
import { MiniMap } from "./MiniMap";
import {
  cell,
  decodeCell,
  type Game,
  type Item,
  includeTile,
  type Level,
  type Tile,
} from "./model";
import {
  align,
  extent,
  footprint,
  groundArea,
  iso,
  project,
  unproject,
  viewItem,
} from "./projection";
import { ordered } from "./stack";

export type Tool = "Select" | "Hand" | "Erase" | Tile;
export const bound = (n: number, max: number) => Math.min(max, Math.max(0, Math.round(n)));
export function coords(canvas: HTMLCanvasElement, clientX: number, clientY: number) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: Math.round(((clientX - rect.left) * 384) / rect.width),
    y: Math.round(((clientY - rect.top) * 216) / rect.height),
  };
}
type Props = {
  game: Game;
  level: Level;
  tool: Tool;
  brush: string;
  selected: string;
  grid: boolean;
  zoom: number;
  cam: number;
  top: number;
  setTop: (v: number) => void;
  setCam: (x: number) => void;
  setZoom: (z: number) => void;
  select: (id: string) => void;
  eraseObjects?: boolean;
  pickTile?: (tile: Tile) => void;
  place: (id: string, x: number, y: number) => void;
  update: (change: (l: Level, draft: Game) => void) => void;
};
type Move = { id: string; x: number; y: number; dx: number; dy: number };
export function Canvas({
  game,
  level,
  tool,
  brush,
  selected,
  grid,
  zoom,
  cam,
  top,
  setTop,
  setCam,
  setZoom,
  select,
  pickTile,
  eraseObjects = !pickTile,
  place,
  update,
}: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const pan = useRef<{
    x: number;
    y: number;
    cam: number;
    top: number;
    dist: number;
    zoom: number;
  } | null>(null);
  const [move, setMove] = useState<Move>();
  const [stroke, setStroke] = useState<Record<number, Tile | null>>({});
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const scroll = useRef({ x: 0, y: 0 });
  const scale = zoom / 100;
  // Store pan as a fraction of the artboard, so resizing never leaves a blank strip.
  const limit = (v: number) => Math.sign(v) * Math.min(Math.abs(v), (scale - 1) / 2);
  const dx = limit(offset.x),
    dy = limit(offset.y);
  const bounds = extent(level);
  const left = cam + (0.5 - (0.5 + dx) / scale) * 384;
  const upper = top + (0.5 - (0.5 + dy) / scale) * 216;
  function center(x: number, y: number) {
    const nextX = bound(x - 192, bounds.width - 384);
    const nextY = bound(y - 108, bounds.height - 216);
    setCam(nextX);
    setTop(nextY);
    setOffset({
      x: limit(((nextX + 192 - x) * scale) / 384),
      y: limit(((nextY + 108 - y) * scale) / 216),
    });
  }
  const drag = (item: Item, x: number, y: number) => ({
    ...item,
    x: bound(x, item.screen ? 384 : level.width),
    y: bound(y, item.screen ? 216 : level.height),
  });
  useEffect(() => {
    const g = ref.current?.getContext("2d");
    if (!g) return;
    g.imageSmoothingEnabled = false;
    scenery(g, level.theme, cam, level.backdrop, game.objects, top);
    const ground = Object.keys(stroke).length ? { ...level.ground } : level.ground;
    for (const [key, tile] of Object.entries(stroke)) {
      if (tile) ground[key] = tile;
      else delete ground[key];
    }
    terrain(g, game, { ...level, ground }, cam, top, true);
    if (!iso(level)) {
      // Anchor the editing grid to the terrain. Paint objects last to keep their pixels clear.
      g.save();
      const sky = level.backdrop?.floor ?? (level.backdrop ?? presets[level.theme]).sky;
      g.fillStyle = [
        "Orbit",
        "Night",
        "Storm",
        "Deep space",
        "Cavern",
        "Embers",
        "Afterglow",
        "Space deck",
        "Dungeon",
      ].includes(sky)
        ? "#edeaff"
        : "#281747";
      g.globalAlpha = grid ? 0.21 : 0.095;
      for (let y = -(top % 16); y < 216; y += 16) g.fillRect(0, y, 384, 1);
      for (let x = -(cam % 16); x < 384; x += 16) g.fillRect(x, 0, 1, 216);
      g.restore();
    }
    const items = move
      ? level.items.map((i) => (i.id === move.id ? { ...i, x: move.x, y: move.y } : i))
      : level.items;
    for (const item of ordered(items, levelPlayer(game, level)?.id, level, game)) {
      const def = game.objects[item.object];
      if (def) paintItem(g, viewItem(level, item), def, cam, item.id === selected, 0, false, top);
    }
    // The ground area remains visible even when the picture covers the tile.
    if (iso(level) && selected) {
      const item = items.find((i) => i.id === selected);
      const def = item && game.objects[item.object];
      if (
        item &&
        def &&
        !item.screen &&
        item !== levelPlayer(game, level) &&
        (item.props.solid ?? def.solid)
      ) {
        const { left, top: back, right, bottom } = groundArea(item, footprint(def, item), true);
        g.save();
        g.beginPath();
        for (const [x, y] of [
          [left, bottom],
          [right, bottom],
          [right, back],
          [left, back],
        ] as const) {
          const p = project(level, x, y);
          g.lineTo(p.x - cam, p.y - top);
        }
        g.closePath();
        g.fillStyle = "#35f5d84d";
        g.fill();
        g.lineWidth = 1;
        g.strokeStyle = "#ecfffb";
        g.stroke();
        g.restore();
      }
    }
  }, [level, move, game, selected, grid, cam, top, stroke]);
  function hit(x: number, y: number) {
    return ordered(level.items, levelPlayer(game, level)?.id, level, game).findLast((base) => {
      const item = viewItem(level, base);
      if (base.props.visible === false) return false;
      const def = game.objects[item.object];
      if (!def) return false;
      const { w, h } = dimensions(def, item);
      return (
        Math.abs(x + (item.screen ? 0 : cam) - item.x) <
          Math.max(10, w / 2 + (item.screen ? 0 : 2)) &&
        y + (item.screen ? 0 : top) >= item.y - h - (item.screen ? 0 : 3) &&
        y + (item.screen ? 0 : top) <= item.y + (item.screen ? 0 : 4)
      );
    });
  }
  function gesture() {
    const [a, b] = touches.current.values();
    if (!a) return { x: 0, y: 0, dist: 0 };
    return b
      ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, dist: Math.hypot(a.x - b.x, a.y - b.y) }
      : { ...a, dist: 0 };
  }
  const last = useRef<number | undefined>(undefined);
  function paint(x: number, y: number) {
    if (tool === "Hand" || tool === "Select") return;
    ({ x, y } = unproject(level, x + cam, y + top));
    if (x < 0 || y < 0 || x >= level.width || y >= level.height) return;
    const key = cell(x, y);
    const from = last.current ?? key;
    last.current = key;
    setStroke((prev) => {
      const next = { ...prev };
      const a = decodeCell(from),
        b = decodeCell(key);
      const dx = b.col - a.col,
        dy = b.row - a.row,
        n = Math.max(1, Math.abs(dx), Math.abs(dy));
      for (let i = 0; i <= n; i++)
        next[
          cell((a.col + Math.round((dx * i) / n)) * 16, (a.row + Math.round((dy * i) / n)) * 16)
        ] = tool === "Erase" ? null : tool;
      return next;
    });
  }
  function down(e: PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const { x, y } = coords(e.currentTarget, e.clientX, e.clientY);
    if (touches.current.size > 1 || tool === "Hand") {
      setStroke({});
      setMove(undefined);
      pan.current = { ...gesture(), zoom, cam, top };
      scroll.current = { x: dx, y: dy };
      return;
    }
    const item = !eraseObjects && tool === "Erase" ? undefined : hit(x, y);
    // Tapping a visible copy of the chosen type selects it without placing a duplicate.
    if (brush && item?.object !== brush) return;
    if (tool === "Select") {
      if (!item) select("");
      if (item) {
        const pt = item.screen ? { x, y } : unproject(level, x + cam, y + top);
        setMove({ id: item.id, dx: item.x - pt.x, dy: item.y - pt.y, x: item.x, y: item.y });
      }
    } else if (tool === "Erase" && item)
      setMove({ id: item.id, dx: 0, dy: 0, x: item.x, y: item.y });
    else paint(x, y);
  }
  function moving(e: PointerEvent<HTMLCanvasElement>) {
    if (!touches.current.has(e.pointerId)) return;
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const { x, y } = coords(e.currentTarget, e.clientX, e.clientY);
    if (pan.current) {
      const p = pan.current;
      const point = gesture();
      if (point.dist && p.dist) setZoom((p.zoom * point.dist) / p.dist);
      const w = e.currentTarget.clientWidth,
        h = e.currentTarget.clientHeight;
      setOffset({
        x: limit(scroll.current.x + (point.x - p.x) / w),
        y: limit(scroll.current.y + (point.y - p.y) / h),
      });
      if (zoom <= 100) {
        setCam(p.cam + ((p.x - point.x) * 384) / w);
        setTop(p.top + ((p.y - point.y) * 216) / h);
      }
    } else if (move && tool === "Select") {
      const item = level.items.find((i) => i.id === move.id);
      if (!item) return;
      const pt = item.screen ? { x, y } : unproject(level, x + cam, y + top);
      const snap = (v: number) => (item.screen ? v : align(level, v, grid));
      const pos = drag(item, snap(pt.x + move.dx), snap(pt.y + move.dy));
      setMove({ ...move, x: pos.x, y: pos.y });
    } else if (!move && !brush) paint(x, y);
  }
  function end(e: PointerEvent<HTMLCanvasElement>) {
    touches.current.delete(e.pointerId);
    if (touches.current.size) return;
    if (!pan.current && e.type === "pointerup") {
      if (brush && !move) {
        const { x, y } = coords(e.currentTarget, e.clientX, e.clientY);
        place(brush, x, y);
      } else if (move) {
        if (tool === "Select") select(move.id);
        update((l) => {
          const item = l.items.find((i) => i.id === move.id);
          if (tool === "Erase" && eraseObjects) l.items = l.items.filter((i) => i.id !== move.id);
          else if (item) {
            item.x = move.x;
            item.y = move.y;
          }
        });
      } else if (tool === "Select" && pickTile) {
        const { x, y } = coords(e.currentTarget, e.clientX, e.clientY);
        const pt = unproject(level, x + cam, y + top);
        const tile = level.ground[cell(pt.x, pt.y)];
        if (tile) pickTile(tile);
      } else if (Object.keys(stroke).length)
        update((l, draft) => {
          for (const [key, tile] of Object.entries(stroke)) {
            if (tile) {
              includeTile(draft, tile);
              l.ground[key] = tile;
            } else delete l.ground[key];
          }
        });
    }
    last.current = undefined;
    setMove(undefined);
    setStroke({});
    pan.current = null;
  }
  return (
    <>
      <div className="artboard">
        <canvas
          data-stage=""
          ref={ref}
          width="384"
          height="216"
          style={{
            transform: `translate(${dx * 100}%,${dy * 100}%) scale(${scale})`,
            cursor:
              tool === "Hand" ? "grab" : tool === "Select" && !brush ? "default" : "crosshair",
          }}
          aria-label="Level canvas"
          onPointerDown={down}
          onPointerMove={moving}
          onPointerUp={end}
          onPointerCancel={end}
        />
      </div>
      {(bounds.width > 384 || bounds.height > 216 || zoom > 100) && (
        <MiniMap
          game={game}
          level={level}
          hand={tool === "Hand"}
          x={left}
          y={upper}
          scale={scale}
          center={center}
        />
      )}
    </>
  );
}
