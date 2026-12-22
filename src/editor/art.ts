import {
  blob,
  cat,
  flowers,
  grass,
  peaks,
  pine,
  rect,
  sky,
  sprite,
  star,
  surface,
  woods,
} from "../scene";
import {
  type Art,
  cell,
  type Definition,
  type Item,
  type Level,
  type Theme,
  type Tile,
} from "./model";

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
export const images: Record<Art, HTMLCanvasElement> = {
  Cat: cat,
  Star: star,
  Flowers: flowers,
  Slime: icon(
    ".....####..##.../....#llgg##l#.../....##gghhg#..../...##ggggg##..../..#llggggggg#.../.#lwggggggggg#../.#lgg#gggg#gg#../#gggg#gggg#ggg#./#ggppgg##ggppg#./#hgggggggggggh#./.##hhhhhhhhh##../...#########....",
  ),
  Heart: icon(
    ".###...###./#wrr#.#rrr#/#wprr#rrrr#/#rrrrrrrrr#/.#rrrrrrr#./..#rrrrr#../...#rrr#.../....#r#..../.....#.....",
  ),
  Door: icon(
    "....#####..../..##yoyoy##../.#yoyoyoyoy#./.#oy#####yo#./#yy#obobo#yy#/#oo#obobo#oo#/#yy#bbbbb#yy#/#oo#obobo#oo#/#yy#oboyo#yy#/#oo#obobo#oo#/#yy#obobo#yy#/#oo#bbbbb#oo#/#yy#obobo#yy#/#oo#obobo#oo#/#############",
  ),
  Fish: icon(
    "......####..../.....#aaaa##../##..#awwaaaa#./#a##aaaaaa#a#./.#aaaaaaaaaaa#/#a##avvvvvva#./##..##aaa###../......###.....",
  ),
  Spring: icon(
    ".##########./#wpprrrrrrr#/############/..#awwwwa#../...######.../..#awwwwa#../...######.../.#vvvvvvvv#./.##########.",
  ),
  Flag: icon(
    ".##........./#yy#......../.###########/.#w#rwwwrr#./.#w#rrwrr#../.#w#rrrrrr#./.#w#########/.#w#......../.#w#......../.#w#......../.#w#......../.#w#......../.#w#......../.#w#......../.###........",
  ),
  Bee: icon(
    "...##.##.../..#wa#aw#../..#wa#aw#../..#######../.#yy#yyyy#./##yy#yw#yy#/.#yy#yyoyy#/..#######..",
  ),
  Gem: icon(
    "..#######../.#aatattt#./#awaatattv#/###########/.#aavatvv#./..#avatv#.../...#vat#..../....#v#...../.....#......",
  ),
  Pine: surface(38, 54, (g) => {
    rect(g, "#875237", 15, 40, 8, 14);
    pine(g, 19, 5 + 44, 48, "#27614c", "#3b9c61");
  }),
  Mushroom: icon(
    "....#####..../...#rrwrr#.../..#rwwwrrr#../.#rrrwrrwwr#./.#wwrrrrrrr#./#rwwrrrwrrrr#/#############/....#www#..../....#wyw#..../....#####....",
  ),
  Bush: surface(30, 18, (g) => {
    for (const x of [8, 22, 15]) {
      blob(g, "#24714e", x, x === 15 ? 8 : 12, 8, 7);
      blob(g, "#65b63d", x, x === 15 ? 7 : 12, 7, 6);
      blob(g, "#a1d83a", x - 2, x === 15 ? 4 : 9, 4, 2);
    }
  }),
  Butterfly: icon("##......##/#t#....#t#/#pt#..#tp#/#ppt##tpp#/.###bb###./.#pt##tp#./..##..##.."),
  Fence: icon(
    ".##....##./.oo....oo./##########/oyoyoyoyoy/##########/.oo....oo./##########/oyoyoyoyoy/##########/.oo....oo.",
  ),
  Box: icon(
    "###########/#yyyyyyyyy#/#yoooooooy#/#yboooooby#/#yoboooboy#/#yoobobooy#/#yoooboooy#/#yoobobooy#/#yoboooboy#/#yboooooby#/#yyyyyyyyy#/###########",
  ),
  Button: icon(
    ".###########./#ttttttttttt#/#vvvvvwvvvvv#/#vvvvvwwvvvv#/#vvvvvwwwvvv#/#vvvvvwwvvvv#/#vvvvvwvvvvv#/#vvvvvvvvvvv#/.###########.",
  ),
  Text: icon(
    "###########/#wwwwwwwww#/#wwwwwwwww#/###.www.###/....www..../....www..../....www..../....www..../....www..../...#####.../...wwwww...",
  ),
};
const custom = new WeakMap<string[], HTMLCanvasElement>();
const blink = surface(24, 20, (g) => {
  g.drawImage(cat, 0, 0);
  for (const x of [13, 20]) {
    rect(g, "#fca048", x, 7, 2, 1);
    rect(g, "#542f41", x - 1, 8, 3, 1);
  }
});
const flap = surface(10, 7, (g) => g.drawImage(images.Butterfly, 3, 0, 5, 7));
export function image(def: Definition, tick = 0) {
  if (!def.pixels) {
    if (def.art === "Cat" && tick % 211 > 201) return blink;
    if (def.art === "Butterfly" && tick % 16 > 7) return flap;
    return images[def.art];
  }
  const frame = Math.floor(tick / 9) % ((def.frames?.length ?? 0) + 1);
  const pixels = def.frames?.[frame - 1] ?? def.pixels;
  const existing = custom.get(pixels);
  if (existing) return existing;
  const result = surface(24, 24, (g) => {
    pixels.forEach((color, i) => {
      if (color) rect(g, color, i % 24, Math.floor(i / 24), 1, 1);
    });
  });
  custom.set(pixels, result);
  return result;
}
export const blocks: Record<Tile, HTMLCanvasElement> = {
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
const layers = [sky(), peaks(), woods()];
type G = CanvasRenderingContext2D;
export function scenery(g: G, theme: Theme, cam: number) {
  for (const [n, layer] of layers.entries()) {
    if (theme === "Sky" && n > 0) break;
    const shift = Math.round(cam * ([0, 0.08, 0.35][n] ?? 0)) % 384;
    for (const x of [-shift, 384 - shift]) g.drawImage(layer, x, 0);
  }
  rect(g, "#79babb", 0, 180, 384, 36);
  if (theme === "Sunset") rect(g, "#ff65494f", 0, 0, 384, 216);
  if (theme === "Twilight") {
    rect(g, "#38157896", 0, 0, 384, 216);
    for (let i = 0; i < 22; i++) rect(g, "#fffbbf", (i * 71) % 384, (i * 29) % 81, 1, 1);
  }
}
export function terrain(g: G, level: Level, cam: number) {
  for (let x = Math.floor(cam / 16) * 16; x < cam + 384; x += 16)
    for (let y = 0; y < 216; y += 16) {
      const tile = level.ground[cell(x, y)];
      if (!tile) continue;
      g.drawImage(blocks[tile], x - cam, y);
      if (tile === "Grass" && y > 0 && level.ground[cell(x, y - 16)] === "Grass") {
        rect(g, "#a65248", x - cam, y, 16, 16);
        rect(g, "#b9614e", x - cam + 4, y + 3, 6, 4);
        rect(g, "#864251", x - cam + 11, y + 10, 3, 4);
      }
    }
}
export function dimensions(def: Definition) {
  const scale = def.pixels
    ? 1
    : ((
        {
          Door: 2,
          Flag: 2,
          Slime: 1.5,
          Bee: 1.5,
          Mushroom: 1.5,
          Box: 2,
          Heart: 1.5,
          Fish: 1.5,
          Spring: 1.5,
          Butterfly: 1.5,
        } as Partial<Record<Art, number>>
      )[def.art] ?? 1);
  const img = image(def);
  return def.behavior === "Button" || def.behavior === "Label"
    ? { w: 104, h: 28 }
    : { w: Math.round(img.width * scale), h: Math.round(img.height * scale) };
}

export function paintItem(
  g: G,
  item: Item,
  def: Definition,
  cam: number,
  selected = false,
  tick = 0,
  flip = false,
) {
  const { w, h } = dimensions(def);
  const x = Math.round(item.x - (item.screen ? 0 : cam));
  const y = Math.round(item.y);
  if (x < -w || x > 384 + w) return;
  g.save();
  g.translate(x, y);
  if (flip) g.scale(-1, 1);
  const left = -Math.floor(w / 2);
  if (def.behavior === "Label" || def.behavior === "Button") {
    const btn = def.behavior === "Button";
    if (btn) {
      g.fillStyle = "#5635bd";
      g.beginPath();
      g.roundRect(left, -h, w, h, 7);
      g.fill();
    }
    g.textAlign = "center";
    g.font = "900 14px sans-serif";
    g.lineWidth = 3;
    g.strokeStyle = "#3f305d";
    const text = String(item.props.text ?? def.props.text ?? def.name);
    if (!btn) g.strokeText(text, 0, -9, 100);
    g.fillStyle = "white";
    g.fillText(text, 0, -9, 100);
  } else {
    const bob =
      def.behavior === "Collect" || def.art === "Butterfly"
        ? Math.round(2 * Math.sin(tick / 12))
        : 0;
    g.drawImage(image(def, tick), left, -h + bob, w, h);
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
