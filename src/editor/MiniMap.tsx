import { type PointerEvent, useEffect, useRef, useState } from "react";
import { decodeCell, type Game, type Level, tileSettings } from "./model";
import { extent, project } from "./projection";

type Props = {
  game: Game;
  level: Level;
  hand: boolean;
  x: number;
  y: number;
  scale: number;
  center: (x: number, y: number) => void;
};

// Keep the overview bounded even when a world spans millions of empty pixels.
export function MiniMap({ game, level, hand, x, y, scale, center }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [moving, show] = useState(true);
  const { width, height } = extent(level);
  const ratio = width / height;
  const w = Math.max(68, Math.min(144, Math.round(84 * ratio)));
  const h = Math.max(48, Math.min(84, Math.round(144 / ratio)));
  const vw = 384 / scale,
    vh = 216 / scale;

  useEffect(() => {
    const g = canvas.current?.getContext("2d");
    if (!g) return;
    const sx = (w * 2) / width,
      sy = (h * 2) / height;
    g.clearRect(0, 0, w * 2, h * 2);
    for (const [key, tile] of Object.entries(level.ground)) {
      const { col, row } = decodeCell(Number(key));
      const p = project(level, col * 16, row * 16);
      const kind = tileSettings(game, tile).collision;
      g.fillStyle = kind === "scenery" ? "#625e92" : kind === "platform" ? "#5dd7c2" : "#9eabdb";
      g.fillRect(
        Math.floor(p.x * sx),
        Math.floor(p.y * sy),
        Math.ceil(16 * sx),
        Math.ceil(16 * sy),
      );
    }
    for (const item of level.items) {
      if (item.screen) continue;
      const p = project(level, item.x, item.y);
      const role = game.objects[item.object]?.behavior;
      const hero = role === "Player" || role === "Explorer";
      const size = hero ? 10 : 6;
      g.fillStyle = hero ? "#fff085" : "#ffad83";
      g.fillRect(
        Math.round(p.x * sx) - size / 2,
        Math.max(0, Math.round(p.y * sy) - size),
        size,
        size,
      );
    }
  }, [game, level, w, h, width, height]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: each camera or tool change restarts the idle timeout
  useEffect(() => {
    show(true);
    const timer = window.setTimeout(() => show(false), 2000);
    return () => clearTimeout(timer);
  }, [x, y, scale, width, height, hand]);

  function jump(e: PointerEvent<HTMLButtonElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    center(
      ((e.clientX - box.left) * width) / box.width,
      ((e.clientY - box.top) * height) / box.height,
    );
  }
  return (
    <button
      type="button"
      className="miniMap"
      aria-label="Mini-map"
      title="Tap or drag to move around the level"
      style={{ width: w, height: h }}
      hidden={!hand && !moving}
      disabled={!hand}
      aria-hidden={!hand}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        jump(e);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) jump(e);
      }}
      onClick={(e) => {
        if (e.detail === 0) center(width / 2, height / 2);
      }}
      onKeyDown={(e) => {
        const dx = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
        const dy = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
        if (!dx && !dy) return;
        e.preventDefault();
        e.stopPropagation();
        center(x + vw / 2 + dx * 16, y + vh / 2 + dy * 16);
      }}
    >
      <canvas ref={canvas} width={w * 2} height={h * 2} />
      <span
        style={{
          left: Math.min((x * w) / width, w - 5),
          top: Math.min((y * h) / height, h - 5),
          width: Math.max(5, (vw * w) / width),
          height: Math.max(5, (vh * h) / height),
        }}
      />
    </button>
  );
}
