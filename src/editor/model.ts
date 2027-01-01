import { z } from "zod";
import { catalogue, packIds } from "../pack";
import { floorLayers, floors } from "../pack/floors";
import { isoTiles } from "../pack/isotiles";
import { scenePack } from "../pack/scenes";
import { tilePack } from "../pack/tiles";
import { firstFrame, keyFrames, tapFrames } from "./frameScripts";
import { cell, decodeCell, freeTileBase, stamp } from "./grid";
import { distant, nearby, skies } from "./landscape";
import { base, valid } from "./quad";

export const behaviors = [
  "Player",
  "Explorer",
  "Patrol",
  "Drift",
  "Walk towards player",
  "Fly towards player",
  "Collect",
  "Hazard",
  "Exit",
  "Bounce",
  "Checkpoint",
  "Button",
  "Label",
  "Still",
] as const;
export const effects = ["Hazard", "Stomp", "Bounce", "Collect", "Checkpoint", "Exit"] as const;
export type Effect = (typeof effects)[number];
export const themes = [
  "Meadow",
  "Sunset",
  "Twilight",
  "Sky",
  "Outpost",
  "Tundra",
  "Badlands",
  "Harbour",
  ...(Object.keys(scenePack) as (keyof typeof scenePack)[]),
] as const;
export const tiles = ["Grass", "Rock", "Wood", "Cloud"] as const;
export const artNames = [
  "Cat",
  "Star",
  "Slime",
  "Door",
  "Heart",
  "Fish",
  "Spring",
  "Flag",
  "Bee",
  "Gem",
  "Button",
  "Text",
  "Flowers",
  "Pine",
  "Butterfly",
  "Mushroom",
  "Bush",
  "Fence",
  "Box",
  ...packIds,
] as const;
const id = z
  .string()
  .regex(/^[a-zA-Z0-9_-]{1,80}$/)
  .refine((k) => !Object.hasOwn(Object.prototype, k));
