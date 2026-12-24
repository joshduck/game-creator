import {
  Check,
  Eraser,
  PaintBucket,
  Pencil,
  Plus,
  Redo2,
  Trash2,
  Undo2,
  Upload,
} from "lucide-react";
import { type PointerEvent, useEffect, useRef, useState } from "react";
import { artwork, rawImage } from "./art";
import type { Definition, Tile, TileType } from "./model";

import "./pixel.css";

// Each number is the reach on either side of the center pixel, one row
// at a time. Odd diameters keep every tap centered on a single pixel.
const roundBrushes = [[0], [0, 1, 0], [1, 2, 2, 2, 1], [1, 2, 3, 3, 3, 2, 1]].map((rows) => ({
  diameter: rows.length,
  rows: rows.map((reach, y) => ({ reach, dy: y - Math.floor(rows.length / 2) })),
}));
const colors = [
  "#4c334e",
  "#ffffff",
  "#ffd581",
  "#fc9448",
  "#ee525f",
  "#ff91af",
  "#a874ea",
  "#514bc8",
  "#58bff1",
  "#2b8160",
  "#94d943",
  "#87462f",
];
const blank = (size: number) => Array<string>(size).fill("");
export function readPixels(source: HTMLCanvasElement | ImageBitmap, width: number, height: number) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  const g = c.getContext("2d");
  if (!g) return blank(width * height);
  const ratio = Math.min(width / source.width, height / source.height);
  const w = Math.round(source.width * ratio),
    h = Math.round(source.height * ratio);
  g.imageSmoothingEnabled = false;
  g.drawImage(source, Math.floor((width - w) / 2), height - h, w, h);
  const data = g.getImageData(0, 0, width, height).data;
  return blank(width * height).map((_, i) =>
    (data[i * 4 + 3] ?? 0) < 128
      ? ""
      : "#" +
        Array.from(data.slice(i * 4, i * 4 + 3))
          .map((v) => v.toString(16).padStart(2, "0"))
          .join(""),
  );
}
function draw(c: HTMLCanvasElement | null, pixels: string[]) {
  const g = c?.getContext("2d");
  if (!g || !c) return;
  g.clearRect(0, 0, c.width, c.height);
  pixels.forEach((color, i) => {
    if (color) {
      g.fillStyle = color;
      g.fillRect(i % c.width, Math.floor(i / c.width), 1, 1);
    }
  });
}
type Snapshot = { frames: string[][]; index: number };
export type Drawing = Definition | (TileType & { tile: true; id: Tile; pixels: string[] });
export function Pixel({
  object,
  save,
  active,
  mark,
}: {
  object: Drawing;
  save: (data: {
    name: string;
    pixels: string[];
    pixelWidth: number;
    pixelHeight: number;
    frames: string[][];
  }) => void;
  active: boolean;
  mark: (dirty: boolean) => void;
}) {
  const tile = "tile" in object;
  const { width, height } = tile ? { width: 16, height: 16 } : rawImage(object);
  const size = width * height;
  const native = tile ? undefined : artwork(object.art);
  const [current, set] = useState<Snapshot>(() => ({
    frames: tile
      ? [object.pixels]
      : object.pixels
        ? [object.pixels, ...(object.frames ?? [])]
        : Array.from({ length: native?.frames ?? 1 }, (_, i) =>
            readPixels(rawImage(object, i * (native?.speed ?? 1)), width, height),
          ),
    index: 0,
  }));
  const [name, rename] = useState(object.name);
  const [color, select] = useState("#fc9448");
  const [tool, choose] = useState<"Draw" | "Fill" | "Erase">("Draw");
  const [brush, setBrush] = useState(roundBrushes[0]!);
  const tip = useRef<HTMLDivElement>(null);
  const [past, remember] = useState<Snapshot[]>([]);
  const [future, ahead] = useState<Snapshot[]>([]);
  const canvas = useRef<HTMLCanvasElement>(null),
    preview = useRef<HTMLCanvasElement>(null);
  const stroke = useRef<{ from: number; pixels: string[] } | null>(null);
  const { frames, index } = current;
  const page = frames[index] ?? blank(size);
  function apply(next: Snapshot) {
    remember([...past.slice(-39), current]);
    ahead([]);
    set(next);
  }
  function replace(pixels: string[]) {
    apply({ index, frames: frames.map((p, i) => (i === index ? pixels : p)) });
  }
  useEffect(() => draw(canvas.current, page), [page]);
  useEffect(() => {
    if (!active) return;
    let frame = 0;
    const animate = () => draw(preview.current, frames[frame++ % frames.length] ?? []);
    animate();
    const timer = setInterval(animate, 155);
    return () => clearInterval(timer);
  }, [frames, active]);
  const dirty = past.length > 0 || name !== object.name;
  useEffect(() => {
    mark(dirty);
    if (!dirty) return;
    function protect(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", protect);
    return () => window.removeEventListener("beforeunload", protect);
  }, [dirty, mark]);
  function at(e: PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) * width) / r.width),
      y = Math.floor(((e.clientY - r.top) * height) / r.height);
    return x < 0 || x >= width || y < 0 || y >= height ? -1 : x + width * y;
  }
  function previewBrush(e: PointerEvent<HTMLCanvasElement>) {
    const box = tip.current;
    if (!box) return;
    const cell = at(e);
    box.hidden = cell < 0 || tool === "Fill" || e.pointerType === "touch";
    if (box.hidden) return;
    box.style.left = ((cell % width) * 100) / width + "%";
    box.style.top = (Math.floor(cell / width) * 100) / height + "%";
  }
  function paint(e: PointerEvent<HTMLCanvasElement>) {
    const line = stroke.current,
      to = at(e);
    if (!line || to < 0) return;
    const { pixels, from } = line;
    const dx = (to % width) - (from % width),
      dy = Math.floor(to / width) - Math.floor(from / width);
    const steps = Math.max(1, Math.abs(dx), Math.abs(dy));
    for (let i = 0; i <= steps; i++) {
      const center = from + Math.round((dx * i) / steps) + width * Math.round((dy * i) / steps);
      const x = center % width;
      for (const { dy, reach } of brush.rows) {
        const y = Math.floor(center / width) + dy;
        if (y < 0 || y >= height) continue;
        const start = y * width + Math.max(0, x - reach),
          end = y * width + Math.min(width, x + reach + 1);
        pixels.fill(tool === "Erase" ? "" : color, start, end);
      }
    }
    line.from = to;
    draw(canvas.current, pixels);
  }
  function start(e: PointerEvent<HTMLCanvasElement>) {
    const from = at(e);
    if (!e.isPrimary || from < 0) return;
    const pixels = [...page];
    if (tool === "Fill") {
      const prev = pixels[from];
      if (prev === color) return;
      const queue = [from];
      while (queue.length) {
        const k = queue.pop();
        if (k === undefined || k < 0 || k >= size || pixels[k] !== prev) continue;
        pixels[k] = color;
        queue.push(k - width, k + width);
        if (k % width) queue.push(k - 1);
        if (k % width < width - 1) queue.push(k + 1);
      }
      replace(pixels);
    } else {
      e.currentTarget.setPointerCapture(e.pointerId);
      stroke.current = { from, pixels };
      paint(e);
    }
  }
  return (
    <div className="pixelStudio">
      <div
        className="paintGrid"
        style={
          {
            aspectRatio: width + "/" + height,
            maxWidth: "calc(65svh * " + width + " / " + height + ")",
            backgroundSize: 200 / width + "% " + 200 / height + "%",
            "--pixel-ratio": width / height,
            "--cell-width": 100 / width + "%",
            "--cell-height": 100 / height + "%",
          } as React.CSSProperties
        }
      >
        <canvas
          aria-label="Draw pixels"
          ref={canvas}
          width={width}
          height={height}
          onPointerDown={start}
          onPointerMove={(e) => {
            if (e.isPrimary) {
              previewBrush(e);
              paint(e);
            }
          }}
          onPointerLeave={() => {
            if (tip.current) tip.current.hidden = true;
          }}
          onLostPointerCapture={() => {
            if (stroke.current) replace(stroke.current.pixels);
            stroke.current = null;
          }}
        />
        <div className="brushTip" ref={tip} hidden>
          {brush.rows.map(({ dy, reach }) => (
            <span
              key={dy}
              style={{
                left: -100 * reach + "%",
                top: dy * 100 + "%",
                width: (2 * reach + 1) * 100 + "%",
              }}
            />
          ))}
        </div>
      </div>
      <div className="palette">
        <label className="artName">
          {tile ? "Tile name" : "Artwork name"}
          <input
            aria-label={tile ? "Tile name" : "Artwork name"}
            value={name}
            maxLength={64}
            onChange={(e) => rename(e.target.value)}
          />
        </label>
        <div className="row paintTools">
          {(
            [
              ["Draw", Pencil],
              ["Fill", PaintBucket],
              ["Erase", Eraser],
            ] as const
          ).map(([t, Icon]) => (
            <button
              key={t}
              type="button"
              className="soft square"
              aria-pressed={tool === t}
              title={t}
              aria-label={t}
              onClick={() => choose(t)}
            >
              <Icon size={18} />
              {t}
            </button>
          ))}
          <button
            type="button"
            className="plain square"
            data-undo-art
            aria-label="Undo stroke"
            disabled={!past.length}
            onClick={() => {
              const last = past.at(-1);
              if (last) {
                ahead([current, ...future]);
                remember(past.slice(0, -1));
                set(last);
              }
            }}
          >
            <Undo2 size={18} />
            Undo
          </button>
          <button
            type="button"
            className="plain square"
            data-redo-art
            aria-label="Redo stroke"
            disabled={!future.length}
            onClick={() => {
              const next = future[0];
              if (next) {
                remember([...past, current]);
                ahead(future.slice(1));
                set(next);
              }
            }}
          >
            <Redo2 size={18} />
            Redo
          </button>
        </div>
        <div className="brushSizes">
          <span>Brush size</span>
          {roundBrushes.map((option) => {
            const side = option.diameter;
            const label = side + (side === 1 ? " pixel" : " pixels");
            return (
              <button
                key={side}
                type="button"
                className="soft"
                title={label}
                aria-label={"Brush size " + label}
                aria-pressed={brush === option}
                disabled={tool === "Fill"}
                onClick={() => setBrush(option)}
              >
                <span style={{ width: 3 * side, height: 3 * side }} />
                {side}
              </button>
            );
          })}
        </div>
        <div className="swatches">
          {colors.map((c) => (
            <button
              type="button"
              key={c}
              style={{ background: c }}
              aria-label={c}
              aria-pressed={c === color}
              onClick={() => {
                select(c);
                if (tool === "Erase") choose("Draw");
              }}
            />
          ))}
        </div>
        <div className="row">
          <input
            type="color"
            aria-label="Custom ink"
            value={color}
            onChange={(e) => {
              select(e.target.value);
              choose("Draw");
            }}
          />
          <button className="plain" type="button" onClick={() => replace(blank(size))}>
            Clear
          </button>
          <label className="file">
            <Upload size={16} />
            Import image
            <input
              aria-label={tile ? "Import tile" : "Import sprite"}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                try {
                  if (
                    file.size > 6000000 ||
                    !["image/png", "image/jpeg", "image/webp"].includes(file.type)
                  )
                    throw Error();
                  const bmp = await createImageBitmap(file);
                  replace(readPixels(bmp, width, height));
                  bmp.close();
                } catch {
                  alert("Choose a PNG, JPEG or WebP under 6 MB.");
                }
              }}
            />
          </label>
        </div>
        {tile ? (
          <div className="tilePreview">
            <canvas ref={preview} width={width} height={height} className="flipbook" />
            <span>16 × 16 pixels</span>
          </div>
        ) : (
          <>
            <div className="row frameTools">
              <canvas ref={preview} width={width} height={height} className="flipbook" />
              <span>
                Frame {index + 1} / {frames.length}
              </span>
              <button
                type="button"
                aria-label="Copy frame"
                className="square soft"
                onClick={() => apply({ frames: [...frames, page], index: frames.length })}
              >
                <Plus size={16} />
                Copy
              </button>
              <button
                type="button"
                className="square plain"
                disabled={frames.length === 1}
                aria-label="Remove frame"
                onClick={() =>
                  apply({
                    frames: frames.filter((_, i) => i !== index),
                    index: Math.max(0, index - 1),
                  })
                }
              >
                <Trash2 size={16} />
                Remove
              </button>
            </div>
            <div className="frameStrip">
              {Array.from({ length: frames.length }, (_, i) => i).map((n) => (
                <button
                  key={n}
                  type="button"
                  className="plain square"
                  aria-pressed={index === n}
                  onClick={() => set({ frames, index: n })}
                >
                  {n + 1}
                </button>
              ))}
            </div>
          </>
        )}
        <button
          type="button"
          data-save-art
          onClick={() =>
            save({
              name: name.trim() || object.name,
              pixels: frames[0] ?? blank(size),
              pixelWidth: width,
              pixelHeight: height,
              frames: frames.slice(1),
            })
          }
        >
          <Check />
          {tile ? "Save tile" : "Save artwork"}
        </button>
      </div>
    </div>
  );
}
