import { type PointerEvent, useRef, useState } from "react";
import { raster } from "./mask";
import { diamond, type Quad } from "./quad";

// Outline just the border of the painted area, including holes. Internal
// edges would obscure the artwork when the whole picture is solid.
function outline(rows: string[]) {
  let path = "";
  for (const [y, row] of rows.entries()) {
    for (const run of row.matchAll(/1+/g)) {
      const left = run.index;
      const right = left + run[0].length;
      path += `M${left},${y}v1M${right},${y}v1`;
      for (let x = left; x < right; x++) {
        if (rows[y - 1]?.[x] !== "1") path += `M${x},${y}h1`;
        if (rows[y + 1]?.[x] !== "1") path += `M${x},${y + 1}h1`;
      }
    }
  }
  return path;
}

export function useHitbox(
  active: boolean,
  width: number,
  height: number,
  quad: Quad | undefined,
  mask: string[] | undefined,
  brush: { dy: number; reach: number }[],
  preview: (e: PointerEvent<SVGSVGElement>) => void,
  leave: () => void,
  change: (mask?: string[]) => void,
) {
  const [erase, setErase] = useState(false);
  const [draft, show] = useState<string[]>();
  const pen = useRef<{ rows: string[]; x: number; y: number; id: number } | null>(null);
  if (!active) return { overlay: null, panel: null };
  const original = mask ?? raster(width, height, quad);
  const rows = draft ?? original;
  function draw(e: PointerEvent<SVGSVGElement>) {
    const el = e.currentTarget,
      rect = el.getBoundingClientRect();
    const x = Math.floor(((e.clientX - rect.left) * width) / rect.width),
      y = Math.floor(((e.clientY - rect.top) * height) / rect.height);
    if (e.type === "pointerdown" && e.isPrimary && e.button === 0) {
      if (x < 0 || y < 0 || x >= width || y >= height) return;
      el.setPointerCapture(e.pointerId);
      pen.current = { rows: rows.slice(), x, y, id: e.pointerId };
    }
    const p = pen.current;
    if (!p || p.id !== e.pointerId || x < 0 || y < 0 || x >= width || y >= height) return;
    const steps = Math.max(1, Math.abs(x - p.x), Math.abs(y - p.y));
    for (let n = 1; n <= steps; n++) {
      const col = Math.round(p.x + ((x - p.x) * n) / steps),
        row = Math.round(p.y + ((y - p.y) * n) / steps);
      for (const { dy, reach } of brush) {
        const line = row + dy;
        const old = p.rows[line];
        if (!old) continue;
        const start = Math.max(0, col - reach),
          end = Math.min(width, col + reach + 1);
        p.rows[line] =
          old.slice(0, start) + (erase ? "0" : "1").repeat(end - start) + old.slice(end);
      }
    }
    p.x = x;
    p.y = y;
    show(p.rows.slice());
  }
  function finish(e: PointerEvent<SVGSVGElement>) {
    const p = pen.current;
    if (!p || p.id !== e.pointerId) return;
    pen.current = null;
    show(undefined);
    if (e.type !== "pointercancel" && p.rows.some((row, y) => row !== original[y])) change(p.rows);
  }
  const edge = outline(rows);
  const overlay = (
    <svg
      className="hitArea"
      aria-label="Paint hitbox"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      onPointerDown={draw}
      onPointerMove={(e) => {
        preview(e);
        draw(e);
      }}
      onPointerLeave={leave}
      onPointerUp={finish}
      onPointerCancel={finish}
      onLostPointerCapture={finish}
    >
      <title>Paint the pixels that can touch other objects</title>
      <path
        fill="#ff182b88"
        fillRule="evenodd"
        d={rows
          .flatMap((row, y) =>
            Array.from(
              row.matchAll(/1+/g),
              (m) => `M${m.index},${y}h${m[0].length}v1h-${m[0].length}Z`,
            ),
          )
          .join("")}
      />
      <path
        fill="none"
        stroke="#102c38"
        opacity=".3"
        strokeWidth=".6"
        vectorEffect="non-scaling-stroke"
        d={
          Array.from({ length: width + 1 }, (_, x) => `M${x},0v${height}`).join("") +
          Array.from({ length: height + 1 }, (_, y) => `M0,${y}h${width}`).join("")
        }
      />
      <g fill="none" pointerEvents="none">
        <path d={edge} stroke="#481125" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
        <path d={edge} stroke="white" strokeWidth="1.25" vectorEffect="non-scaling-stroke" />
      </g>
    </svg>
  );
  const panel = (
    <div className="hitTools">
      <strong>Hitbox</strong>
      <span>Only red pixels touch other objects. All frames share this shape.</span>
      <div>
        <button
          type="button"
          className="soft"
          aria-pressed={!erase}
          onClick={() => setErase(false)}
        >
          Paint
        </button>
        <button type="button" className="soft" aria-pressed={erase} onClick={() => setErase(true)}>
          Erase
        </button>
      </div>
      <div>
        <button type="button" className="soft" onClick={() => change()}>
          Box
        </button>
        <button
          type="button"
          className="soft"
          onClick={() => change(raster(width, height, diamond(width, height)))}
        >
          Diamond
        </button>
        <button
          type="button"
          className="soft"
          onClick={() => {
            change(Array(height).fill("0".repeat(width)));
            setErase(false);
          }}
        >
          Clear
        </button>
      </div>
    </div>
  );
  return { overlay, panel };
}