const props = z.record(
  z
    .string()
    .regex(/^[a-zA-Z][a-zA-Z0-9_]*$/)
    .refine((k) => !Object.hasOwn(Object.prototype, k)),
  z.union([z.boolean(), z.number(), z.string().max(4096)]),
);
const propertyOptions = z.object({
  kind: z
    .enum(["colour", "level", "instance", "object", "list", "dictionary", "reference"])
    .optional(),
  label: z.string().max(32).optional(),
  change: z.enum(["damage", "reward"]).optional(),
});
const scope = z.object({
  id,
  name: z.string().max(80),
  props,
  code: z.string().max(100000),
  propertySettings: z.record(id, propertyOptions).optional(),
});
const corner = z.tuple([z.number().min(0).max(128), z.number().min(0).max(128)]);
const picture = z
  .array(z.string().regex(/^(#[0-9a-fA-F]{6})?$/))
  .min(1)
  .max(128 * 128);
const tileId = z.union([z.enum(tiles), z.templateLiteral(["tile-", z.uuid()])]);
const tileType = z.object({
  name: z.string().min(1).max(64),
  collision: z.enum(["wall", "platform", "scenery"]),
  pixels: z.union([picture.length(256), picture.length(512)]).optional(),
});
const contactChoices = ["Auto", "Reward", "Bounce", "Hurt", "Ignore", "Script"] as const;
// Keep in sync with the native studio_drift rule numbers.
export const edgeRules = ["Bounce", "Wrap", "Disappear", "Stop"] as const;
const orientation = z.object({
  turns: z.int().min(0).max(3),
  flipX: z.boolean(),
  flipY: z.boolean(),
});
export type Orientation = z.infer<typeof orientation>;
export const extras = [
  "Slide around obstacles",
  "Follow",
  "Shoot",
  "Jump",
  "Carry",
  "Face",
  "Spin",
  "Broadcast",
  "Navigate",
] as const;
export type Extra = (typeof extras)[number];
const definition = scope.extend({
  instanceCode: z.boolean().optional(),
  pythonRules: z.boolean().optional(),
  helpers: z.partialRecord(z.enum(extras), props).optional(),
  mask: z
    .array(z.string().regex(/^[01]{1,128}$/))
    .min(1)
    .max(128)
    .optional(),
  hitbox: z.tuple([corner, corner, corner, corner]).refine(valid).optional(),
  footWidth: z.number().min(0.25).max(12).optional(),
  footDepth: z.number().min(0.25).max(12).optional(),
  directional: z.boolean().optional(),
  layer: z.enum(["Ground", "World", "Foreground"]).optional(),
  solid: z.boolean().optional(),
  gravity: z.boolean().optional(),
  scriptedRole: z.boolean().optional(),
  assignsPlayer: z.boolean().optional(),
  scriptedEdges: z.boolean().optional(),
  orientation: orientation.optional(),
  edgeRule: z.enum(edgeRules).optional(),
  patrolMode: z.enum(["Side to side", "Up and down", "All directions"]).optional(),
  inGame: z.boolean().optional(),
  contact: z.enum(contactChoices).optional(),
  reward: z.number().optional(),
  behavior: z.union([z.enum(behaviors), z.literal("Decoration").transform(() => "Still" as const)]),
  effects: z.array(z.enum(effects)).max(effects.length).optional(),
  art: z.enum(artNames),
  pixels: picture.optional(),
  pixelWidth: z.int().min(1).max(128).optional(),
  pixelHeight: z.int().min(1).max(128).optional(),
  frames: z.array(picture).optional(),
});
const placement = z.object({
  stack: z.int().optional(),
  script: scope.shape.code.optional(),
  name: z.string().max(80).optional(),
  orientation: orientation.optional(),
  id,
  object: id,
  number: z.int().positive().max(1000000000).optional(),
  // Earlier inspectors allowed decimals that the old integer reader rejected.
  // Recover them on the pixel grid, retaining the original save until an edit.
  x: z.number().min(0).max(10000000).transform(Math.round),
  y: z.number().min(0).max(10000000).transform(Math.round),
  props,
  screen: z.boolean(),
});
const level = scope.extend({
  grid: z.enum(["Square", "Diamond"]).optional(),
  drawingOrder: z.enum(["Manual", "Automatic"]).optional(),
  // Preserve the opening view of converted maps without a player to follow.
  cameraCentre: z.object({ x: z.number(), y: z.number() }).optional(),
  // Read only while upgrading old saves.
  perspective: z.enum(["2D", "Platform", "Top down", "Isometric"]).optional(),
  gridMovement: z.boolean().optional(),
  snap: z.union([z.literal(0), z.literal(8), z.literal(16)]).optional(),
  controller: id.optional(),
  noPlayer: z.boolean().optional(),
  theme: z.enum(themes),
  backdrop: z
    .object({
      sky: z.enum(skies),
      floor: z.enum(floors).optional(),
      far: z.enum(distant),
      near: z.enum(nearby),
      stamp: id.optional(),
      base: z.int().min(48).max(216).optional(),
      spacing: z.int().min(32).max(384).optional(),
      size: z.int().min(1).max(4).optional(),
      speed: z.int().min(0).max(100).optional(),
    })
    .optional(),
  width: z.int().min(384).max(10000000),
  height: z.int().min(216).max(10000000).default(216),
  items: z.array(placement),
  otherGround: z.record(z.string().regex(/^\d+$/), tileId).optional(),
  ground: z.record(z.string().regex(/^\d+$/), tileId),
  paintOrder: z.record(z.string(), z.int().nonnegative()).optional(),
  paintSerial: z.int().nonnegative().optional(),
  freeTiles: z
    .record(
      z.string(),
      z.object({ x: z.int(), y: z.int(), width: z.union([z.literal(16), z.literal(32)]) }),
    )
    .optional(),
});
const legacyCounter = z.object({
  property: id,
  icon: z.string().max(12),
  hidden: z.boolean().optional(),
});
const legacyRules = z.object({
  damage: legacyCounter.optional(),
  reward: legacyCounter.optional(),
});
export const manifest = scope.extend({
  version: z.literal(1),
  scriptVersion: z
    .union([z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(6)])
    .optional(),
  objects: z.record(id, definition),
  tileTypes: z.partialRecord(tileId, tileType).optional(),
  levels: z.array(level).min(1),
  entry: id,
  controls: z
    .object({
      moveRight: z.boolean().optional(),
      large: z.boolean().optional(),
      hideHearts: z.boolean().optional(),
      hideScore: z.boolean().optional(),
    })
    .optional(),
});
export type Game = z.infer<typeof manifest>;
export type Item = z.infer<typeof placement>;
export type Level = z.infer<typeof level>;
export type Definition = z.infer<typeof definition>;
export type Art = Definition["art"];
export type Props = Item["props"];
export type Behavior = Definition["behavior"];
export type Tile = z.infer<typeof tileId>;
export type TileType = z.infer<typeof tileType>;
export function originalTile(id: Tile): id is (typeof tiles)[number] {
  return !id.startsWith("tile-");
}
export function builtinTile(id: Tile) {
  return originalTile(id) || tilePack.has(id) || isoTiles.has(id);
}
export function paletteTiles(game: Game, isometric = false): Tile[] {
  const custom = (Object.keys(game.tileTypes ?? {}) as Tile[]).filter(
    (id) => !builtinTile(id) && (game.tileTypes?.[id]?.pixels?.length === 512) === isometric,
  );
  if (isometric) return [...custom, ...isoTiles.keys()];
  return [...custom, ...tiles, ...tilePack.keys()];
}
export function namedTiles(game: Game) {
  const types = [...paletteTiles(game), ...paletteTiles(game, true)];
  const names = new Map<string, Tile>();
  for (const id of types) {
    const d = tileSettings(game, id);
    const name = d.name;
    const suffix = d.pixels?.length === 512 ? "Diamond" : "Square";
    let title = names.has(name) ? name + " (" + suffix + ")" : name;
    for (let n = 2; names.has(title); n++) title = name + " (" + suffix + " " + n + ")";
    names.set(title, id);
  }
  return names;
}
export function defaultTile(id: Tile): TileType {
  if (!originalTile(id)) {
    const design = tilePack.get(id) ?? isoTiles.get(id);
    if (design) return design;
  }
  return { name: id, collision: id === "Rock" ? "wall" : "platform" };
}
export function tileSettings(game: Game, id: Tile): TileType {
  return game.tileTypes?.[id] ?? defaultTile(id);
}
// Save a pack tile once, in the same undo step as its first placement.
// Earlier editions will see a normal custom tile with all 256 pixels.
export function includeTile(game: Game, id: Tile) {
  if (originalTile(id) || game.tileTypes?.[id]) return;
  const design = tilePack.get(id) ?? isoTiles.get(id);
  if (design) {
    game.tileTypes ??= {};
    game.tileTypes[id] = design;
  }
}
export type Theme = Level["theme"];
export type Scope = Pick<Game, "name" | "code" | "props" | "id" | "propertySettings">;
export type PropertyOptions = z.infer<typeof propertyOptions>;
export function linkedProperty(scope: Scope, change: "damage" | "reward") {
  return Object.entries(scope.propertySettings ?? {}).find(
    ([, settings]) => settings.change === change,
  )?.[0];
}
// New projects resolve conventions on the play copy. Older versions opt in
// only for a newly created property, leaving saved labels and game rules alone.
export function applyPropertyConventions(game: Game, added?: string) {
  if ((game.scriptVersion ?? 1) < 5 && !added) return;
  for (const [name, label, change] of [
    ["stars", "★", "reward"],
    ["shields", "Shields", "damage"],
  ] as const) {
    if (added && name !== added) continue;
    if (typeof game.props[name] !== "number" || linkedProperty(game, change)) continue;
    game.propertySettings ??= {};
    game.propertySettings[name] = { label, change };
  }
}

export const uid = () => crypto.randomUUID();
export { cell, decodeCell } from "./grid";
export function emptyLevel(name: string): Level {
  return {
    id: uid(),
    name,
    props: {},
    code: "",
    theme: "Meadow",
    width: 384,
    height: 216,
    items: [],
    ground: {},
  };
}
// Display numbers are local to a level. Script names and permanent IDs never change.
// Callers can reuse this set until a level changes. In particular, moving the
// Python cursor or editing a type should never walk every instance again.
export function placedTypes(levels: Level[]) {
  const ids = new Set<string>();
  for (const level of levels) for (const item of level.items) ids.add(item.object);
  return ids;
}

export function copyName(item: Item, def: Definition) {
  return item.name ?? def.name + " " + (item.number ?? 1);
}

export function nextNumber(level: Level, object: string) {
  return (
    1 + level.items.reduce((n, i) => (i.object === object ? Math.max(n, i.number ?? 0) : n), 0)
  );
}

// Reserve existing numbers before assigning missing ones in older projects.
export function numberItems(level: Level) {
  const last = new Map<string, number>();
  const used = new Set<string>();
  for (const i of level.items) {
    const key = i.object + ":" + i.number;
    if (!i.number || used.has(key)) {
      i.number = undefined;
      continue;
    }
    used.add(key);
    last.set(i.object, Math.max(last.get(i.object) ?? 0, i.number));
  }
  for (const i of level.items) {
    if (i.number) continue;
    i.number = (last.get(i.object) ?? 0) + 1;
    last.set(i.object, i.number);
  }
  return last;
}

export function createItem(object: string, x: number, y: number, screen = false): Item {
  return { id: uid(), object, x, y, screen, props: {} };
}

const defaults: Partial<Record<Art, [Behavior, Props]>> = {
  Cat: ["Player", { speed: 120, jump_strength: 330, persistent: false }],
  Star: ["Collect", { points: 1 }],
  Slime: ["Patrol", { speed: 28, range: 30 }],
  Door: ["Exit", { target: "Next" }],
  Heart: ["Collect", { healing: 1 }],
  Fish: ["Collect", { points: 5 }],
  Spring: ["Bounce", { power: 455 }],
  Flag: ["Checkpoint", {}],
  Bee: ["Hazard", {}],
  Gem: ["Collect", { points: 10 }],
  Button: ["Button", { text: "Play", width: 104, height: 28 }],
  Text: ["Label", { text: "Hello!", width: 104, height: 28, size: 14, fill: "", color: "#ffffff" }],
  Box: ["Still", {}],
};

function addPack(objects: Game["objects"], taken = new Set<string>()) {
  if (
    !objects.LevelButton &&
    !taken.has("LevelButton") &&
    !Object.values(objects).some((d) => d.name === "Level Button")
  ) {
    objects.LevelButton = {
      id: "LevelButton",
      name: "Level Button",
      art: "Button",
      behavior: "Button",
      scriptedRole: true,
      pythonRules: true,
      helpers: { Navigate: { owns_target: true } },
      props: { text: "Play", target: "Next", width: 104, height: 28 },
      code: "",
    };
  }
  for (const id of packIds) {
    const entry = catalogue[id];
    if (entry && !objects[id] && !taken.has(id))
      objects[id] = {
        id,
        art: id,
        name: id.replace(/([a-z])([A-Z])/g, "$1 $2"),
        behavior: entry.behavior === "Decoration" ? "Still" : entry.behavior,
        code: "",
        props: { ...entry.props },
        ...(entry.hitbox ? { hitbox: entry.hitbox, solid: entry.solid } : {}),

        ...(entry.layer ? { layer: entry.layer } : {}),
      };
  }
}

export function fresh(starter: boolean): Game {
  const level = emptyLevel(starter ? "Sunny Meadow" : "Level 1");
  const objects: Game["objects"] = {};
  for (const art of artNames) {
    if (catalogue[art]) continue;
    const [behavior, props] = defaults[art] ?? ["Still", {}];
    objects[art] = { id: art, name: art, art, behavior, props: { ...props }, code: "" };
  }
  addPack(objects);
  if (objects.Button) {
    objects.Button.scriptedRole = true;
    objects.Button.inGame = true;
  }
  if (objects.LevelButton) objects.LevelButton.inGame = true;
  if (objects.Text) objects.Text.inGame = true;
  const game: Game = {
    version: 1,
    scriptVersion: 6,
    id: uid(),
    name: starter ? "Cozy Cats" : "My game",
    props: {},
    propertySettings: {},
    code: "",
    objects,
    levels: [level],
    entry: level.id,
  };
  if (starter) {
    catProperties(game);
    for (let i = 0; i < 24; i++) for (let j = 11; j <= 13; j++) level.ground[i * 16 + j] = "Grass";
    for (const [x, y] of [
      [6, 9],
      [11, 7],
      [16, 9],
    ] as const)
      for (let i = 0; i < 4; i++) level.ground[(x + i) * 16 + y] = "Grass";
    for (const [obj, x, y] of [
      ["Pine", 22, 176],
      ["Flowers", 78, 176],
      ["Mushroom", 321, 176],
      ["Bush", 376, 176],
      ["Cat", 48, 176],
      ["Slime", 218, 176],
      ["Door", 350, 176],
      ["Star", 112, 133],
      ["Star", 142, 133],
      ["Star", 191, 101],
      ["Star", 222, 101],
      ["Star", 270, 133],
      ["Star", 302, 133],
      ["Butterfly", 64, 108],
    ] as const)
      level.items.push(createItem(obj, x, y));

    level.items.push(createItem("Star", 86, 171));
    if (objects.Bunny) {
      objects.Bunny.behavior = "Still";
      objects.Bunny.code =
        'def on_touch(self, other):\n    if other is player:\n        game.stars += 5\n        play_sound("win")\n        self.destroy()';
      level.items.push(createItem("Bunny", 148, 176));
    }
    const second = emptyLevel("Sunset Grove");
    const third = emptyLevel("Moonlit Pass");
    second.theme = "Sunset";
    third.theme = "Twilight";
    second.height = 432;
    second.width = 768;
    second.items.push(createItem("Cat", 40, 384), createItem("Door", 737, 144));
    // Six terraces. Springs carry the player up even with just Right held.
    for (let n = 0; n < 6; n++) {
      const x = n * 128,
        y = 384 - n * 48;
      for (let col = x; col < x + 128; col += 16) {
        for (let row = y; row < second.height; row += 16) second.ground[cell(col, row)] = "Grass";
      }
      second.items.push(
        createItem(n % 2 ? "Flowers" : "Pine", x + 17, y),
        createItem("Fish", x + (n === 0 ? 66 : 50), y - (n === 0 ? 14 : 7)),
      );
      if (n === 3) second.items.push(createItem("Flag", x + 44, y));
      if (n === 5) continue;
      const spring = createItem("Spring", x + 85, y);
      spring.props.power = 380;
      second.items.push(
        spring,
        createItem("Gem", x + 120, y - 65),
        createItem("Butterfly", x + 72, y - 91),
      );
    }
    {
      const l = third;
      l.width = 1152;
      for (let i = 0; i < l.width / 16; i++) {
        if (i % 24 === 17) continue;
        for (let row = 11; row < 14; row++) l.ground[16 * i + row] = "Wood";
      }
      for (let offset = 0; offset < l.width; offset += 384) {
        for (let i = 0; i < 4; i++) l.ground[(offset / 16 + 8 + i) * 16 + 8] = "Cloud";
        for (const [art, x, y] of [
          ["Pine", 14, 176],
          ["Flowers", 70, 176],
          ["Fish", 85, 166],
          ["Spring", 110, 176],
          ["Gem", 158, 112],
          ["Heart", 191, 159],
          ["Slime", 227, 176],
          ["Bee", 280, 119],
          ["Mushroom", 330, 176],
        ] as const)
          l.items.push(createItem(art, x + offset, y));
        if (offset > 0) l.items.push(createItem("Flag", offset + 30, 176));
      }
      l.items.push(createItem("Cat", 40, 176), createItem("Door", l.width - 24, 176));
    }
    function menu(name: string, title: string, caption: string) {
      const l = emptyLevel(name);
      const text = createItem("Text", 192, 77, true);
      text.props.text = title;
      const button = createItem("LevelButton", 192, 139, true);
      button.props = { text: caption, target: level.id };
      l.items.push(
        text,
        button,
        createItem("Mascot", 192, 173),
        createItem("Star", 114, 122),
        createItem("Star", 270, 122),
      );

      return l;
    }
    objects.Mascot = {
      id: "Mascot",
      name: "Kitten",
      art: "Cat",
      behavior: "Still",
      props: {},
      code: "",
    };
    const title = menu("Title screen", "Cozy Cats", "Start");
    const play = title.items.find((i) => i.object === "LevelButton")!;
    play.props.text = "Go to Level 1";
    const another = createItem("LevelButton", 192, 177, true);
    another.props = { text: "Go to Level 2", target: second.id };
    title.items.push(another);
    const mascot = title.items.find((i) => i.object === "Mascot")!;
    mascot.x = 76;
    const win = menu("Victory", "You did it!", "Play again");
    win.theme = "Sunset";
    game.entry = title.id;
    game.levels.unshift(title);
    game.levels.push(second, third, win);
  }
  return game;
}

function catProperties(game: Game) {
  if ((game.scriptVersion ?? 1) >= 5) {
    game.props.stars = 0;
    game.props.shields = 3;
    return;
  }
  game.props.score ??= 0;
  game.propertySettings = {
    score: { label: game.controls?.hideScore ? undefined : "★", change: "reward" },
  };
  for (const obj of Object.values(game.objects)) {
    if (obj.behavior !== "Player" && obj.behavior !== "Explorer") continue;
    obj.props.hearts ??= 3;
    obj.propertySettings = {
      hearts: { label: game.controls?.hideHearts ? undefined : "♥", change: "damage" },
    };
  }
}
export class NewerProject extends Error {
  constructor() {
    super(
      "This game needs a newer Game Studio. Keep the original and update the app before opening it.",
    );
  }
}

// Keep optional additions from newer builds of the same file format. Never
// replace a field the schema has already validated or revive retired fields.
function additions(from: object, to: object, retired?: string) {
  for (const [key, value] of Object.entries(from)) {
    if (key === retired || key in to || key === "prototype" || value === undefined) continue;
    Object.defineProperty(to, key, {
      value: z.json().parse(value),
      writable: true,
      enumerable: true,
      configurable: true,
    });
  }
}
function retainAdditions(source: Game, game: Game) {
  additions(source, game, "rules");
  if (source.controls && game.controls) additions(source.controls, game.controls);
  for (const [key, d] of Object.entries(game.objects)) {
    const previous = source.objects[key];
    if (!previous) continue;
    additions(previous, d);
    if (previous.orientation && d.orientation) additions(previous.orientation, d.orientation);
  }
  for (const [key, tile] of Object.entries(game.tileTypes ?? {})) {
    const original = source.tileTypes?.[key as Tile];
    if (original && tile) additions(original, tile);
  }
  game.levels.forEach((level, index) => {
    const old = source.levels[index];
    if (!old) return;
    additions(old, level, "music");
    if (old.backdrop && level.backdrop) additions(old.backdrop, level.backdrop);
    level.items.forEach((item, i) => {
      const saved = old.items[i];
      if (!saved) return;
      additions(saved, item);
      if (saved.orientation && item.orientation) additions(saved.orientation, item.orientation);
    });
  });
}
export function parseProject(input: unknown, script?: (id: string) => string | undefined) {
  if (input && typeof input === "object") {
    if (
      ("version" in input && typeof input.version === "number" && input.version > 1) ||
      ("scriptVersion" in input &&
        typeof input.scriptVersion === "number" &&
        input.scriptVersion > 6)
    )
      throw new NewerProject();
  }
  const game = manifest.parse(input);
  retainAdditions(input as Game, game);
  for (const l of game.levels)
    for (const item of l.items) {
      const d = game.objects[item.object];
      if (d && item.script?.trim() && d.instanceCode === undefined) d.instanceCode = true;
    }
  // Restore the separate .py files before recognizing old sample scripts.
  if (script)
    for (const owner of [game, ...game.levels, ...Object.values(game.objects)]) {
      const source = script(owner.id);
      if (source !== undefined) owner.code = scope.shape.code.parse(source);
    }
  // Import the first flat-isometric prototype once. Keep user scripts intact.
  for (const d of Object.values(game.objects)) {
    const art = catalogue[d.art]?.art;
    if (!d.mask && !d.hitbox && (d.footWidth || d.footDepth)) {
      d.hitbox = base(
        d.pixelWidth ?? art?.width ?? 24,
        d.pixelHeight ?? art?.height ?? 24,
        d.footWidth ?? 1,
        d.footDepth ?? 1,
      );
    }
    delete d.footWidth;
    delete d.footDepth;
    if (d.directional) {
      if (
        d.code ===
        `def on_tap(self):
    self.facing += 1
    if self.facing == 4:
        self.facing = 0`
      ) {
        d.code = tapFrames;
        delete d.props.facing;
      } else if (!d.code && game.levels.some((l) => l.items.some((i) => i.object === d.id)))
        d.code = d.behavior === "Explorer" ? keyFrames : firstFrame;
      else if (
        d.code ===
        `def on_tap(self):
    show_message("Bring three crystals to the red cottage.")`
      )
        d.code = firstFrame + "\n\n" + d.code;
      delete d.directional;
    }
  }
  for (const l of [...game.levels]) {
    const alternate = l.otherGround;
    delete l.otherGround;
    if (alternate && Object.keys(alternate).length) {
      const copy = duplicateLevel(game, l);
      copy.name =
        l.name.slice(0, 62) + (l.perspective === "Isometric" ? " (square map)" : " (diamond map)");
      copy.perspective = l.perspective === "Isometric" ? "2D" : "Isometric";
      copy.ground = alternate;
      game.levels.push(copy);
    }
  }
  for (const l of game.levels) {
    const oldDiamond = l.perspective === "Isometric";
    delete l.perspective;
    delete l.gridMovement;
    delete l.snap;
    if (!oldDiamond) continue;
    const height = Math.ceil(l.height / 32) * 32;
    const span = l.width + height;
    if (span > 10_000_000)
      throw Error("This map is too wide to convert. Keep the original project.");
    l.width = span;
    l.height = Math.ceil(span / 2) + 64;
    l.cameraCentre = { x: l.width / 2, y: l.height / 2 };
    l.grid = "Diamond";
    l.drawingOrder = "Automatic";
    for (const i of l.items) {
      if (i.screen) continue;
      const { x, y } = i;
      i.x = height + x - y;
      i.y = 48 + Math.round((x + y) / 2);
    }
    const old = l.ground;
    l.ground = {};
    for (const [key, id] of Object.entries(old)) {
      const { col, row } = decodeCell(Number(key));
      l.ground[stamp(height + (col - row) * 16, 48 + (col + row) * 8)] = id;
    }
    const remap = new Map<Tile, Tile>();
    for (const [key, id] of Object.entries(l.ground)) {
      const tile = tileSettings(game, id);
      if (tile.pixels?.length === 512) continue;
      if (!originalTile(id) && !game.tileTypes?.[id]) throw Error("Unknown map tile");
      let next = remap.get(id);
      if (!next) {
        const original = defaultTile(id);
        const match =
          original.name === "Grass"
            ? "Lawn"
            : original.name === "Wood"
              ? "Boards"
              : original.name === "Cloud"
                ? "Snow"
                : original.name;
        const pair = Array.from(isoTiles).find(([, t]) => t.name === match);
        if (
          pair &&
          tile.name === original.name &&
          tile.collision === original.collision &&
          JSON.stringify(tile.pixels) === JSON.stringify(original.pixels)
        ) {
          next = pair[0];
          includeTile(game, next);
        } else {
          // Centre legacy custom pixels unchanged, never warp or resample artwork.
          const pixels = !tile.pixels && pair ? [...pair[1].pixels] : Array<string>(512).fill("");
          tile.pixels?.forEach((color, n) => {
            pixels[32 * Math.floor(n / 16) + 8 + (n % 16)] = color;
          });
          next = `tile-${uid()}`;
          game.tileTypes ??= {};
          game.tileTypes[next] = { ...tile, pixels };
        }
        remap.set(id, next);
      }
      l.ground[key] = next;
    }
  }

  // Older saves stored the display label and automatic changes separately.
  if (!game.propertySettings && input && typeof input === "object") {
    game.propertySettings = {};
    if ("rules" in input) {
      const { reward, damage } = legacyRules.parse(input.rules);
      if (reward)
        game.propertySettings[reward.property] = {
          change: "reward",
          label: reward.hidden ? undefined : reward.icon,
        };
      if (damage)
        for (const d of Object.values(game.objects)) {
          if (d.behavior !== "Player" && d.behavior !== "Explorer") continue;
          d.propertySettings = {
            ...d.propertySettings,
            [damage.property]: { change: "damage", label: damage.hidden ? undefined : damage.icon },
          };
        }
    } else if (!game.scriptVersion) catProperties(game);
  }
  const ids = new Set<string>([game.id]);
  function register(key: string) {
    if (ids.has(key)) throw Error("Repeated ID");
    ids.add(key);
  }
  for (const [key, obj] of Object.entries(game.objects)) {
    if (key !== obj.id) throw Error("Mismatched object");
    register(key);
    if (obj.mask) {
      const native = catalogue[obj.art]?.art;
      const w = obj.pixelWidth ?? native?.width ?? 24,
        h = obj.pixelHeight ?? native?.height ?? 24;
      if (obj.mask.length !== h || obj.mask.some((row) => row.length !== w))
        throw Error("Invalid hitbox dimensions");
    }
    const size = (obj.pixelWidth ?? 24) * (obj.pixelHeight ?? 24);
    if ((obj.pixels && obj.pixels.length !== size) || obj.frames?.some((f) => f.length !== size))
      throw Error("Invalid frame dimensions");
  }
  // Older editors let the opening level live anywhere in the list.
  const first = game.levels.find((l) => l.id === game.entry);
  if (!first) throw Error("Missing first level");
  if (first !== game.levels[0]) game.levels = [first, ...game.levels.filter((l) => l !== first)];
  for (const id of Object.keys(game.tileTypes ?? {}) as Tile[]) {
    if (!originalTile(id) && !game.tileTypes?.[id]?.pixels) throw Error("Missing tile artwork");
  }
  for (const l of game.levels) {
    register(l.id);
    // Never reuse a saved placement key, even if a writer omitted the serial.
    let serial = l.paintSerial ?? 0;
    for (const [key, order] of Object.entries(l.paintOrder ?? {})) {
      if (!Object.hasOwn(l.ground, key)) delete l.paintOrder?.[key];
      else serial = Math.max(serial, order);
    }
    for (const key of Object.keys(l.freeTiles ?? {})) {
      if (!Object.hasOwn(l.ground, key)) delete l.freeTiles?.[key];
      else if (Number(key) <= freeTileBase) throw Error("Invalid tile position");
    }
    for (const [key, tile] of Object.entries(l.ground)) {
      const n = Number(key);
      if (!Number.isSafeInteger(n) || String(n) !== key) throw Error("Invalid tile key");
      if (n >= freeTileBase) {
        const point = l.freeTiles?.[key];
        if (!point || point.width !== (tileSettings(game, tile).pixels?.length === 512 ? 32 : 16))
          throw Error("Missing or mismatched tile position");
        serial = Math.max(serial, n - freeTileBase);
      }
      if (!originalTile(tile) && !game.tileTypes?.[tile]) throw Error("Unknown map tile");
    }
    if (serial > Number.MAX_SAFE_INTEGER - freeTileBase - 1_000_000)
      throw Error("Invalid tile order");
    if (serial) l.paintSerial = serial;
    numberItems(l);
    for (const item of l.items) {
      register(item.id);
      if (
        !game.objects[item.object] ||
        item.x > (item.screen ? 384 : l.width) ||
        item.y > (item.screen ? 216 : l.height)
      )
        throw Error("Invalid placement");
    }
  }
  // Only upgrade the earlier sample's exact scripts. Leave all user-authored Python alone.
  if ((game.scriptVersion ?? 1) < 3) {
    const bot = game.objects.SecurityBot;
    if (
      bot?.behavior === "Still" &&
      !bot.effects &&
      !Object.keys(bot.props).length &&
      bot.code ===
        'def on_start():\n    self.add_behavior("Patrol", speed=26, range=23)\n    self.add_behavior("Hazard")\n    self.add_behavior("Stomp")'
    ) {
      bot.behavior = "Patrol";
      bot.effects = ["Hazard", "Stomp"];
      bot.props = { speed: 26, range: 23 };
      bot.code = "";
    }
    const pad = game.objects.BouncingPad;
    if (
      pad?.behavior === "Bounce" &&
      pad.contact === "Script" &&
      pad.code ===
        'def on_collision(other):\n    if other is player:\n        self.run_behavior("Bounce")'
    ) {
      pad.contact = "Auto";
      pad.code = "";
    }
  }
  for (const d of Object.values(game.objects)) {
    // Older projects may have deleted the display property. Match the canvas fallback.
    if (d.behavior === "Label" || d.behavior === "Button") d.props.text ??= d.name;
    if (!d.contact) continue;
    // The old Script option disabled all touch effects. Retain the motion role.
    if (d.contact === "Script") {
      if (effects.includes(d.behavior as Effect)) d.behavior = "Still";
      d.effects = [];
      delete d.contact;
    } else if (d.contact === "Auto") delete d.contact;
  }
  addPack(game.objects, ids);
  return game;
}

// The same object library also works without gravity.
export function garden(): Game {
  const game = fresh(false);
  catProperties(game);
  game.name = "Garden Trail";
  const l = game.levels[0];
  if (!l) return game;
  l.name = "Find the fish";
  l.backdrop = floorLayers("Garden grass");
  if (game.objects.Cat) game.objects.Cat.behavior = "Explorer";
  if (game.objects.Turtle) {
    game.objects.Turtle.behavior = "Still";
    game.objects.Turtle.code =
      'def on_touch(self, other):\n    if other is player:\n        game.shields += 1\n        play_sound("collect")\n        self.destroy()';
    l.items.push(createItem("Turtle", 90, 64));
  }
  l.width = 768;
  l.height = 432;
  for (let y = 0; y < 27; y++)
    for (let x = 0; x < 48; x++) {
      if (
        x === 0 ||
        x === 47 ||
        y === 0 ||
        y === 26 ||
        (x === 7 && y < 9) ||
        (x === 15 && y > 3 && y < 18) ||
        (x === 24 && y > 12 && y < 19) ||
        (x === 36 && y < 17) ||
        (y === 14 && x > 25 && x < 33)
      )
        l.ground[cell(x * 16, y * 16)] = "Rock";
    }
  for (let i = 0; i < 6; i++) {
    l.items.push(
      createItem("Bush", 30 + 128 * i, 393),
      createItem("Butterfly", 53 + i * 120, 264),
      createItem("Flowers", 91 + 128 * i, 221),
      createItem("Fish", 122 + i * 106, 336),
    );
  }
  for (const [name, x, y] of [
    ["Cat", 56, 64],
    ["Fish", 90, 157],
    ["Fish", 175, 104],
    ["Heart", 186, 155],
    ["Star", 280, 50],
    ["Slime", 311, 108],
    ["Flowers", 220, 158],
    ["Gem", 56, 336],
    ["Flag", 410, 350],
    ["Bee", 501, 280],
    ["Fox", 595, 88],
    ["Slime", 602, 350],
    ["Door", 705, 328],
  ] as const)
    l.items.push(createItem(name, x, y));
  return game;
}

export function duplicateLevel(game: Game, level: Level): Level {
  const items = level.items.map((i) => ({ ...i, props: { ...i.props }, id: uid() }));
  const ids = new Map(level.items.map((i, index) => [i.id, items[index]!.id]));
  function remap(owner: typeof level | (typeof game.objects)[string], props: typeof level.props) {
    for (const [name, option] of Object.entries(owner.propertySettings ?? {})) {
      const id = ids.get(String(props[name] ?? owner.props[name]));
      if (option.kind === "reference" && id) props[name] = id;
    }
  }
  for (const i of items) {
    const owner = game.objects[i.object];
    if (owner) remap(owner, i.props);
  }
  const props = { ...level.props };
  remap(level, props);
  const names = new Set(game.levels.map((l) => l.name));
  let name = level.name.slice(0, 75) + " copy";
  for (let n = 2; names.has(name); n++) {
    const suffix = " copy " + n;
    name = level.name.slice(0, 80 - suffix.length) + suffix;
  }
  return {
    ...level,
    props,
    name,
    items,
    id: uid(),
    controller: items[level.items.findIndex((i) => i.id === level.controller)]?.id,
  };
}
