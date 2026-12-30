import { type PointerEvent, useEffect, useRef, useState } from "react";
import { hitsPicture, paintItem, scenery, terrain } from "./art";
import { levelPlayer } from "./behaviors";
import { brushCell, snap, tilePosition } from "./grid";
import { presets } from "./landscape";
import { MiniMap } from "./MiniMap";
import { type Game, type Item, includeTile, type Level, type Tile } from "./model";
import { eraseTile, paintTile, tileAt } from "./paint";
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
  covered?: boolean;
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
  pickTile?: (tile: Tile, key: number) => void;
  tileKey?: number;
  place: (id: string, x: number, y: number) => void;
  update: (change: (l: Level, draft: Game) => void) => void;
};
type Move = { id: string; x: number; y: number; dx: number; dy: number };
export function Canvas({
  covered = false,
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
  tileKey,
  eraseObjects = !pickTile,
  place,
  update,
}: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const ghostLayer = useRef<CanvasRenderingContext2D | null>(null);
  const pan = useRef<{
    x: number;
    y: number;
    cam: number;
    top: number;
    dist: number;
    zoom: number;
  } | null>(null);
  const [move, setMove] = useState<Move>();
  const [stroke, setStroke] = useState(new Map<number, Tile | null>());
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const scroll = useRef({ x: 0, y: 0 });
  const scale = zoom / 100;
  // Store pan as a fraction of the artboard, so resizing never leaves a blank strip.
  const limit = (v: number) => Math.sign(v) * Math.min(Math.abs(v), (scale - 1) / 2);
  const dx = limit(offset.x),
    dy = limit(offset.y);
  const bounds = level;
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
    // Preserve pan and zoom, but don't repaint a covered map for each keystroke.
    if (covered) return;
    const g = ref.current?.getContext("2d");
    if (!g) return;
    g.imageSmoothingEnabled = false;
    scenery(g, level.theme, cam, level.backdrop, game.objects, top);
    let preview = level;
    if (stroke.size) {
      preview = {
        ...level,
        ground: { ...level.ground },
        paintOrder: { ...level.paintOrder },
        freeTiles: { ...level.freeTiles },
      };
      for (const [key, tile] of stroke)
        if (tile) paintTile(game, preview, tile, key);
        else eraseTile(preview, key);
    }
    terrain(g, game, preview, cam, top, true);
    if (tileKey !== undefined && level.ground[tileKey]) {
      const p = tilePosition(tileKey, level);
      g.save();
      g.strokeStyle = "#ffea64";
      g.lineWidth = 1;
      g.strokeRect(p.x - cam + 0.5, p.y - top + 0.5, p.width - 1, 15);
      g.restore();
    }
    if (level.grid !== "Diamond") {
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
      if (!def) continue;
      if (item.props.visible !== false && item.props.opacity !== 0) {
        paintItem(g, item, def, cam, item.id === selected, 0, false, top);
        continue;
      }
      const ghost = { ...item, props: { ...item.props, visible: true, opacity: 100 } };
      if (def.behavior !== "Button" && def.behavior !== "Label") {
        ghost.props.opacity = 25;
        paintItem(g, ghost, def, cam, item.id === selected, 0, false, top);
        continue;
      }
      // Composite a hidden item once so overlapping parts (text over a
      // button, for example) stay at 25%. Never change the saved item.
      if (!ghostLayer.current) {
        const canvas = document.createElement("canvas");
        canvas.width = g.canvas.width;
        canvas.height = g.canvas.height;
        ghostLayer.current = canvas.getContext("2d");
      }
      const layer = ghostLayer.current;
      if (!layer) continue;
      layer.imageSmoothingEnabled = false;
      layer.clearRect(0, 0, layer.canvas.width, layer.canvas.height);
      paintItem(layer, ghost, def, cam, item.id === selected, 0, false, top);
      g.save();
      g.globalAlpha = 0.25;
      g.drawImage(layer.canvas, 0, 0);
      g.restore();
    }
  }, [covered, level, move, game, selected, grid, cam, top, stroke, tileKey]);
  function hit(x: number, y: number) {
    return ordered(level.items, levelPlayer(game, level)?.id, level, game).findLast((item) => {
      const def = game.objects[item.object];
      if (!def) return false;
      return hitsPicture(def, item, x + (item.screen ? 0 : cam), y + (item.screen ? 0 : top), true);
    });
  }
  function gesture() {
    const [a, b] = touches.current.values();
    if (!a) return { x: 0, y: 0, dist: 0 };
    return b
      ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, dist: Math.hypot(a.x - b.x, a.y - b.y) }
      : { ...a, dist: 0 };
  }
  const last = useRef<{ x: number; y: number } | undefined>(undefined);
  function paint(x: number, y: number) {
    if (tool === "Hand" || tool === "Select") return;
    x += cam;
    y += top;
    if (x < 0 || y < 0 || x >= level.width || y >= level.height) return;
    const from = last.current ?? { x, y };
    last.current = { x, y };
    setStroke((prev) => {
      const next = new Map(prev);
      const dx = x - from.x,
        dy = y - from.y;
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 4));
      for (let n = 0; n <= steps; n++) {
        const px = from.x + (dx * n) / steps,
          py = from.y + (dy * n) / steps;
        const key = tool === "Erase" ? tileAt(game, level, px, py)?.key : brushCell(level, px, py);
        if (key !== undefined) {
          next.delete(key);
          next.set(key, tool === "Erase" ? null : tool);
        }
      }
      return next;
    });
  }
  function down(e: PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const { x, y } = coords(e.currentTarget, e.clientX, e.clientY);
    if (touches.current.size > 1 || tool === "Hand") {
      setStroke(new Map());
      setMove(undefined);
      pan.current = { ...gesture(), zoom, cam, top };
      scroll.current = { x: dx, y: dy };
      return;
    }
    const item = !eraseObjects && tool === "Erase" ? undefined : hit(x, y);
    // Tapping a copy of the chosen type selects it without placing a duplicate.
    if (brush && item?.object !== brush) return;
    if (tool === "Select") {
      if (!item) select("");
      if (item) {
        const pt = item.screen ? { x, y } : { x: x + cam, y: y + top };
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
      const pt = item.screen ? { x, y } : { x: x + cam, y: y + top };
      const target = snap(level, pt.x + move.dx, pt.y + move.dy, grid && !item.screen);
      const pos = drag(item, target.x, target.y);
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
        const pt = { x: x + cam, y: y + top };
        const found = tileAt(game, level, pt.x, pt.y);
        if (found) pickTile(found.id, found.key);
      } else if (stroke.size)
        update((l, draft) => {
          for (const [key, tile] of stroke) {
            if (tile) {
              includeTile(draft, tile);
              paintTile(draft, l, tile, key);
            } else eraseTile(l, key);
          }
        });
    }
    last.current = undefined;
    setMove(undefined);
    setStroke(new Map());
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
      {!covered && (bounds.width > 384 || bounds.height > 216 || zoom > 100) && (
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
