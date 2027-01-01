import { floorLayers } from "../pack/floors";
import { tilePack } from "../pack/tiles";
import { cell, includeTile } from "./model";
import { build } from "./starterBuilder";

// All three use the studio's original pixel library. Each rule lives on the
// object that owns it, so a learner can change it in an ordinary project.
export function honeyRun() {
  const { game, level, actor, put } = build("Honey Run", "Meadow");
  level.name = "Find 12 jars · Every third jar freezes bees";
  level.backdrop = floorLayers("Garden grass");
  game.props = { jars: 0, hearts: 3, frozen_until: 0, safe_until: 0 };
  game.propertySettings = { jars: { label: "Honey" }, hearts: { label: "Hearts" } };
  const hedge = [...tilePack].find(([, tile]) => tile.name === "Hedge")?.[0];
  if (!hedge) throw Error("Missing hedge tile");
  includeTile(game, hedge);
  for (let x = 0; x < 24; x++) {
    for (let y = 0; y <= 12; y++) {
      const edge = x === 0 || x === 23 || y === 0 || y === 12;
      const upper = y === 4 && ((x >= 3 && x <= 8) || (x >= 11 && x <= 18) || x >= 21);
      const lower = y === 8 && (x <= 4 || (x >= 7 && x <= 13) || (x >= 16 && x <= 20));
      const turn = (x === 7 && y === 1) || (x === 16 && y === 11) || (x === 12 && y === 5);
      if (edge || upper || lower || turn) level.ground[cell(x * 16, y * 16)] = hedge;
    }
  }
  actor("Flowers", "Still", { scale: 0.68, z: -1 });
  for (const [x, y] of [
    [62, 29],
    [186, 60],
    [293, 38],
    [353, 125],
    [78, 99],
    [152, 94],
    [112, 186],
    [300, 155],
    [196, 188],
  ] as const)
    put("Flowers", x, y);
  actor("Bunny", "Explorer", { speed: 108 }).helpers = { "Slide around obstacles": {} };
  put("Bunny", 36, 53);
  actor(
    "Honey",
    "Still",
    {},
    `def on_touch(self, other):
    if other is player:
        self.destroy()
        game.jars += 1
        play_sound("collect")
        if game.jars == 12:
            show_message("The pantry is full!")
            game.finish()
        elif game.jars % 3 == 0:
            game.frozen_until = level.time + 3
            show_message("Bees asleep for 3 seconds!")`,
  );
  for (const [x, y] of [
    [83, 51],
    [154, 50],
    [264, 50],
    [346, 50],
    [38, 114],
    [102, 114],
    [232, 114],
    [324, 114],
    [48, 178],
    [155, 178],
    [232, 178],
    [344, 178],
  ] as const)
    put("Honey", x, y);
  actor(
    "Bee",
    "Still",
    { pace: 36 },
    `def on_update(self):
    if level.time < game.frozen_until:
        self.opacity = 38
        return
    self.opacity = 100
    if abs(player.y - self.y) < 22:
        self.x += step_towards(self.x, player.x, 56)
    else:
        if self.x > 348:
            self.pace = -abs(self.pace)
        elif self.x < 36:
            self.pace = abs(self.pace)
        self.x += self.pace / 60

def on_touch(self, other):
    if other is player and level.time >= game.safe_until and level.time >= game.frozen_until:
        game.hearts -= 1
        game.safe_until = level.time + 1.5
        player.flash(1.5)
        play_sound("hurt")
        if game.hearts == 0:
            show_message("Stung! Try a different route.")
            game.finish()`,
  );
  put("Bee", 302, 56);
  put("Bee", 148, 120, { pace: -42 });
  put("Bee", 78, 164);
  return game;
}

