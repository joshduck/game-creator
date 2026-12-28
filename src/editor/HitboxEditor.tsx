import { useRef, useState } from "react";
import { box, diamond, type Quad, valid } from "./quad";

export function useHitbox(
  width: number,
  height: number,
  value: Quad | undefined,
  change: (q?: Quad) => void,
) {
  const [index, select] = useState(0);
  const [preview, show] = useState<Quad>();
  const drag = useRef<{ x: number; y: number; index: number; point: Quad } | null>(null);
  const q = preview ?? value ?? box(width, height);
  const [x, y] = q[index]!;
  function move(points: Quad, n: number, x: number, y: number) {
    const next = points.slice() as Quad;
    next[n] = [Math.max(0, Math.min(width, x)), Math.max(0, Math.min(height, y))];
    return valid(next) ? next : undefined;
  }
  function nudge(dx: number, dy: number) {
    const next = move(q, index, x + dx, y + dy);
    if (next) change(next);
  }
  const overlay = (
    <div className="hitArea">
      <svg aria-hidden="true" viewBox={"0 0 " + width + " " + height} preserveAspectRatio="none">
        <polygon points={q.map((p) => p.join(",")).join(" ")} vectorEffect="non-scaling-stroke" />
      </svg>
      {q.map(([u, v], n) => (
        <button
          type="button"
          key={["first", "second", "third", "fourth"][n]}
          aria-label={"Drag corner " + (n + 1)}
          aria-pressed={n === index}
          style={{ left: (u / width) * 100 + "%", top: (v / height) * 100 + "%" }}
          onClick={() => select(n)}
          onPointerDown={(e) => {
            if (!e.isPrimary) return;
            select(n);
            drag.current = { x: e.clientX, y: e.clientY, index: n, point: q };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            const start = drag.current;
            if (!start || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
            const rect = e.currentTarget.parentElement!.getBoundingClientRect();
            const [a, b] = start.point[start.index]!;
            const next = move(
              start.point,
              n,
              a + Math.round(((e.clientX - start.x) * width) / rect.width),
              b + Math.round(((e.clientY - start.y) * height) / rect.height),
            );
            if (next) show(next);
          }}
          onPointerCancel={() => {
            drag.current = null;
            show(undefined);
          }}
          onLostPointerCapture={() => {
            if (preview && drag.current) change(preview);
            drag.current = null;
            show(undefined);
          }}
        >
          <b>{n + 1}</b>
        </button>
      ))}
    </div>
  );
  const panel = (
    <div className="hitTools">
      <strong>Hitbox</strong>
      <span>Only this area touches other objects. It’s shared by every frame.</span>
      <div>
        <button type="button" className="soft" onClick={() => change()}>
          Box
        </button>
        <button type="button" className="soft" onClick={() => change(diamond(width, height))}>
          Diamond
        </button>
      </div>
      <span>Drag a corner or tap a number and use the arrows.</span>
      <div>
        {[1, 2, 3, 4].map((n) => (
          <button
            type="button"
            className="soft"
            key={n}
            aria-label={"Select corner " + n}
            aria-pressed={index === n - 1}
            onClick={() => select(n - 1)}
          >
            {n}
          </button>
        ))}
      </div>
      <strong>
        Corner {index + 1} · X {x} · Y {y}
      </strong>
      <div>
        {(
          [
            ["left", "←", -1, 0],
            ["right", "→", 1, 0],
            ["up", "↑", 0, -1],
            ["down", "↓", 0, 1],
          ] as const
        ).map(([label, arrow, dx, dy]) => (
          <button
            type="button"
            key={label}
            className="soft"
            aria-label={"Move corner " + label}
            disabled={
              !move(q, index, x + dx, y + dy) ||
              (dx < 0 && x === 0) ||
              (dx > 0 && x === width) ||
              (dy < 0 && y === 0) ||
              (dy > 0 && y === height)
            }
            onClick={() => nudge(dx, dy)}
          >
            {arrow}
          </button>
        ))}
      </div>
    </div>
  );
  return { overlay, panel };
}
