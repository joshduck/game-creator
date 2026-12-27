import { useLayoutEffect, useRef } from "react";
import { dimensions, paintItem, tileImage } from "../editor/art";
import { bound, coords } from "../editor/Canvas";
import { diamond } from "../editor/diamonds";
import { createItem } from "../editor/model";
import { iso, project, align as snapTo, unproject, viewItem } from "../editor/projection";
import { ordered } from "../editor/stack";
import { useStudio } from "./model";

function cursor(content: string, hotspot: string) {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" stroke="white" stroke-width="2" stroke-linejoin="round">' +
    content +
    "</svg>";
  return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '") ' + hotspot + ", crosshair";
}
const erase = cursor(
  '<path fill="#bd264c" d="M2 17 15 3l9 9-11 12H9z"/><path d="m8 11 9 9M3 24h20"/>',
  "9 23",
);
const paint = cursor(
  '<path fill="#006f60" d="M2 24 4 16 18 2l6 6L10 22z"/><path d="m4 16 6 6"/>',
  "2 24",
);

// The canvas handles placement. This sibling layer only draws the next target.
export function StampPreview() {
  const c = useStudio();
  const label = useRef<HTMLSpanElement>(null);
  const layer = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ghost = layer.current;
    const target = ghost?.closest(".board")?.querySelector<HTMLCanvasElement>("[data-stage]");
    const ctx = ghost?.getContext("2d");
    if (!ghost || !target || !ctx || c.mode !== "Canvas") return;
    const { def, level, tool, batch, cam, top, game } = c;
    const moving = batch === "move";
    const screen =
      moving && c.item ? c.item.screen : def?.behavior === "Button" || def?.behavior === "Label";
    const sprite =
      def && batch
        ? moving && c.item
          ? { ...c.item }
          : createItem(def.id, 0, 0, screen)
        : undefined;
    const pointer =
      tool === "Hand"
        ? "grab"
        : tool === "Erase"
          ? erase
          : batch
            ? moving
              ? "move"
              : "copy"
            : tool === "Select"
              ? "default"
              : paint;
    const touches = new Set<number>();
    const clear = () => {
      if (label.current) label.current.hidden = true;
      ctx.clearRect(0, 0, 384, 216);
      target.style.cursor = pointer;
    };
    clear();
    function show(e: PointerEvent) {
      if (!target || !ghost || !ctx) return;
      clear();
      if (e.type === "pointerdown") touches.add(e.pointerId);
      if (touches.size > 1 || tool === "Hand") {
        target.style.cursor = e.buttons ? "grabbing" : "grab";
        return;
      }
      const { x, y } = coords(target, e.clientX, e.clientY);
      if (x < 0 || x >= 384 || y < 0 || y >= 216) return;
      ghost.style.transform = target.style.transform;
      // Match the canvas hit area, including its extra margin for a fingertip.
      const world = unproject(level, x + cam, y + top);
      const hit =
        ((import.meta.env.PANEL_LAB && tool === "Erase") || tool === "Select") &&
        ordered(level.items, undefined, level, game).findLast((base) => {
          const i = viewItem(level, base);
          const obj = game.objects[i.object];
          if (!obj) return false;
          const { w, h } = dimensions(obj, i);
          const dx = x + (i.screen ? 0 : cam) - i.x,
            dy = y + (i.screen ? 0 : top) - i.y;
          return (
            Math.abs(dx) < Math.max(10, w / 2 + (i.screen ? 0 : 2)) &&
            dy >= -h - (i.screen ? 0 : 3) &&
            dy <= (i.screen ? 0 : 4)
          );
        });
      const badge = label.current;
      if (tool === "Select" && !batch && badge && ghost.parentElement) {
        const rect = ghost.parentElement.getBoundingClientRect();
        const left = e.clientX - rect.left,
          above = e.clientY - rect.top;
        badge.textContent =
          "x " +
          Math.round(hit?.screen ? x : world.x) +
          "   y " +
          Math.round(hit?.screen ? y : world.y);
        badge.hidden = false;
        badge.style.left = Math.max(0, Math.min(left + 14, rect.width - badge.offsetWidth)) + "px";
        badge.style.top = (above > 48 ? above - 42 : above + 18) + "px";
      }
      const left = Math.floor((x + cam) / 16) * 16 - cam,
        upper = Math.floor((y + top) / 16) * 16 - top;
      ctx.imageSmoothingEnabled = false;
      if (
        iso(level) &&
        (tool !== "Select" || (sprite && !screen)) &&
        (world.x < 0 || world.x >= level.width || world.y < 0 || world.y >= level.height)
      )
        return;
      if (iso(level) && tool !== "Select") {
        const p = project(level, Math.floor(world.x / 16) * 16, Math.floor(world.y / 16) * 16);
        ctx.save();
        ctx.globalAlpha = 0.7;
        if (tool === "Erase") {
          ctx.fillStyle = "#e53957";
          for (let j = 0; j < 16; j++) {
            const w = 16 - 2 * Math.max(7 - j, j - 8);
            ctx.fillRect(p.x - cam - w, p.y - top + j, w * 2, 1);
          }
        } else ctx.drawImage(diamond(tileImage(game, tool)), p.x - cam - 16, p.y - top);
        ctx.restore();
        return;
      }
      if (tool === "Erase") {
        const box = hit ? dimensions(game.objects[hit.object]!, hit) : { w: 16, h: 16 };
        const l = hit ? hit.x - (hit.screen ? 0 : cam) - Math.floor(box.w / 2) : left;
        const t = hit ? hit.y - (hit.screen ? 0 : top) - box.h : upper;
        ctx.fillStyle = "#ff265449";
        ctx.fillRect(l, t, box.w, box.h);
        ctx.strokeStyle = "#bb1539";
        ctx.strokeRect(l + 0.5, t + 0.5, box.w - 1, box.h - 1);
      } else if (hit && !moving && (!batch || hit.object === def?.id)) {
        target.style.cursor = "move";
      } else if (def && sprite) {
        const align = (n: number, offset: number, max: number) =>
          bound(c.grid ? Math.round((n + offset) / 16) * 16 : n + offset, max);
        sprite.x = align(x, screen ? 0 : cam, screen ? 384 : level.width);
        sprite.y = align(y, screen ? 0 : top, screen ? 216 : level.height);
        ctx.save();
        ctx.globalAlpha = 0.68;
        if (iso(level) && !screen) {
          sprite.x = bound(snapTo(level, world.x, c.grid), level.width);
          sprite.y = bound(snapTo(level, world.y, c.grid), level.height);
        }
        paintItem(ctx, viewItem(level, sprite), def, cam, false, 0, false, top);
        ctx.restore();
      } else if (tool !== "Select") {
        ctx.save();
        ctx.globalAlpha = 0.68;
        ctx.drawImage(tileImage(game, tool), left, upper);
        ctx.restore();
      }
    }
    function end(e: PointerEvent) {
      touches.delete(e.pointerId);
      clear();
    }
    target.addEventListener("pointermove", show);
    target.addEventListener("pointerdown", show);
    const finish = ["pointerup", "pointercancel", "pointerleave"] as const;
    for (const key of finish) target.addEventListener(key, end);
    return () => {
      clear();
      target.removeEventListener("pointermove", show);
      target.removeEventListener("pointerdown", show);
      for (const key of finish) target.removeEventListener(key, end);
    };
  }, [c]);
  return (
    <div className="startPoint stampPreview" aria-hidden="true">
      <canvas width="384" height="216" ref={layer} />
      <span hidden ref={label} className="mapCoordinates" />
    </div>
  );
}