export function orbitSalvage() {
  const { game, level, actor, put } = build("Orbit Salvage", "Space");
  level.name = "4 cores · ← → steer · ↑ thrust · A fire · B brake";
  game.props = { cores: 0, hull: 3, safe_until: 0 };
  game.propertySettings = { cores: { label: "Cores" }, hull: { label: "Hull" } };
  const ship = actor(
    "Shuttle",
    "Explorer",
    { reload_at: 0 },
    `import math

def on_update(self):
    if is_pressed("left"):
        self.rotate_by(-4)
    if is_pressed("right"):
        self.rotate_by(4)
    if is_pressed("up"):
        angle = math.radians(self.rotation)
        self.speed_x = max(-125, min(125, self.speed_x + 3 * math.sin(angle)))
        self.speed_y = max(-125, min(125, self.speed_y - 3 * math.cos(angle)))
    if is_pressed("down") or is_pressed("b"):
        self.speed_x *= 0.85
        self.speed_y *= 0.85
    if self.x < 12:
        self.x = 371
    elif self.x > 372:
        self.x = 13
    if self.y < 20:
        self.y = 211
    elif self.y > 212:
        self.y = 21
    if is_pressed("a"):
        fire(self)

def on_key_down(self, key):
    if key == "a":
        fire(self)

def fire(self):
    if level.time >= self.reload_at:
        self.reload_at = level.time + 0.24
        shot = level.create("Pulse", self.x, self.y - 6)
        shot.set_speed(self.rotation, 245)
        play_sound("jump")`,
  );
  ship.scriptedRole = true;
  level.controller = put("Shuttle", 192, 131).id;
  const shot = actor("Star", "Drift", { vx: 0, vy: -245, scale: 0.48 }, "", "Pulse");
  shot.edgeRule = "Disappear";
  shot.inGame = true;
  actor(
    "Asteroid",
    "Drift",
    { vx: 0, vy: 18 },
    `def on_touch(self, other):
    if other.type_name == "Pulse":
        other.destroy()
        level.create("Core", self.x, self.y)
        for speed in [-54, 54]:
            chip = level.create("Chip", self.x, self.y)
            chip.speed_x = speed
        play_sound("collect")
        self.destroy()
    elif other is player:
        broadcast_message("impact")`,
  ).edgeRule = "Wrap";
  put("Asteroid", 192, 47);
  put("Asteroid", 66, 92, { vx: 28, vy: 16 });
  put("Asteroid", 310, 184, { vx: -19, vy: -22 });
  put("Asteroid", 334, 60, { vx: -22, vy: 9 });
  const chip = actor(
    "Asteroid",
    "Drift",
    { vx: 0, vy: 24, scale: 0.46 },
    `def on_touch(self, other):
    if other is player:
        broadcast_message("impact")
        self.destroy()
    elif other.type_name == "Pulse":
        other.destroy()
        self.destroy()`,
    "Chip",
  );
  chip.inGame = true;
  chip.edgeRule = "Disappear";
  actor(
    "Amethyst",
    "Still",
    {},
    `def on_touch(self, other):
    if other is player:
        self.destroy()
        game.cores += 1
        play_sound("collect")
        if game.cores == 4:
            show_message("All four cores recovered!")
            game.finish()`,
    "Core",
  ).inGame = true;
  game.code = `def on_message(self, message, value):
    if message == "impact" and level.time >= self.safe_until:
        self.safe_until = level.time + 1.5
        self.hull -= 1
        player.flash(1.5)
        play_sound("hurt")
        if self.hull == 0:
            show_message("Hull breached!")
            game.finish()`;
  return game;
}

export function skyOrchard() {
  const { game, level, actor, put } = build("Sky Orchard", "Village");
  level.name = "Clear 10 rays · ← → move · A fire · B catch apples";
  game.props = { rays: 10, baskets: 3 };
  game.propertySettings = { rays: { label: "Rays left" }, baskets: { label: "Baskets" } };
  actor("AppleTree", "Still", { z: -2 });
  for (const x of [16, 51, 333, 368])
    put("AppleTree", x, 210, { scale: x === 16 || x === 368 ? 1 : 0.7 });
  const keeper = actor(
    "Frog",
    "Explorer",
    { reload_at: 0 },
    `def on_update(self):
    self.speed_x = 155 * (is_pressed("right") - is_pressed("left"))
    if is_pressed("a"):
        fire(self)

def on_key_down(self, key):
    if key == "a":
        fire(self)

def fire(self):
    if level.time >= self.reload_at and not is_pressed("b"):
        self.reload_at = level.time + 0.25
        level.create("Seed", self.x, self.y - 17)
        play_sound("jump")`,
  );
  keeper.scriptedRole = true;
  level.controller = put("Frog", 192, 203).id;
  actor(
    "KiteShield",
    "Still",
    { scale: 0.7 },
    `def on_update(self):
    self.visible = is_pressed("b")
    if self.visible:
        self.x = player.x`,
  );
  put("KiteShield", 192, 183, { visible: false });
  const seed = actor("Pearl", "Drift", { vx: 0, vy: -235, scale: 0.6 }, "", "Seed");
  seed.edgeRule = "Disappear";
  seed.inGame = true;
  actor(
    "SkyRay",
    "Still",
    { row: 0, slot: 0 },
    `import math

def on_start(self):
    self.home = self.x
    self.start_timer("drop", 2 + self.slot * 0.75)

def on_update(self):
    self.x = self.home + 46 * math.sin(level.time * 1.4)
    self.y = 52 + self.row * 32 + int(level.time / 4) * 12 + 5 * math.sin(level.time * 3 + self.slot)
    if self.y >= 178:
        show_message("The flock reached the orchard!")
        game.finish()

def on_timer(self, timer):
    if timer == "drop":
        level.create("Apple", self.x, self.y + 12)
        self.start_timer("drop", 7.5)

def on_touch(self, other):
    if other.type_name == "Seed":
        self.destroy()
        other.destroy()
        game.rays -= 1
        play_sound("collect")
        if game.rays == 0:
            show_message("Harvest saved!")
            game.finish()`,
  );
  for (let i = 0; i < 5; i++) {
    put("SkyRay", 72 + i * 56, 52, { slot: i * 2 });
    put("SkyRay", 88 + i * 56, 84, { slot: i * 2 + 1, row: 1 });
  }
  const apple = actor(
    "Apple",
    "Drift",
    { vx: 0, vy: 68 },
    `def on_touch(self, other):
    if other is player:
        self.destroy()
        if is_pressed("b"):
            game.baskets = min(5, game.baskets + 1)
            play_sound("collect")
        else:
            game.baskets -= 1
            play_sound("hurt")
            player.flash()
            if game.baskets == 0:
                show_message("No baskets left!")
                game.finish()`,
  );
  apple.inGame = true;
  apple.edgeRule = "Disappear";
  return game;
}
