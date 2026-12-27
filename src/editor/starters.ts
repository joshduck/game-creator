import {
  type Art,
  type Behavior,
  cell,
  createItem,
  type Definition,
  fresh,
  type Game,
  garden,
  type Props,
  type Theme,
} from "./model";
import { farm, room, village } from "./valley";

function build(name: string, theme: Theme) {
  const game = fresh(false);
  const scene = game.levels[0];
  if (!scene) throw Error("Missing starting level");
  const level = scene;
  game.name = name;
  level.name = name + " · 1";
  level.theme = theme;
  function actor(art: Art, behavior: Behavior, props: Props = {}, code = "", id: string = art) {
    const def: Definition = {
      id,
      name: id.replace(/([a-z])([A-Z])/g, "$1 $2"),
      art,
      behavior,
      props,
      code,
    };
    game.objects[id] = def;
    return def;
  }
  function put(id: string, x: number, y: number, props: Props = {}, screen = false) {
    const item = createItem(id, x, y, screen);
    item.props = props;
    level.items.push(item);
    return item;
  }
  function label(
    id: string,
    text: string,
    x: number,
    y: number,
    width: number,
    size = 12,
    fill = "",
    code = "",
  ) {
    actor(
      "Text",
      "Label",
      { text, width, height: size + 12, size, fill, color: "#ffffff" },
      code,
      id,
    );
    put(id, x, y, {}, true);
  }
  return { game, level, actor, put, label };
}

export function sudoku() {
  const { game, actor, put, label } = build("Mini Sudoku", "Outpost");
  const clues = [1, 0, 3, 0, 0, 4, 0, 2, 2, 0, 4, 0, 0, 3, 0, 1];
  // Each square owns its value. The game checks the board when a square changes.
  game.code = `board = [0] * 16

def repeated(numbers):
    used = []
    for number in numbers:
        if number != 0:
            if number in used:
                return True
            used.append(number)
    return False

def problem():
    for n in range(4):
        row = board[n * 4 : n * 4 + 4]
        column = [board[n], board[n+4], board[n+8], board[n+12]]
        if repeated(row):
            return "Check row " + str(n + 1)
        if repeated(column):
            return "Check column " + str(n + 1)
    for i in [0, 2, 8, 10]:
        box = [board[i], board[i+1], board[i+4], board[i+5]]
        if repeated(box):
            return "Check a 2 x 2 box"
    return ""

def on_message(self, message, value):
    if message == "clue":
        index, number = value
        board[index] = number
    elif message == "edit":
        index, number = value
        check_move(index, number)

def check_move(index, number):
    board[index] = number
    error = problem()
    if error:
        play_sound("hurt")
        broadcast_message("hint", error)
    elif 0 in board:
        broadcast_message("hint", "Looking good!")
    else:
        play_sound("win")
        show_message("Puzzle solved!")
        game.finish()`;
  actor(
    "Text",
    "Label",
    {
      text: "·",
      slot: 0,
      value: 0,
      fixed: false,
      width: 36,
      height: 36,
      size: 19,
      fill: "#166f80",
      color: "#fcffff",
    },
    `def on_start(self):
    # Tell the game what is in this square.
    broadcast_message("clue", self.slot, self.value)

def on_tap(self):
    if self.fixed:
        broadcast_message("hint", "A locked clue")
        return
    self.value = (self.value + 1) % 5
    self.text = str(self.value) if self.value else "·"
    # Game receives the position and number in on_message.
    broadcast_message("edit", self.slot, self.value)`,
    "Square",
  );
  clues.forEach((n, i) => {
    const col = i % 4,
      row = Math.floor(i / 4);
    put(
      "Square",
      40 + col * 38 + (col > 1 ? 5 : 0),
      66 + row * 38 + (row > 1 ? 5 : 0),
      {
        slot: i,
        value: n,
        text: n ? String(n) : "·",
        fixed: !!n,
        fill: n ? "#d6e6ee" : "#166f80",
        color: n ? "#1f3151" : "#ffffff",
      },
      true,
    );
  });
  label("Heading", "MINI SUDOKU", 279, 55, 158, 16);
  label("How", "Tap teal squares", 279, 86, 158, 12);
  label("Numbers", "Use 1–4 once in each", 279, 109, 164, 12);
  label("Groups", "row, column & box.", 279, 130, 162, 12);
  label(
    "Hint",
    "Tap again to cycle",
    279,
    173,
    166,
    13,
    "#352969",
    'def on_message(self, message, value):\n    if message == "hint":\n        self.text = value',
  );
  return game;
}

