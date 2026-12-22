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
import { image } from "./art";
import type { Definition } from "./model";
import { Modal } from "./ui";
import "./pixel.css";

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
const empty = () => Array<string>(576).fill("");
function read(source: HTMLCanvasElement | ImageBitmap) {
  const c = document.createElement("canvas");
  c.width = c.height = 24;
  const g = c.getContext("2d");
  if (!g) return empty();
  const ratio = Math.min(24 / source.width, 24 / source.height);
  const w = Math.round(source.width * ratio),
    h = Math.round(source.height * ratio);
  g.imageSmoothingEnabled = false;
  g.drawImage(source, Math.floor((24 - w) / 2), 24 - h, w, h);
  const data = g.getImageData(0, 0, 24, 24).data;
  return empty().map((_, i) =>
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
  if (!g) return;
  g.clearRect(0, 0, 24, 24);
  pixels.forEach((color, i) => {
    if (color) {
      g.fillStyle = color;
      g.fillRect(i % 24, Math.floor(i / 24), 1, 1);
    }
  });
}
type Snapshot = { frames: string[][]; index: number };
export function Pixel({
  object,
  save,
  close,
}: {
  object: Definition;
  save: (definition: Definition) => void;
  close: () => void;
}) {
  const [current, set] = useState<Snapshot>(() => ({
    frames: [object.pixels ?? read(image(object)), ...(object.frames ?? [])],
    index: 0,
  }));
  const [name, rename] = useState(object.name);
  const [color, select] = useState("#fc9448");
  const [tool, choose] = useState<"Draw" | "Fill" | "Erase">("Draw");
  const [past, remember] = useState<Snapshot[]>([]);
  const [future, ahead] = useState<Snapshot[]>([]);
  const canvas = useRef<HTMLCanvasElement>(null),
    preview = useRef<HTMLCanvasElement>(null);
  const stroke = useRef<{ from: number; pixels: string[] } | null>(null);
  const { frames, index } = current;
  const page = frames[index] ?? empty();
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
    let frame = 0;
    const animate = () => draw(preview.current, frames[frame++ % frames.length] ?? []);
    animate();
    const timer = setInterval(animate, 155);
    return () => clearInterval(timer);
  }, [frames]);
  function at(e: PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) * 24) / r.width),
      y = Math.floor(((e.clientY - r.top) * 24) / r.height);
    return x < 0 || x >= 24 || y < 0 || y >= 24 ? -1 : x + 24 * y;
  }
  function paint(e: PointerEvent<HTMLCanvasElement>) {
    const line = stroke.current,
      to = at(e);
    if (!line || to < 0) return;
    const { pixels, from } = line;
    const dx = (to % 24) - (from % 24),
      dy = Math.floor(to / 24) - Math.floor(from / 24);
    const steps = Math.max(1, Math.abs(dx), Math.abs(dy));
    for (let i = 0; i <= steps; i++)
      pixels[from + Math.round((dx * i) / steps) + 24 * Math.round((dy * i) / steps)] =
        tool === "Erase" ? "" : color;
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
        if (k === undefined || k < 0 || k >= 576 || pixels[k] !== prev) continue;
        pixels[k] = color;
        queue.push(k - 24, k + 24);
        if (k % 24) queue.push(k - 1);
        if (k % 24 < 23) queue.push(k + 1);
      }
      replace(pixels);
    } else {
      e.currentTarget.setPointerCapture(e.pointerId);
      stroke.current = { from, pixels };
      paint(e);
    }
  }
  return (
    <Modal title="Pixel studio" close={close}>
      <div className="pixelStudio">
        <div className="paintGrid">
          <canvas
            aria-label="Draw pixels"
            ref={canvas}
            width="24"
            height="24"
            onPointerDown={start}
            onPointerMove={(e) => {
              if (e.isPrimary) paint(e);
            }}
            onLostPointerCapture={() => {
              if (stroke.current) replace(stroke.current.pixels);
              stroke.current = null;
            }}
          />
        </div>
        <div className="palette">
          <input
            aria-label="Artwork name"
            value={name}
            maxLength={64}
            onChange={(e) => rename(e.target.value)}
          />
          <div className="row">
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
                <Icon size={19} />
              </button>
            ))}
            <button
              type="button"
              className="plain square"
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
              <Undo2 size={19} />
            </button>
            <button
              type="button"
              className="plain square"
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
              <Redo2 size={19} />
            </button>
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
            <button className="plain" type="button" onClick={() => replace(empty())}>
              Clear
            </button>
            <label className="file">
              <Upload size={16} />
              Image
              <input
                aria-label="Import sprite"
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
                    replace(read(bmp));
                    bmp.close();
                  } catch {
                    alert("Choose a PNG, JPEG or WebP under 6 MB.");
                  }
                }}
              />
            </label>
          </div>
          <div className="row">
            <canvas ref={preview} width="24" height="24" className="flipbook" />
            <span>
              Frame {index + 1} / {frames.length}
            </span>
            <button
              type="button"
              aria-label="Copy frame"
              className="square soft"
              onClick={() => apply({ frames: [...frames, page], index: frames.length })}
            >
              <Plus />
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
              <Trash2 size={18} />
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
          <button
            type="button"
            onClick={() =>
              save({
                ...object,
                name: name.trim() || object.name,
                pixels: frames[0],
                frames: frames.slice(1),
              })
            }
          >
            <Check />
            Save artwork
          </button>
        </div>
      </div>
    </Modal>
  );
}
