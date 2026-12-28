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
  function move(points: Quad, n: number, x: number, y: number) {
    const next = points.slice() as Quad;
    next[n] = [Math.max(0, Math.min(width, x)), Math.max(0, Math.min(height, y))];
    return valid(next) ? next : undefined;
  }
  const overlay = (
    <div
      className="hitArea"
      onPointerDown={(event) => {
        if (!event.isPrimary || (event.target as Element).closest("button")) return;
        const rect = event.currentTarget.getBoundingClientRect();
        const next = move(
          q,
          index,
          Math.round(((event.clientX - rect.left) * width) / rect.width),
          Math.round(((event.clientY - rect.top) * height) / rect.height),
        );
        if (next) change(next);
      }}
    >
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
          onKeyDown={(event) => {
            const delta = {
              ArrowRight: [1, 0],
              ArrowLeft: [-1, 0],
              ArrowUp: [0, -1],
              ArrowDown: [0, 1],
            }[event.key];
            if (!delta) return;
            event.preventDefault();
            select(n);
            const next = move(q, n, u + delta[0]!, v + delta[1]!);
            if (next) change(next);
          }}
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
          <b />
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
      <span>Drag a dot, or tap it and then tap where it should go.</span>
    </div>
  );
  return { overlay, panel };
}
