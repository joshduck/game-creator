import { catalogue, originals } from "../pack";
import { floorLayers } from "../pack/floors";
import { raster } from "../pack/ink";
import { blob, cat, flowers, grass, pine, rect, sprite, star, surface } from "../scene";
import { effectsOf } from "./behaviors";
import { diamond } from "./diamonds";
import { isFloor, type Layers, landscape, presets, type Scene } from "./landscape";
import {
  type Art,
  cell,
  type Definition,
  defaultTile,
  type Game,
  type Item,
  type Level,
  type Orientation,
  originalTile,
  type Tile,
  type tiles,
} from "./model";
import { iso, project, unproject } from "./projection";

const palette = {
  "#": "#4c334e",
  w: "#fff7d8",
  r: "#ee525f",
  o: "#ff9141",
  y: "#ffda51",
  p: "#ff91af",
  b: "#87462f",
  g: "#69cc7c",
  h: "#32836c",
  l: "#b7ec6f",
  a: "#6bddf1",
  v: "#7968dc",
  t: "#bd92ff",
};
function icon(pattern: string) {
  return sprite(pattern.split("/"), palette);
}
const images: Partial<Record<Art, HTMLCanvasElement>> = {
  Star: star,
  Flowers: flowers,
  Gem: icon(
    "..#######../.#aatattt#./#awaatattv#/###########/.#aavatvv#./..#avatv#.../...#vat#..../....#v#...../.....#......",
  ),
  Pine: surface(38, 54, (g) => {
    rect(g, "#875237", 15, 40, 8, 14);
    pine(g, 19, 5 + 44, 48, "#27614c", "#3b9c61");
  }),
  Bush: surface(30, 18, (g) => {
    for (const x of [8, 22, 15]) {
      blob(g, "#24714e", x, x === 15 ? 8 : 12, 8, 7);
      blob(g, "#65b63d", x, x === 15 ? 7 : 12, 7, 6);
      blob(g, "#a1d83a", x - 2, x === 15 ? 4 : 9, 4, 2);
    }
  }),
  Fence: icon(
    ".##....##./.oo....oo./##########/oyoyoyoyoy/##########/.oo....oo./##########/oyoyoyoyoy/##########/.oo....oo.",
  ),
  Button: icon(
    ".###########./#ttttttttttt#/#vvvvvwvvvvv#/#vvvvvwwvvvv#/#vvvvvwwwvvv#/#vvvvvwwvvvv#/#vvvvvwvvvvv#/#vvvvvvvvvvv#/.###########.",
  ),
  Text: icon(
    "###########/#wwwwwwwww#/#wwwwwwwww#/###.www.###/....www..../....www..../....www..../....www..../....www..../...#####.../...wwwww...",
  ),
};
const custom = new WeakMap<string[], HTMLCanvasElement>();
export function artwork(art: Art) {
  return originals[art] ?? catalogue[art]?.art;
}
export function frameCount(def: Definition) {
  const total = artFrames(def);
  return def.directional ? Math.ceil(total / 4) : total;
}
export function artFrames(def: Definition) {
  return def.pixels ? (def.frames?.length ?? 0) + 1 : (artwork(def.art)?.frames ?? 1);
}
export function frameDuration(def: Definition) {
  return def.pixels ? 9 : (artwork(def.art)?.speed ?? 1);
}
export function rawImage(def: Definition, tick = 0) {
  if (!def.pixels) {
    const builtIn = artwork(def.art);
    if (builtIn) return raster(builtIn, Math.floor(tick / builtIn.speed));
    return images[def.art] ?? cat;
  }
  const frame = Math.floor(tick / frameDuration(def)) % artFrames(def);
  const pixels = def.frames?.[frame - 1] ?? def.pixels;
  return pixelImage(pixels, def.pixelWidth ?? 24, def.pixelHeight ?? 24);
}
// Mirror in screen coordinates. Rotating swaps the mirror axes so each
// button acts on the picture the learner sees. Keep texels on whole pixels.
function orient(g: G, direction: Orientation) {
  g.scale(direction.flipX ? -1 : 1, direction.flipY ? -1 : 1);
  switch (direction.turns) {
    case 1:
      g.transform(0, 1, -1, 0, 0, 0);
      break;
    case 2:
      g.scale(-1, -1);
      break;
    case 3:
      g.transform(0, -1, 1, 0, 0, 0);
      break;
  }
}
const poses = new WeakMap<HTMLCanvasElement, Map<number, HTMLCanvasElement>>();
export function image(def: Definition, tick = 0, item?: Item) {
  const pose = item?.orientation ?? def.orientation;
  const direction = def.directional && pose ? { ...pose, turns: 0 } : pose;
  if (def.directional) {
    const face = (((Math.trunc(Number(item?.props.facing) || 0) + (pose?.turns ?? 0)) % 4) + 4) % 4;
    const frames = artFrames(def);
    const count = Math.max(1, Math.ceil((frames - face) / 4));
    const duration = frameDuration(def);
    tick = (face + 4 * (Math.floor(tick / duration) % count)) * duration;
  }
  const source = rawImage(def, tick);
  if (!direction) return source;
  const key = direction.turns + (direction.flipX ? 4 : 0) + (direction.flipY ? 8 : 0);
  if (!key) return source;
  const cached = poses.get(source) ?? new Map<number, HTMLCanvasElement>();
  const hit = cached.get(key);
  if (hit) return hit;
  const { width, height } = source;
  const odd = direction.turns % 2;
  const w = odd ? height : width,
    h = odd ? width : height;
  const turned = surface(w, h, (g) => {
    g.imageSmoothingEnabled = false;
    g.translate(w / 2, h / 2);
    orient(g, direction);
    g.drawImage(source, -width / 2, -height / 2);
  });
  cached.set(key, turned);
  poses.set(source, cached);
  return turned;
}
function pixelImage(pixels: string[], width: number, height: number) {
  const existing = custom.get(pixels);
  if (existing) return existing;
  const result = surface(width, height, (g) => {
    pixels.forEach((color, i) => {
      if (color) rect(g, color, i % width, Math.floor(i / width), 1, 1);
    });
  });
  custom.set(pixels, result);
  return result;
}
const blocks: Record<(typeof tiles)[number], HTMLCanvasElement> = {
  Grass: surface(16, 16, (g) => grass(g, 0, 0, 16, 16)),
  Rock: surface(16, 16, (g) => {
    rect(g, "#4b425b", 0, 0, 16, 16);
    for (const i of [0, 8])
      for (const j of [0, 8]) {
        rect(g, "#857e9d", i, j, 7, 7);
        rect(g, "#c9c0c1", i, j, 6, 1);
      }
  }),
  Wood: surface(16, 16, (g) => {
    rect(g, "#7e463d", 0, 0, 16, 16);
    for (const y of [0, 8]) {
      rect(g, "#d88845", 0, y, 16, 6);
      rect(g, "#ffd584", 0, y, 16, 2);
      rect(g, "#7e463d", 2, y + 3, 2, 2);
    }
  }),
  Cloud: surface(16, 16, (g) => {
    rect(g, "#aaa7da", 0, 5, 16, 8);
    rect(g, "#fffbf6", 0, 2, 16, 8);
    rect(g, "#fffbf6", 3, 0, 9, 4);
  }),
};
export function tileImage(game: Game, tile: Tile) {
  const pixels = game.tileTypes?.[tile]?.pixels;
  if (pixels) return pixelImage(pixels, 16, 16);
  if (originalTile(tile)) return blocks[tile];
  const draft = defaultTile(tile).pixels;
  return draft ? pixelImage(draft, 16, 16) : blocks.Grass;
}
type G = CanvasRenderingContext2D;
export function scenery(
  g: G,
  theme: Scene,
  cam: number,
  config?: Layers,
  objects?: Record<string, Definition>,
  top = 0,
) {
  const def = objects?.[config?.stamp ?? ""];
  landscape(
    g,
    config ?? (isFloor(theme) ? floorLayers(theme) : presets[theme]),
    cam,
    def ? image(def) : undefined,
    top,
  );
}
export function terrain(g: G, game: Game, level: Level, cam: number, top = 0, grid = false) {
  if (iso(level)) {
    // Visit just the intersecting diagonals, irrespective of the world size.
    const start = unproject(level, cam, top);
    const low = Math.floor((start.x + start.y) / 16) - 1;
    for (let row = Math.max(0, low); row <= low + 29; row++) {
      const first = Math.floor((cam - level.height + row * 16) / 32);
      for (let a = Math.max(0, first); a <= first + 13; a++) {
        const b = row - a;
        if (b < 0 || a * 16 >= level.width || b * 16 >= level.height) continue;
        const tile = level.ground[cell(a * 16, b * 16)];
        const p = project(level, a * 16, b * 16);
        const x = p.x - cam,
          y = p.y - top;
        if (tile) g.drawImage(diamond(tileImage(game, tile)), x - 16, y);
        if (grid) {
          g.fillStyle = tile ? "#1c254733" : "#e2ecfa70";
          for (let i = 0; i < 8; i++) {
            g.fillRect(x - 2 - i * 2, y + i, 2, 1);
            g.fillRect(x + i * 2, y + i, 2, 1);
          }
        }
      }
    }
    return;
  }

  g.save();
  g.translate(0, -top);
  for (let x = Math.floor(cam / 16) * 16; x < cam + 384; x += 16)
    for (let y = Math.floor(top / 16) * 16; y < top + 216; y += 16) {
      const tile = level.ground[cell(x, y)];
      if (!tile) continue;
      g.drawImage(tileImage(game, tile), x - cam, y);
      if (
        tile === "Grass" &&
        !game.tileTypes?.Grass?.pixels &&
        y > 0 &&
        level.ground[cell(x, y - 16)] === "Grass"
      ) {
        rect(g, "#a65248", x - cam, y, 16, 16);
        rect(g, "#b9614e", x - cam + 4, y + 3, 6, 4);
        rect(g, "#864251", x - cam + 11, y + 10, 3, 4);
      }
    }
  g.restore();
}
const size = (v: unknown, defaultSize: number, max: number) =>
  typeof v === "number" ? Math.min(max, Math.max(8, Math.round(v))) : defaultSize;
