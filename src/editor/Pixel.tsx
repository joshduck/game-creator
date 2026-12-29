import {
  Check,
  ChevronDown,
  ClipboardPaste,
  Copy,
  CopyPlus,
  Eraser,
  PaintBucket,
  Pencil,
  Pipette,
  Play,
  Redo2,
  Square,
  Trash2,
  Undo2,
  Upload,
} from "lucide-react";
import { type PointerEvent, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { artwork, rawImage } from "./art";
import type { Definition, Tile, TileType } from "./model";

import "./pixel.css";
import { useHitbox } from "./HitboxEditor";
import type { Quad } from "./quad";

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
function InkPicker({ color, pick }: { color: string; pick: (ink: string) => void }) {
  const anchor = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLFieldSetElement>(null);
  const [open, show] = useState(false);
  useLayoutEffect(() => {
    if (!open) return;
    function place() {
      const box = anchor.current?.getBoundingClientRect();
      const panel = menu.current;
      if (!box || !panel) return;
      const below = box.bottom + 4;
      const top =
        below + panel.offsetHeight < innerHeight ? below : box.top - panel.offsetHeight - 4;
      panel.style.left = Math.max(6, Math.min(box.left, innerWidth - panel.offsetWidth - 6)) + "px";
      panel.style.top = Math.max(6, top) + "px";
    }
    function dismiss(e: Event) {
      if (
        e.target instanceof Node &&
        !menu.current?.contains(e.target) &&
        !anchor.current?.contains(e.target)
      )
        show(false);
    }
    function closeOnEscape(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      e.preventDefault();
      show(false);
      anchor.current?.focus();
    }
    place();
    document.addEventListener("pointerdown", dismiss, true);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("keydown", closeOnEscape, true);
    document.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      document.removeEventListener("pointerdown", dismiss, true);
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("keydown", closeOnEscape, true);
      document.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [open]);
  return (
    <>
      <button
        ref={anchor}
        type="button"
        className="plain inkButton"
        aria-expanded={open}
        onClick={() => show(!open)}
      >
        <span style={{ background: color }} /> Colour <code>{color}</code> <ChevronDown size={18} />
      </button>
      {open && (
        <fieldset className="inkMenu" ref={menu} aria-label="Choose colour">
          <div className="swatches">
            {colors.map((c) => (
              <button
                type="button"
                key={c}
                style={{ background: c }}
                aria-label={c}
                aria-pressed={c === color}
                onClick={() => {
                  pick(c);
                  show(false);
                  anchor.current?.focus();
                }}
              />
            ))}
          </div>
          <label className="fullInk">
            <span style={{ background: color }} /> All colours
            <input
              type="color"
              aria-label="Custom ink"
              value={color}
              onChange={(e) => pick(e.target.value)}
            />
          </label>
        </fieldset>
      )}
    </>
  );
}

export type PixelHistory = { undo?: () => void; redo?: () => void };
type Grid = { width: number; height: number };
type Snapshot = Grid & { hitbox?: Quad; mask?: string[]; frames: string[][]; index: number };
type CopiedFrame = Grid & { pixels: string[]; name: string; number: number };

// The editor owns the clipboard so switching drawings keeps it, even on iPad.
export function useFrameClipboard() {
  return useState<CopiedFrame>();
}

// Sprites are positioned by their feet. Preserve whole pixels and the bottom
// centre when two grids differ, including the destination's earlier frames.
function pad(pixels: string[], from: Grid, to: Grid) {
  if (from.width === to.width && from.height === to.height) return pixels;
  const out = blank(to.width * to.height);
  const left = Math.ceil(to.width / 2) - Math.ceil(from.width / 2);
  const top = to.height - from.height;
  pixels.forEach((colour, i) => {
    out[(top + Math.floor(i / from.width)) * to.width + left + (i % from.width)] = colour;
  });
  return out;
}

function FramePreview({ frame }: { frame: CopiedFrame }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => draw(ref.current, frame.pixels), [frame]);
  return <canvas width={frame.width} height={frame.height} ref={ref} />;
}

export type Drawing = Definition | (TileType & { tile: true; id: Tile; pixels: string[] });
export function Pixel({
  object,
  save,
  active,
  mark,
  history,
  clipboard: [copied, copyFrame],
  draftName,
  live = false,
}: {
  clipboard: ReturnType<typeof useFrameClipboard>;
  history?: (actions: PixelHistory) => void;
  draftName?: string;
  live?: boolean;
  object: Drawing;
  save: (
    data: {
      name: string;
      pixels: string[];
      pixelWidth: number;
      pixelHeight: number;
      hitbox?: Quad;
      mask?: string[];
      frames: string[][];
    },
    keepArt: boolean,
  ) => void;
  active: boolean;
  mark: (dirty: boolean) => void;
}) {
  const tile = "tile" in object;
  const initial = useMemo<Snapshot>(() => {
    const { width, height } = tile
      ? { width: object.pixels.length / 16, height: 16 }
      : rawImage(object);
    const native = tile ? undefined : artwork(object.art);
    return {
      width,
      height,
      hitbox: tile ? undefined : object.hitbox,
      mask: tile ? undefined : object.mask,
      frames: tile
        ? [object.pixels]
        : object.pixels
          ? [object.pixels, ...(object.frames ?? [])]
          : Array.from({ length: native?.frames ?? 1 }, (_, i) =>
              readPixels(rawImage(object, i * (native?.speed ?? 1)), width, height),
            ),
      index: 0,
    };
  }, [object, tile]);
  const [local, set] = useState(initial);
  // Live artwork follows project undo, including edits made in the inspector.
  const current = live
    ? { ...initial, index: Math.min(local.index, initial.frames.length - 1) }
    : local;
  const [localName, rename] = useState(object.name);
  const name = history ? (draftName ?? object.name) : localName;
  const [color, select] = useState("#fc9448");
  const [tool, choose] = useState<"Draw" | "Fill" | "Erase" | "Eyedropper">("Draw");
  const [brush, setBrush] = useState(roundBrushes[0]!);
  const tip = useRef<HTMLDivElement>(null);
  const [past, remember] = useState<Snapshot[]>([]);
  const [future, ahead] = useState<Snapshot[]>([]);
  const canvas = useRef<HTMLCanvasElement>(null),
    preview = useRef<HTMLCanvasElement>(null);
  const stroke = useRef<{ from: number; pixels: string[] } | null>(null);
  const { frames, index, width, height } = current;
  const size = width * height;
  const strip = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const list = strip.current;
    const selected = list?.children.item(index);
    if (!list || !selected || !active) return;
    const item = selected.getBoundingClientRect(),
      box = list.getBoundingClientRect();
    if (item.right > box.right) list.scrollLeft += item.right - box.right;
    else if (item.left < box.left) list.scrollLeft += item.left - box.left;
  }, [index, active]);
  const grid = {
    width: Math.max(width, copied?.width ?? 0),
    height: Math.max(height, copied?.height ?? 0),
  };
  const grow = grid.width !== width || grid.height !== height;
  function paste() {
    if (!copied) return;
    const existing = grow ? frames.map((frame) => pad(frame, current, grid)) : frames;
    apply({
      ...grid,
      mask:
        current.mask &&
        (grow
          ? Array.from({ length: grid.height }, (_, y) => {
              const left = Math.ceil(grid.width / 2) - Math.ceil(width / 2);
              const row = current.mask?.[y - grid.height + height] ?? "";
              return ("0".repeat(left) + row).padEnd(grid.width, "0");
            })
          : current.mask),
      hitbox: current.hitbox?.map(([x, y]) => [
        x + Math.ceil(grid.width / 2) - Math.ceil(width / 2),
        y + grid.height - height,
      ]) as Quad | undefined,
      frames: [...existing, pad([...copied.pixels], copied, grid)],
      index: frames.length,
    });
  }
  const [playing, setPlaying] = useState(false);
  const [editingHitbox, toggleHitbox] = useState(false);
  const { overlay, panel } = useHitbox(
    editingHitbox,
    width,
    height,
    current.hitbox,
    current.mask,
    brush.rows,
    previewBrush,
    hideTip,
    (mask) => apply({ ...current, mask, hitbox: undefined }),
  );
  const page = frames[index] ?? blank(size);
  function apply(next: Snapshot) {
    if (live) {
      save(
        {
          name,
          pixels: next.frames[0]!,
          frames: next.frames.slice(1),
          pixelWidth: next.width,
          pixelHeight: next.height,
          mask: next.mask,
          hitbox: next.hitbox,
        },
        next.frames === current.frames,
      );
      set(next);
      return;
    }
    remember([...past.slice(-39), current]);
    ahead([]);
    set(next);
  }
  const actions = useMemo<PixelHistory>(() => {
    const last = past.at(-1);
    const next = future[0];
    return {
      undo:
        last &&
        (() => {
          ahead([current, ...future]);
          remember(past.slice(0, -1));
          set(last);
        }),
      redo:
        next &&
        (() => {
          remember([...past, current]);
          ahead(future.slice(1));
          set(next);
        }),
    };
  }, [current, past, future]);
  useLayoutEffect(() => {
    if (live) return;
    if (active && history) history(actions);
    return () => {
      if (active && history) history({});
    };
  }, [active, history, actions, live]);
  function pick(ink: string) {
    select(ink);
    if (tool !== "Fill") choose("Draw");
  }
  function replace(pixels: string[]) {
    if (live && pixels.every((value, i) => value === page[i])) return;
    apply({ ...current, frames: frames.map((p, i) => (i === index ? pixels : p)) });
  }
  useEffect(() => draw(canvas.current, page), [page]);
  useEffect(() => {
    if (!active || editingHitbox || (!tile && !playing)) return;
    let frame = 0;
    const animate = () => draw(preview.current, frames[frame++ % frames.length] ?? []);
    animate();
    const timer = setInterval(animate, 155);
    return () => clearInterval(timer);
  }, [frames, active, editingHitbox, playing, tile]);
  const original = useRef(frames);
  const dirty =
    !live &&
    (frames !== original.current ||
      name !== object.name ||
      (!tile && (object.hitbox !== current.hitbox || object.mask !== current.mask)));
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
  function at(e: PointerEvent<HTMLCanvasElement | SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) * width) / r.width),
      y = Math.floor(((e.clientY - r.top) * height) / r.height);
    return x < 0 || x >= width || y < 0 || y >= height ? -1 : x + width * y;
  }
  function hideTip() {
    if (tip.current) tip.current.hidden = true;
  }
  function previewBrush(e: PointerEvent<HTMLCanvasElement | SVGSVGElement>) {
    const box = tip.current;
    if (!box) return;
    const cell = at(e);
    box.hidden =
      cell < 0 ||
      (!editingHitbox && (tool === "Fill" || tool === "Eyedropper")) ||
      e.pointerType === "touch";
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
    if (tool === "Eyedropper") {
      const ink = page[from];
      if (ink) pick(ink);
      else choose("Erase");
      return;
    }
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
  const brushSizes = (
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
            disabled={!editingHitbox && (tool === "Fill" || tool === "Eyedropper")}
            onClick={() => setBrush(option)}
          >
            <span style={{ width: 3 * side, height: 3 * side }} />
            {side}
          </button>
        );
      })}
    </div>
  );
  const importImage = (
    <label className="soft file">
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
  );
  return (
    <div className="pixelStudio" data-hitbox={editingHitbox}>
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
        {editingHitbox && overlay}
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
      {playing && !editingHitbox && !tile && (
        <canvas
          aria-label="Animation at double size"
          className="actualAnimation"
          ref={preview}
          width={width}
          height={height}
          style={{ width: width * 2, height: height * 2 }}
        />
      )}
      <div className="palette">
        {!history && (
          <label className="artName">
            {tile ? "Tile name" : "Artwork name"}
            <input
              aria-label={tile ? "Tile name" : "Artwork name"}
              value={name}
              maxLength={64}
              onChange={(e) => rename(e.target.value)}
            />
          </label>
        )}
        {!tile && (
          <div className="shapeSwitch">
            <button
              className="soft"
              type="button"
              aria-pressed={!editingHitbox}
              onClick={() => toggleHitbox(false)}
            >
              Pixels
            </button>
            <button
              className="soft"
              type="button"
              aria-pressed={editingHitbox}
              onClick={() => {
                setPlaying(false);
                toggleHitbox(true);
              }}
            >
              Hitbox
            </button>
          </div>
        )}
        {editingHitbox ? (
          <>
            {panel}
            {brushSizes}
          </>
        ) : (
          <>
            <div className="row paintTools">
              {(
                [
                  ["Draw", Pencil],
                  ["Fill", PaintBucket],
                  ["Erase", Eraser],
                  ...(history ? [["Eyedropper", Pipette] as const] : []),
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
                  {t === "Eyedropper" ? "Pick" : t}
                </button>
              ))}
              {!history && (
                <>
                  <button
                    type="button"
                    className="plain square"
                    data-undo-art
                    aria-label="Undo stroke"
                    disabled={!actions.undo}
                    onClick={actions.undo}
                  >
                    <Undo2 size={18} /> Undo
                  </button>
                  <button
                    type="button"
                    className="plain square"
                    data-redo-art
                    aria-label="Redo stroke"
                    disabled={!actions.redo}
                    onClick={actions.redo}
                  >
                    <Redo2 size={18} /> Redo
                  </button>
                </>
              )}
            </div>
            {history && <InkPicker color={color} pick={pick} />}
            {brushSizes}
            {!history && (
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
            )}
            <div className="row">
              {!history && (
                <input
                  type="color"
                  aria-label="Custom ink"
                  value={color}
                  onChange={(e) => {
                    select(e.target.value);
                    choose("Draw");
                  }}
                />
              )}
              <button className="plain" type="button" onClick={() => replace(blank(size))}>
                Clear
              </button>
              {tile && importImage}
            </div>
            {tile ? (
              <div className="tilePreview">
                <canvas ref={preview} width={width} height={height} className="flipbook" />
                <span>{width} × 16 pixels</span>
              </div>
            ) : (
              <>
                <div className="frameHeader">
                  <button
                    className="soft square"
                    type="button"
                    aria-label={playing ? "Stop animation" : "Play animation"}
                    title={playing ? "Stop animation" : "Play animation"}
                    onClick={() => setPlaying(!playing)}
                  >
                    {playing ? (
                      <Square size={16} fill="currentColor" />
                    ) : (
                      <Play size={18} fill="currentColor" />
                    )}
                  </button>
                  <span aria-live="polite">
                    Frame {index + 1} / {frames.length}
                  </span>
                  <div className="frameStrip" ref={strip}>
                    {Array.from({ length: frames.length }, (_, i) => i).map((n) => (
                      <button
                        key={n}
                        type="button"
                        className="plain square"
                        aria-pressed={index === n}
                        onClick={() => set({ ...current, index: n })}
                      >
                        {n + 1}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="frameActions">
                  <button
                    type="button"
                    aria-label="Duplicate frame"
                    className="soft"
                    onClick={() =>
                      apply({ ...current, frames: [...frames, page], index: frames.length })
                    }
                  >
                    <CopyPlus size={16} />
                    Duplicate
                  </button>
                  <button
                    type="button"
                    className="soft"
                    onClick={() =>
                      copyFrame({ pixels: [...page], width, height, name, number: index + 1 })
                    }
                  >
                    <Copy size={16} />
                    Copy frame
                  </button>
                  <button
                    type="button"
                    className="soft"
                    disabled={frames.length === 1}
                    aria-label="Remove frame"
                    onClick={() =>
                      apply({
                        ...current,
                        frames: frames.filter((_, i) => i !== index),
                        index: Math.max(0, index - 1),
                      })
                    }
                  >
                    <Trash2 size={16} />
                    Remove
                  </button>
                  {importImage}
                  <button
                    type="button"
                    className="soft pasteFrame"
                    disabled={!copied}
                    onClick={paste}
                    aria-label="Paste as new frame"
                  >
                    {copied ? <FramePreview frame={copied} /> : <ClipboardPaste size={18} />}
                    <span>
                      Paste as new frame
                      {copied && (
                        <small aria-live="polite">
                          Copied {copied.name} · frame {copied.number}
                        </small>
                      )}
                      {grow && (
                        <small>
                          Grows canvas to {grid.width} × {grid.height}
                        </small>
                      )}
                    </span>
                  </button>
                </div>
              </>
            )}
          </>
        )}
        {!live && (
          <button
            type="button"
            data-save-art
            onClick={() =>
              save(
                {
                  name: name.trim() || object.name,
                  pixels: frames[0] ?? blank(size),
                  pixelWidth: width,
                  pixelHeight: height,
                  hitbox: current.hitbox,
                  mask: current.mask,
                  frames: frames.slice(1),
                },
                !tile &&
                  frames === original.current &&
                  (current.hitbox !== object.hitbox || current.mask !== object.mask),
              )
            }
          >
            <Check />
            {tile ? "Save tile" : "Save artwork"}
          </button>
        )}
      </div>
    </div>
  );
}