export function signals() {
  const { game, actor, put, label } = build("Signal Shift", "Tundra");
  game.props = { step: 0 };
  game.code = `sequence = ["A", "B", "B", "A", "B"]

def on_message(self, message, value):
    if message == "show":
        show_pattern()
    elif message == "answer":
        check_answer(value)

def show_pattern():
    broadcast_message("pattern", "     ".join(sequence))
    broadcast_message("status", "Tap " + sequence[0] + " to start")

def on_key_down(self, key):
    if key == "a":
        check_answer("A")
    if key == "b":
        check_answer("B")

def check_answer(letter):
    if letter == sequence[game.step]:
        game.step += 1
        play_sound("collect")
        broadcast_message("status", str(game.step) + " correct")
        if game.step == len(sequence):
            show_message("Signal sent!")
            game.finish()
    else:
        game.step = 0
        play_sound("hurt")
        broadcast_message("status", "Try again from " + sequence[0])`;
  label("Heading", "SIGNAL SHIFT", 192, 38, 218, 17);
  label("Prompt", "Send the code from left to right", 192, 63, 273, 12);
  label(
    "Sequence",
    "A     B     B     A     B",
    192,
    102,
    220,
    18,
    "#222c51",
    `def on_start(self):
    broadcast_message("show")

def on_message(self, message, value):
    if message == "pattern":
        self.text = value`,
  );
  actor(
    "Text",
    "Label",
    { text: "A", fill: "#136678", color: "#ffffff", size: 23, width: 84, height: 45 },
    'def on_tap(self):\n    broadcast_message("answer", self.text)',
    "Key",
  );
  put("Key", 140, 160, {}, true);
  put("Key", 244, 160, { text: "B", fill: "#824736" }, true);
  label(
    "Progress",
    "Tap A to start",
    192,
    196,
    175,
    13,
    "#222c51",
    'def on_message(self, message, value):\n    if message == "status":\n        self.text = value',
  );
  return game;
}
export function outpost() {
  const { game, level, actor, put, label } = build("Outpost Dash", "Outpost");
  level.name = "Launch district";
  level.width = 1152;
  game.props = { cells: 0 };
  game.propertySettings = { cells: { label: "⚡" } };
  actor(
    "Vanguard",
    "Player",
    { speed: 128, jump_strength: 350, energy: 4 },
    `def on_key_down(self, key):
    if key == "a":
        level.create("Rocket", self.x + 17, self.y - 4)
        play_sound("jump")`,
  ).propertySettings = { energy: { change: "damage", label: "HP" } };
  actor(
    "Rocket",
    "Still",
    {},
    `def on_start(self):
    self.speed_x = 195
    self.start_timer("expire", 2)

def on_timer(self, timer):
    if timer == "expire":
        self.destroy()

def on_touch(self, other):
    if other.type_name == "Security Bot":
        play_sound("win")
        other.destroy()
        self.destroy()`,
  );
  actor("SecurityBot", "Patrol", { speed: 26, range: 23 }).effects = ["Hazard", "Stomp"];
  actor(
    "PowerCell",
    "Still",
    {},
    `def on_touch(self, other):
    if other is player:
        game.cells += 1
        play_sound("collect")
        self.destroy()`,
  );
  actor("BouncingPad", "Bounce", { power: 390 });
  actor(
    "RuneGate",
    "Still",
    {},
    `def on_touch(self, other):
    if other is player:
        show_message("Dock reached! Cells " + str(game.cells))
        game.finish()`,
  );
  put("Vanguard", 32, 176);
  for (let x = 0; x < level.width; x += 16)
    for (let y = 176; y < 216; y += 16) level.ground[cell(x, y)] = "Rock";
  for (const base of [0, 384, 768]) {
    for (let x = base + 160; x < base + 240; x += 16) level.ground[cell(x, 112)] = "Cloud";
    put("PowerCell", base + 70, 168);
    put("PowerCell", base + 196, 102);
    put("BouncingPad", base + 125, 176);
    put("SecurityBot", base + 284, 176);
    if (base < 768) put("PowerCell", base + 344, 170);
  }
  put("RuneGate", 1125, 176);
  label("Goal", "Move right to the gate  ·  A fires", 247, 31, 237, 11, "#242549");
  return game;
}
export function relay() {
  const { game, actor, put, label } = build("Relay Hunt", "Harbour");
  game.props = { seconds: 20, found: 0 };
  game.propertySettings = { found: { label: "◆" } };
  game.code = `@timer(1)
def on_every(self):
    game.seconds -= 1
    broadcast_message("clock", game.seconds)
    if game.seconds == 0:
        show_message("Time up! Try again")
        game.finish()`;
  actor("StarPilot", "Explorer", { speed: 128 });
  actor(
    "Amethyst",
    "Still",
    {},
    `import random

def on_touch(self, other):
    if other is player:
        game.found += 1
        play_sound("collect")
        if game.found == 5:
            show_message("Five crystals found!")
            game.finish()
            return
        show_message("Crystal " + str(game.found) + " of 5")
        game.seconds = 20
        broadcast_message("clock", game.seconds)
        self.x = random.randint(35, 345)
        self.y = random.randint(72, 195)`,
  );
  put("StarPilot", 42, 117);
  put("Amethyst", 129, 117);
  label("Mission", "Find five crystals", 187, 31, 154, 13, "#213759");
  label(
    "Clock",
    "20 s",
    330,
    31,
    70,
    13,
    "#213759",
    'def on_message(self, message, value):\n    if message == "clock":\n        self.text = str(value) + " s"',
  );
  return game;
}
function starSweep() {
  const { game, level, actor, put } = build("Star Sweep", "Space");
  level.name = "Catch 3 stars · A blasts rocks";
  game.props = { stars: 0, shields: 3 };
  level.code = `import random

@timer(1.5)
def on_every(self):
    x = random.randint(40, 344)
    rock = level.create("Asteroid", x, 22)
    rock.rotate_by(random.randint(0, 3) * 90)`;
  actor(
    "Shuttle",
    "Explorer",
    { speed: 140 },
    `def on_key_down(self, key):
    if key == "a":
        level.create("Spark", self.x, self.y - 18)
        play_sound("jump")`,
  );
  put("Shuttle", 44, 118);
  actor(
    "Star",
    "Drift",
    { vx: -40, vy: 0, ax: 0, ay: 0 },
    `def on_touch(self, other):
    if other is player:
        game.stars += 1
        play_sound("collect")
        self.destroy()
        if game.stars == 3:
            show_message("All three stars caught!")
            game.finish()

def on_update(self):
    if self.right >= level.right:
        self.speed_y = -self.speed_y`,
  ).edgeRule = "Bounce";
  put("Star", 118, 118);
  put("Star", 244, 66, { vx: 42, vy: 27 });
  put("Star", 312, 176, { vx: -25, vy: -18 });
  actor(
    "Asteroid",
    "Drift",
    { vx: 0, vy: 35, ax: 0, ay: 60 },
    `def on_touch(self, other):
    if other is player:
        self.destroy()
        game.shields -= 1
        play_sound("hurt")
        if game.shields == 0:
            show_message("Out of shields. Try again!")
            game.finish()
    elif other.type_name == "Spark":
        self.destroy()
        other.destroy()
        play_sound("collect")`,
  ).edgeRule = "Disappear";
  put("Asteroid", 182, 40);
  const spark = actor("Amethyst", "Drift", { vx: 0, vy: -200, ax: 0, ay: 0 }, "", "Spark");
  spark.inGame = true;
  spark.edgeRule = "Disappear";
  actor(
    "Satellite",
    "Drift",
    { vx: 52, vy: 0, ax: 0, ay: 0 },
    `def on_tap(self):
    self.speed_x = -self.speed_x`,
  ).edgeRule = "Wrap";
  put("Satellite", 332, 46);
  return game;
}

export const starters: Record<string, { title: string; type: string; make: () => Game }> = {
  outpost: { title: "Outpost Dash", type: "Platformer", make: outpost },
  sudoku: { title: "Mini Sudoku", type: "Puzzle", make: sudoku },
  sweep: { title: "Star Sweep", type: "Arcade", make: starSweep },
  relay: { title: "Relay Hunt", type: "Top-down", make: relay },
  signals: { title: "Signal Shift", type: "Static screen", make: signals },
  cats: { title: "Cozy Cats", type: "Platformer", make: () => fresh(true) },
  garden: { title: "Garden Trail", type: "Maze", make: garden },
  farm: { title: "Little Farm", type: "Isometric", make: farm },
  room: { title: "Dream Room", type: "Isometric", make: room },
  village: { title: "Crystal Village", type: "Isometric", make: village },
};