export function dimensions(def: Definition, item?: Item) {
  if (def.behavior === "Label" || def.behavior === "Button") {
    const w = size(item?.props.width ?? def.props.width, 104, 384);
    const h = size(item?.props.height ?? def.props.height, 28, 216);
    return ((item?.orientation ?? def.orientation)?.turns ?? 0) % 2 ? { w: h, h: w } : { w, h };
  }
  const img = image(def, 0, item);
  return { w: img.width, h: img.height };
}

export function paintItem(
  g: G,
  item: Item,
  def: Definition,
  cam: number,
  selected = false,
  tick = 0,
  flip = false,
  top = 0,
  animationTick = tick,
) {
  if (item.props.visible === false) return;
  const { w, h } = dimensions(def, item);
  const x = Math.round(item.x - (item.screen ? 0 : cam));
  const y = Math.round(item.y - (item.screen ? 0 : top));
  const scale =
    typeof item.props.scale === "number" ? Math.max(0.1, Math.min(8, item.props.scale)) : 1;
  if (y < 0 || y > 216 + h * scale) return;
  if (x < -w * scale || x > 384 + w * scale) return;
  g.save();
  g.translate(x, y);
  if (scale !== 1) g.scale(scale, scale);
  if (typeof item.props.opacity === "number")
    g.globalAlpha *= Math.max(0, Math.min(100, item.props.opacity)) / 100;
  const rotation = item.props.rotation;
  if (typeof rotation === "number" && rotation % 360) {
    g.translate(0, -h / 2);
    g.rotate(((rotation % 360) * Math.PI) / 180);
    g.translate(0, h / 2);
  }
  if (flip !== (item.props.flipped === true)) g.scale(-1, 1);
  const left = -Math.floor(w / 2);
  if (def.behavior === "Label" || def.behavior === "Button") {
    g.save();
    const direction = item.orientation ?? def.orientation;
    const rotated = (direction?.turns ?? 0) % 2;
    const width = rotated ? h : w,
      height = rotated ? w : h;
    g.translate(left + w / 2, -h / 2);
    if (direction) orient(g, direction);
    const btn = def.behavior === "Button";
    const color = (v: unknown, fallback: string) =>
      typeof v === "string" && /^#[0-9A-Fa-f]{6}$/.test(v) ? v : fallback;
    const fill = color(item.props.fill ?? def.props.fill, btn ? "#5635bd" : "");
    if (fill) {
      g.fillStyle = fill;
      g.beginPath();
      g.roundRect(-width / 2, -height / 2, width, height, btn ? 7 : 3);
      g.fill();
    }
    g.textAlign = "center";
    g.font = "800 " + size(item.props.size ?? def.props.size, 14, 56) + "px sans-serif";
    g.textBaseline = "middle";
    g.lineWidth = 3;
    g.strokeStyle = "#3f305d";
    const text = String(item.props.text ?? def.props.text ?? def.name);
    if (!fill) g.strokeText(text, 0, 0, width - 4);
    g.fillStyle = color(item.props.color ?? def.props.color, "#ffffff");
    g.fillText(text, 0, 0, width - 4);
    g.restore();
  } else {
    const bob =
      effectsOf(def).includes("Collect") || def.art === "Butterfly"
        ? Math.round(2 * Math.sin(tick / 12))
        : 0;
    g.drawImage(image(def, animationTick, item), left, -h + bob);
  }
  if (selected) {
    g.strokeStyle = "#fff";
    g.lineWidth = 2;
    g.strokeRect(left - 3, -h - 3, w + 6, h + 6);
    g.strokeStyle = "#7145e9";
    g.lineWidth = 1;
    g.strokeRect(left - 3.5, -h - 3.5, w + 7, h + 7);
    for (const dx of [left - 4, left + w + 3])
      for (const dy of [-h - 4, 3]) {
        rect(g, "#6a46d4", dx - 2, dy - 2, 5, 5);
        rect(g, "white", dx - 1, dy - 1, 3, 3);
      }
  }
  g.restore();
}
