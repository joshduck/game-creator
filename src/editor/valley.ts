import { floorLayers } from "../pack/floors";
import { isoTiles } from "../pack/isotiles";
import { firstFrame, keyFrames, tapFrames } from "./frameScripts";
import { stamp } from "./grid";
import { createItem, emptyLevel, fresh, includeTile, type Props, type Tile } from "./model";

function island(title: string, room = false) {
  const game = fresh(false);
  game.name = title;
  const l = game.levels[0]!;
  l.name = title;
  l.grid = "Diamond";
  l.drawingOrder = "Automatic";
  l.width = room ? 384 : 512;
  l.height = room ? 216 : 288;
  const centre = room ? 192 : 256,
    baseline = room ? 112 : 144;
  l.backdrop = floorLayers(room ? "Dungeon" : "Shallows");
  const tiles = new Map(Array.from(isoTiles, ([id, d]) => [d.name, id]));
  function tile(x: number, y: number, name: string) {
    const id = tiles.get(name)! as Tile;
    includeTile(game, id);
    l.ground[stamp(centre + x, baseline + y)] = id;
  }
  const size = room ? 5 : 7;
  for (let x = -size; x < size; x++)
    for (let y = -size; y < size; y++) {
      const edge = x === -size || y === -size || x === size - 1 || y === size - 1;
      tile(
        (x - y) * 16,
        (x + y) * 8,
        room ? "Boards" : edge ? "Pond" : x === 0 || y === 0 ? "Path" : "Lawn",
      );
    }
  function put(id: string, x: number, y: number, props: Props = {}) {
    const item = createItem(id, centre + x, baseline + y);
    item.props = props;
    l.items.push(item);
    return item;
  }
  function player(id: string) {
    const d = game.objects[id]!;
    d.behavior = "Explorer";
    d.props.speed = 86;
    d.code = keyFrames;
    l.controller = put(id, 0, 0).id;
  }
  function caption(message: string) {
    const tag = createItem("Text", 192, 214, true);
    tag.props = {
      text: message,
      width: 350,
      height: 20,
      size: 11,
      fill: "#21334c",
      color: "#ffffff",
    };
    l.items.push(tag);
  }
  function code(id: string, script: string) {
    game.objects[id]!.code = script;
  }
  return { game, l, tile, put, player, caption, code };
}

export function farm() {
  const { game, player, tile, put, caption, code } = island("Little Farm");
  player("HillFarmer");
  game.props = { coins: 0, carrots: 0, seeds: 4 };
  game.propertySettings = {
    coins: { label: "Coins" },
    carrots: { label: "Carrots" },
    seeds: { label: "Seeds" },
  };
  put("MarketHall", -32, -32);
  put("StoneWell", 96, 0);
  put("ShippingBox", 32, -32);
  for (const [x, y] of [
    [-32, -64],
    [-96, -32],
    [96, -32],
    [64, 48],
    [-64, 48],
    [-96, 32],
  ] as const)
    put("AppleTree", x, y);
  for (const [x, y] of [
    [0, 16],
    [-32, 32],
    [32, 32],
    [0, 48],
  ] as const) {
    tile(x, y, "Path");
    put("SeedBed", x, y, { watered: false });
  }
  code(
    "SeedBed",
    `def on_tap(self):
    if not self.watered and game.seeds > 0:
        game.seeds -= 1
        self.watered = True
        self.flash()
        self.start_timer("grow", 2)
        show_message("Watered!")

def on_timer(self, timer):
    if timer == "grow":
        level.create("Carrot Bed", self.x, self.y)
        self.destroy()`,
  );
  game.objects.SeedBed!.props.watered = false;
  code(
    "CarrotBed",
    `def on_tap(self):
    game.carrots += 1
    play_sound("collect")
    level.create("Seed Bed", self.x, self.y)
    self.destroy()`,
  );
  code(
    "MarketHall",
    `def on_tap(self):
    if game.carrots > 0:
        game.coins += 2 * game.carrots
        game.carrots = 0
        show_message("Sold! Tap the crate for seeds.")
    else:
        show_message("Bring me some carrots.")`,
  );
  code(
    "ShippingBox",
    `def on_tap(self):
    if game.coins > 0:
        game.coins -= 1
        game.seeds += 2
        show_message("Two more seeds!")
    else:
        show_message("Sell carrots to buy seeds.")`,
  );
  caption("Tap plants to water and harvest. Sell at the shop.");
  return game;
}
export function room() {
  const { game, put, caption, code } = island("Dream Room", true);
  put("WovenRug", 0, 16);
  put("PlumSofa", -32, -32);
  put("OakTable", 0, 0);
  put("OakChair", 48, 8);
  put("Planter", 0, -48);
  put("TownLamp", 48, -24);
  put("Planter", -96, 0);
  for (const id of ["PlumSofa", "OakChair"]) {
    code(id, tapFrames);
  }
  // Each crystal marks a spot that can become a planter or a chair.
  for (const [x, y] of [
    [-48, 8],
    [16, 40],
    [80, -8],
    [-32, 32],
  ] as const)
    put("SunCrystal", x, y);
  code(
    "SunCrystal",
    `def on_tap(self):
    level.create("Planter", self.x, self.y)
    self.destroy()`,
  );
  code(
    "Planter",
    `def on_tap(self):
    level.create("Oak Chair", self.x, self.y)
    self.destroy()`,
  );
  caption("Tap seats to turn. Tap crystals or plants to decorate.");
  return game;
}
export function village() {
  const { game, put, caption, code, player } = island("Crystal Village");
  player("FieldGuide");
  game.props.crystals = 0;
  game.propertySettings = { crystals: { label: "Crystals" } };
  put("HillCottage", -32, -32);
  put("MarketHall", 80, -8);
  put("HillFarmer", 80, 8);
  put("StoneWell", -80, -8);
  put("TownLamp", -48, 24);
  put("TownLamp", 32, -32);
  for (const [x, y] of [
    [-64, -48],
    [64, 48],
    [-64, 48],
    [128, 0],
    [-128, 0],
    [-80, -40],
  ] as const)
    put("OrchardTree", x, y);
  for (const [x, y] of [
    [48, 0],
    [-48, 0],
    [0, 32],
  ] as const)
    put("SunCrystal", x, y);
  code(
    "SunCrystal",
    `def on_touch(self, other):
    if other is player:
        game.crystals += 1
        play_sound("collect")
        self.destroy()`,
  );
  code(
    "HillFarmer",
    `${firstFrame}

def on_tap(self):
    show_message("Bring three crystals to the red cottage.")`,
  );
  code(
    "HillCottage",
    `def on_tap(self):
    if game.crystals == 3:
        game.next_level()
    else:
        show_message("Find all three crystals first.")`,
  );
  caption("Walk to the crystals. Tap the red cottage to enter.");
  const hall = emptyLevel("Inside the cottage");
  hall.drawingOrder = "Automatic";
  hall.backdrop = floorLayers("Cabin floor");
  hall.items.push(
    createItem("FieldGuide", 192, 156),
    createItem("OakTable", 192, 76),
    createItem("Planter", 104, 84),
    createItem("ShippingBox", 260, 96),
  );
  code(
    "ShippingBox",
    `def on_tap(self):
    show_message("You found the treasure!")
    game.finish()`,
  );
  const hint = createItem("Text", 192, 210, true);
  hint.props = {
    text: "Tap the crate for your reward",
    width: 260,
    height: 22,
    size: 12,
    fill: "#21334c",
  };
  hall.items.push(hint);
  game.levels.push(hall);
  return game;
}
