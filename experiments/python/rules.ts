import { cell, createItem, emptyLevel, fresh, type Game } from "../../src/editor/model";

import { isPath, pathExample, paths, slots } from "./paths";

export const modes = [
  ["Mix", "Choose behaviours and add Python for extra effects."],
  ["Reveal", "Change a setting. Watch the Python change, then take over the rule."],
  ["Events", "The event is ready. You write the lines that run inside it."],
  ["Helpers", "Call small Python functions. Open one to see how it works."],
  ["Python", "Write the whole rule, from the event down to the last action."],
  ...paths,
] as const;
export const scenes = {
  "Lantern Pass": ["Cat", "Spring", "Slime", "Star", "Door", "Game"],
  "Orbital range": ["Ship", "Bolt", "Target"],
  Vault: ["Keypad"],
  "Castle road": ["Hero", "Ghost", "Box"],
  Lookout: ["Guard"],
  "Beacon hill": ["Switch", "Beacon", "Portal"],
} as const;
export type Scene = keyof typeof scenes;
export const objects = Object.values(scenes).flat();
export function sceneFor(owner: Owner): Scene {
  return (Object.keys(scenes) as Scene[]).find((key) =>
    scenes[key].some((name) => owner === name),
  )!;
}
export const challenges = [
  ["Jump", "Cat"],
  ["Bounce", "Spring"],
  ["Health", "Slime"],
  ["Shoot", "Ship"],
  ["Code lock", "Keypad"],
  ["Sword", "Hero"],
  ["Carry", "Box"],
  ["Patrol", "Guard"],
  ["Enter door", "Game"],
  ["Collect", "Star"],
  ["Timed switch", "Switch"],
  ["Teleport", "Portal"],
] as const;
export type Owner = (typeof objects)[number];
export type Mode = (typeof modes)[number][0];
export type Method = {
  title: string;
  header: string;
  guard?: string;
  body: string;
  call?: string;
  helper?: string;
};
type Setting = { name: string; initial: number; step: number; low: number; high: number };
export type Rule = {
  title: string;
  tip: string;
  try: string;
  part?: string;
  knob?: Setting;
  methods: Method[];
  extra?: string;
  start: number;
};
const touch = {
  title: "When the cat touches me",
  header: "on_collision(self, other)",
  guard: "other is player",
};
export const rules: Record<Owner, Rule> = {
  Star: {
    title: "Collect a star",
    part: "Collect",
    start: 46,
    tip: "Both stars share this rule. Each star disappears separately. game.stars belongs to the whole game.",
    try: "Make each star worth 5. Try Star once, then play to collect both.",
    knob: { name: "Points per star", initial: 1, low: 1, high: 10, step: 1 },
    extra:
      'def on_collision(self, other):\n    if other is player:\n        show_message("Got it!")',
    methods: [
      {
        ...touch,
        body: 'game.stars += @\nself.destroy()\nshow_message("Got it!")',
        call: "collect(self, @)",
        helper:
          'def collect(star, points):\n    game.stars += points\n    star.destroy()\n    show_message("Got it!")',
      },
    ],
  },
  Cat: {
    title: "Run and jump",
    part: "Player",
    start: 44,
    tip: "Space and ↑ both mean jump. The floor is at y = 176. The arrows move the cat at the speed you set.",
    try: "Try a jump of 440. Can you clear the slime without the spring?",
    knob: { name: "Jump strength", initial: 320, low: 160, high: 480, step: 40 },
    extra: 'def on_jump(self):\n    show_message("Up!")',
    methods: [
      {
        title: "When I press Jump on the ground",
        header: "on_key_press(self, key)",
        guard: 'key == "jump" and self.y >= 176',
        body: 'self.jump(@)\nshow_message("Up!")',
        call: "leap(self, @)",
        helper: 'def leap(cat, power):\n    cat.jump(power)\n    show_message("Up!")',
      },
      {
        title: "Set my walking speed",
        header: "on_start(self)",
        body: "self.speed = 120",
        call: "walk_at(self, 120)",
        helper: "def walk_at(cat, speed):\n    cat.speed = speed",
      },
    ],
  },
  Spring: {
    title: "Bounce the cat",
    part: "Bounce",
    start: 158,
    tip: "The spring stays put. Here other is the cat, so other.jump() moves the cat instead of the spring.",
    try: "Lower the bounce to 200. Does the cat still clear the slime?",
    knob: { name: "Bounce strength", initial: 400, low: 160, high: 480, step: 40 },
    extra:
      'def on_collision(self, other):\n    if other is player:\n        show_message("Boing!")',
    methods: [
      {
        ...touch,
        body: 'other.jump(@)\nshow_message("Boing!")',
        call: "bounce(other, @)",
        helper: 'def bounce(cat, power):\n    cat.jump(power)\n    show_message("Boing!")',
      },
    ],
  },
  Slime: {
    title: "Take damage",
    part: "Damage",
    start: 232,
    tip: "The cat starts with 3 health. Here other means the cat. Touch the slime again to lose more health.",
    try: "Change damage to 2. What happens on the second hit?",
    knob: { name: "Damage per hit", initial: 1, low: 1, high: 3, step: 1 },
    methods: [
      {
        ...touch,
        body: 'other.health -= @\nif other.health <= 0:\n    show_message("Game over")\n    game.finish()\nelse:\n    other.jump(160)',
        call: "hurt(other, @)",
        helper:
          'def hurt(cat, damage):\n    cat.health -= damage\n    if cat.health <= 0:\n        show_message("Game over")\n        game.finish()\n    else:\n        cat.jump(160)',
      },
    ],
  },
  Ship: {
    title: "Fire a shot",
    part: "Shoot",
    start: 0,
    tip: "Fire or Z creates a Bolt. The bolt has its own script for flying. Target handles a hit.",
    try: "Fire three times. Then open Bolt to change its speed, or Target to change the damage.",
    knob: { name: "Shot height", initial: 12, low: 0, high: 48, step: 6 },
    methods: [
      {
        title: "When I press Fire",
        header: "on_key_press(self, key)",
        guard: 'key == "action"',
        body: 'level.spawn("Bolt", self.x + 24, self.y - @)',
        call: "shoot(self, @)",
        helper:
          'def shoot(ship, height):\n    x = ship.x + 24\n    y = ship.y - height\n    level.spawn("Bolt", x, y)',
      },
    ],
  },
  Bolt: {
    title: "Move a shot",
    part: "Fly",
    start: 0,
    tip: "Each new bolt flies right for 3 seconds. The numbers are sideways speed, downward speed and lifetime.",
    try: "Double the speed. Try a downward speed of 60 to see why a shot might miss.",
    knob: { name: "Pixels per second", initial: 180, low: 120, high: 360, step: 60 },
    methods: [
      {
        title: "When a bolt appears",
        header: "on_start(self)",
        body: "self.fly(@, 0, 3)",
        call: "fly_right(self, @)",
        helper: "def fly_right(bolt, speed):\n    bolt.fly(speed, 0, 3)",
      },
    ],
  },
  Target: {
    title: "Take a hit",
    part: "Hit by Bolt",
    start: 0,
    tip: "The target has 3 health. It checks the other object’s name so only bolts count.",
    try: "Make one hit remove all 3 health. Fire again to test it.",
    knob: { name: "Damage per shot", initial: 1, low: 1, high: 3, step: 1 },
    methods: [
      {
        title: "When a bolt hits me",
        header: "on_collision(self, other)",
        guard: 'other.name == "Bolt"',
        body: 'other.destroy()\nself.health -= @\nif self.health <= 0:\n    self.destroy()\n    show_message("Target cleared!")\n    game.finish()',
        call: "hit(self, other, @)",
        helper:
          'def hit(target, bolt, damage):\n    bolt.destroy()\n    target.health -= damage\n    if target.health <= 0:\n        target.destroy()\n        show_message("Target cleared!")\n        game.finish()',
      },
    ],
  },
  Keypad: {
    title: "Enter a secret code",
    part: "Keypad",
    start: 0,
    tip: "self.typed starts as empty text. Each digit adds a character. Enter checks the whole string. Clear starts again.",
    try: "Try 123, then 314. Change the secret and test both codes again.",
    knob: { name: "Secret code", initial: 314, low: 100, high: 999, step: 1 },
    methods: [
      {
        title: "When I press a key",
        header: "on_key_press(self, key)",
        body: 'if key == "Enter":\n    if self.typed == "@":\n        show_message("Unlocked!")\n        game.finish()\n    else:\n        show_message("Try again")\n        self.typed = ""\nelif key == "Clear":\n    self.typed = ""\nelif key in "0123456789":\n    self.typed += key',
        call: 'check_code(self, key, "@")',
        helper:
          'def check_code(pad, key, secret):\n    if key == "Enter":\n        if pad.typed == secret:\n            show_message("Unlocked!")\n            game.finish()\n        else:\n            show_message("Try again")\n            pad.typed = ""\n    elif key == "Clear":\n        pad.typed = ""\n    elif key in "0123456789":\n        pad.typed += key',
      },
    ],
  },
  Hero: {
    title: "Swing a sword",
    part: "Sword",
    start: 156,
    tip: "Swing or Z starts the sword animation. self.swing counts down once per step. Ghost checks whether the sword is in reach.",
    try: "Give the swing 30 steps instead of 18. Watch the blade slow down. Open Ghost to change its reach.",
    knob: { name: "Swing steps", initial: 18, low: 6, high: 42, step: 6 },
    methods: [
      {
        title: "When I press Swing",
        header: "on_key_press(self, key)",
        guard: 'key == "action"',
        body: "self.swing = @",
        call: "swing(self, @)",
        helper: "def swing(hero, steps):\n    hero.swing = steps",
      },
      {
        title: "As the sword moves",
        header: "on_update(self)",
        body: 'if self.swing > 0:\n    self.swing -= 1\nif is_pressed("right"):\n    self.x += 2\nif is_pressed("left"):\n    self.x -= 2',
        call: "move_hero(self)",
        helper:
          'def move_hero(hero):\n    if hero.swing > 0:\n        hero.swing -= 1\n    if is_pressed("right"):\n        hero.x += 2\n    if is_pressed("left"):\n        hero.x -= 2',
      },
    ],
  },
  Ghost: {
    title: "Check sword reach",
    part: "Sword hit",
    start: 156,
    tip: "The sword swings to the right. A positive gap puts the ghost in front of the hero. Both tests must be true.",
    try: "Set reach to 12. Does a swing from the same spot still hit?",
    knob: { name: "Reach in pixels", initial: 36, low: 6, high: 54, step: 6 },
    methods: [
      {
        title: "While the sword is moving",
        header: "on_update(self)",
        guard: "player.swing > 0",
        body: 'gap = self.x - player.x\nif 0 <= gap <= @:\n    show_message("Hit!")\n    self.destroy()',
        call: "check_hit(self, @)",
        helper:
          'def check_hit(ghost, reach):\n    gap = ghost.x - player.x\n    if 0 <= gap <= reach:\n        show_message("Hit!")\n        ghost.destroy()',
      },
    ],
  },
  Box: {
    title: "Pick up and carry",
    part: "Carry",
    start: 86,
    tip: "Carry or X toggles self.held. While held, the box follows the hero. Tap again to drop it.",
    try: "Carry the box to the flag. Can you change the height it floats above the hero?",
    knob: { name: "Carry height", initial: 28, low: 20, high: 64, step: 4 },
    methods: [
      {
        title: "When I press Carry",
        header: "on_key_press(self, key)",
        guard: 'key == "extra"',
        body: 'if self.held:\n    self.held = False\n    self.y = 176\nelif player.touching("Box"):\n    self.held = True\nelse:\n    show_message("Stand by the box")',
        call: "pick_up_or_drop(self)",
        helper:
          'def pick_up_or_drop(box):\n    if box.held:\n        box.held = False\n        box.y = 176\n    elif player.touching("Box"):\n        box.held = True\n    else:\n        show_message("Stand by the box")',
      },
      {
        title: "While I am held",
        header: "on_update(self)",
        guard: "self.held",
        body: "self.x = player.x\nself.y = player.y - @",
        call: "follow(self, @)",
        helper: "def follow(box, height):\n    box.x = player.x\n    box.y = player.y - height",
      },
    ],
  },
  Guard: {
    title: "Stop before trouble",
    part: "Safe patrol",
    start: 0,
    tip: "The guard checks the tiles in front of its feet. A wall or missing ground makes it pause for 30 steps, turn and walk back.",
    try: "Move the wall. Does the guard notice? Change the speed and try again.",
    knob: { name: "Pixels per step", initial: 2, low: 1, high: 4, step: 1 },
    methods: [
      {
        title: "Check the next step",
        header: "on_update(self)",
        body: "if self.wait > 0:\n    self.wait -= 1\nelif self.wall_ahead or self.edge_ahead:\n    self.wait = 30\n    self.direction *= -1\nelse:\n    self.x += self.direction * @",
        call: "patrol(self, @)",
        helper:
          "def patrol(guard, speed):\n    if guard.wait > 0:\n        guard.wait -= 1\n    elif guard.wall_ahead or guard.edge_ahead:\n        guard.wait = 30\n        guard.direction *= -1\n    else:\n        guard.x += guard.direction * speed",
      },
    ],
  },
  Door: {
    part: "Send unlock",
    title: "Broadcast a message",
    start: 318,
    tip: "The door broadcasts the star count. Game listens for unlock. Open Game to see how it replies. The door test starts with two stars.",
    try: "Try sending 0 in place of game.stars. Watch what Game says.",
    methods: [
      {
        ...touch,
        body: 'level.broadcast("unlock", game.stars)',
        call: "ask_to_open(game.stars)",
        helper: 'def ask_to_open(stars):\n    level.broadcast("unlock", stars)',
      },
    ],
  },
  Game: {
    title: "Open, enter, change level",
    start: 318,
    part: "Door sequence",
    tip: "Door sends the star count. Try Game gives you two stars. The timers let the door open and the cat walk in before the level changes.",
    try: "Try 3 stars instead of 2. Change a delay to see which part of the animation it controls.",
    knob: { name: "Stars needed", initial: 2, low: 1, high: 10, step: 1 },
    methods: [
      {
        title: "When a message arrives",
        header: "on_message(self, message, value)",
        body: 'if message == "unlock":\n    if value >= @:\n        self.opening = True\n        self.after(0.6, "enter")\n    else:\n        show_message("Find more stars")\nelif message == "enter":\n    player.entering = True\n    self.after(0.7, "arrived")\nelif message == "arrived":\n    self.opening = False\n    game.load_level("Moon Bridge")',
        call: 'if message == "unlock":\n    open_door(value, @)\nelif message == "enter":\n    walk_in()\nelif message == "arrived":\n    next_level("Moon Bridge")',
        helper:
          'def open_door(stars, goal):\n    if stars >= goal:\n        game.opening = True\n        game.after(0.6, "enter")\n    else:\n        show_message("Find more stars")\n\ndef walk_in():\n    player.entering = True\n    game.after(0.7, "arrived")\n\ndef next_level(name):\n    game.opening = False\n    game.load_level(name)',
      },
    ],
  },
  Switch: {
    title: "Start a countdown",
    start: 0,
    part: "Timed switch",
    knob: { name: "Seconds of light", initial: 3, low: 1, high: 8, step: 1 },
    tip: "Tap the switch. It tells every listener to turn on. Tapping again restarts the timer instead of stacking timers.",
    try: "Tap twice before the light goes out. Try using the same pattern for an invincibility power-up.",
    methods: [
      {
        title: "When I am tapped",
        header: "on_tap(self)",
        body: 'level.broadcast("light", True)\nself.cancel_timer("off")\nself.after(@, "off")',
        call: "light_for(self, @)",
        helper:
          'def light_for(button, seconds):\n    level.broadcast("light", True)\n    button.cancel_timer("off")\n    button.after(seconds, "off")',
      },
      {
        title: "When the timer ends",
        header: "on_message(self, message, value)",
        guard: 'message == "off"',
        body: 'level.broadcast("light", False)',
        call: "turn_off()",
        helper: 'def turn_off():\n    level.broadcast("light", False)',
      },
    ],
  },
  Beacon: {
    title: "One switch, many lights",
    start: 0,
    part: "Listen for light",
    tip: "Both beacons share one script. Each gets its own copy of the message. True means on and False means off.",
    try: "Change value to not value to reverse the lights.",
    methods: [
      {
        title: "When Switch sends light",
        header: "on_message(self, message, value)",
        guard: 'message == "light"',
        body: "self.lit = value",
        call: "light_up(self, value)",
        helper: "def light_up(lamp, on):\n    lamp.lit = on",
      },
    ],
  },
  Portal: {
    title: "Teleport the player",
    start: 100,
    part: "Portal",
    tip: "Set x to a new position when the cat touches the portal. Only the cat moves. Keep the landing spot away from the entrance.",
    try: "Try landing at 300. Reuse this for a checkpoint or a secret passage.",
    knob: { name: "Land at x", initial: 260, low: 180, high: 350, step: 20 },
    methods: [
      {
        ...touch,
        body: 'other.x = @\nshow_message("Whoosh!")',
        call: "teleport(other, @)",
        helper: 'def teleport(cat, x):\n    cat.x = x\n    show_message("Whoosh!")',
      },
    ],
  },
};

export type Draft = {
  value?: number;
  custom?: boolean;
  disabled?: boolean;
  text?: string;
  bodies?: string[];
  expanded?: boolean;
  converted?: string;
  greeting?: boolean;
  counter?: boolean;
};
export type Book = Partial<Record<Owner, Draft>>;
export function block(method: Method, body: string) {
  const prefix =
    "def " + method.header + ":\n" + (method.guard ? "    if " + method.guard + ":\n" : "");
  const indent = method.guard ? "        " : "    ";
  return (
    prefix +
    (body.trim() ? body : "pass")
      .split("\n")
      .map((line) => (line ? indent + line : ""))
      .join("\n")
  );
}
export function example(owner: Owner, mode: Mode, draft: Draft) {
  const rule = rules[owner];
  if (isPath(mode)) {
    return {
      ...pathExample(owner, rule, mode, draft),
      native: false,
      conflict: undefined,
      bodies: [],
      helpers: "",
    };
  }
  const value = draft.value ?? rule.knob?.initial ?? 0;
  const native = mode === "Mix" && !!rule.part;
  const short = mode === "Helpers";
  const generated = mode === "Reveal" && !draft.custom;
  const bodies = rule.methods.map((method, i) =>
    mode === "Events" && draft.bodies?.[i] !== undefined
      ? draft.bodies[i]
      : (short && method.call ? method.call : method.body).replace("@", String(value)),
  );
  const full = rule.methods.map((method, i) => block(method, bodies[i]!)).join("\n\n");
  const helpers = short ? rule.methods.map((m) => m.helper).join("\n\n") : "";
  const initial = native ? (rule.extra ?? "# Add your own event here") : full;
  const text = generated || mode === "Events" ? initial : (draft.text ?? initial);
  const preset = native && !rule.extra && !draft.disabled ? full : "";
  const conflict =
    preset &&
    rule.methods
      .find((m) => new RegExp("^def\\s+" + m.header.split("(")[0] + "\\s*\\(", "m").test(text))
      ?.header.split("(")[0];
  const source =
    text + (helpers && !draft.expanded ? "\n\n" + helpers : "") + (preset ? "\n\n" + preset : "");
  return { conflict, full, initial, native, generated, source, text, value, helpers, bodies };
}

const template = fresh(false);
export const pictures = template.objects;
for (const [name, id] of Object.entries({
  Ship: "Interceptor",
  Bolt: "Gem",
  Target: "SecurityBot",
  Keypad: "Terminal",
  Hero: "Wizard",
  Guard: "SecurityBot",
  Switch: "PowerCell",
  Beacon: "RelayTower",
  Portal: "LaserGate",
})) {
  const base = pictures[id]!;
  pictures[name] = { ...base, id: name, name, props: {}, code: "", behavior: "Still", effects: [] };
}
const positions: Record<Scene, [string, number, number][]> = {
  "Lantern Pass": [
    ["Pine", 15, 176],

    ["Bush", 241, 176],
    ["Flowers", 74, 176],
    ["Flowers", 321, 176],
    ["Cat", 44, 176],
    ["Star", 94, 171],
    ["Star", 137, 171],
    ["Spring", 198, 176],
    ["Slime", 278, 176],
    ["Door", 354, 176],
  ],
  "Orbital range": [
    ["Ship", 48, 112],
    ["Target", 320, 112],
  ],
  Vault: [
    ["Keypad", 192, 176],
    ["CargoPod", 70, 176],
    ["CargoPod", 302, 176],
  ],
  "Castle road": [
    ["Hero", 48, 176],
    ["Ghost", 186, 176],
    ["Box", 86, 176],
    ["Flag", 326, 176],
  ],
  Lookout: [["Guard", 186, 144]],
  "Beacon hill": [
    ["Cat", 44, 176],
    ["Switch", 192, 176],
    ["Beacon", 48, 176],
    ["Beacon", 334, 176],
    ["Portal", 142, 176],
  ],
};
const themes = {
  "Lantern Pass": "Village",
  "Orbital range": "Space",
  Vault: "Outpost",
  "Castle road": "Ruins",
  Lookout: "Wilds",
  "Beacon hill": "Twilight",
} as const;
export function world(mode: Mode, book: Book, scene: Scene, wall: number, trial?: Owner): Game {
  const game = structuredClone(template);
  const l = game.levels[0]!;
  game.name = "Game";
  game.props = { stars: trial === "Door" || trial === "Game" ? 2 : 0, opening: false };
  l.name = scene;
  l.theme = themes[scene];
  if (scene === "Lookout") {
    for (let x = 80; x < wall + 16; x += 16)
      for (let y = 144; y < 216; y += 16) l.ground[cell(x, y)] = "Grass";
    for (let y = 96; y < 144; y += 16) l.ground[cell(wall, y)] = "Rock";
  } else if (scene !== "Orbital range") {
    for (let x = 0; x < 384; x += 16)
      for (let y = 176; y < 216; y += 16) l.ground[cell(x, y)] = "Grass";
  }
  if (isPath(mode)) game.props = {};
  for (const name of scenes[scene]) {
    const draft = book[name] ?? {};
    if (isPath(mode)) {
      const { source, props } = pathExample(name, rules[name], mode, draft);
      const scope = name === "Game" ? game : game.objects[name]!;
      scope.code = source;
      scope.props = slots(source, props);
      if ("behavior" in scope) {
        scope.name = name;
        scope.effects = [];
        scope.behavior = name === "Cat" || name === "Hero" ? "Player" : "Still";
        // The player controller supplies arrow input and gravity. Python sets its speed.
        if (scope.behavior === "Player") scope.props.speed ??= 0;
      }
      continue;
    }
    const { native, value, source } = example(name, mode, draft);
    if (name === "Game") {
      game.code = source;
      continue;
    }
    const def = game.objects[name]!;
    def.name = name;
    def.code = source;
    def.behavior = "Still";
    def.effects = [];
    def.props = {};
    const enabled = native && !draft.disabled;
    if (name === "Cat" || name === "Hero") {
      def.behavior = "Player";
      def.props = {
        speed: name === "Cat" && enabled ? 120 : 0,
        jump_strength: value,
        health: 3,
        entering: false,
        swing: 0,
      };
    } else if (name === "Star" && enabled) {
      def.effects = ["Collect"];
      def.props.points = value;
    } else if (name === "Spring" && enabled) {
      def.effects = ["Bounce"];
      def.props.power = value;
    } else if (name === "Target") def.props.health = 3;
    else if (name === "Keypad") def.props.typed = "";
    else if (name === "Guard")
      def.props = { direction: 1, wall_ahead: false, edge_ahead: false, wait: 0 };
    else if (name === "Box") def.props.held = false;
    else if (name === "Beacon") def.props.lit = false;
  }
  if (scene === "Beacon hill") {
    const cat = game.objects.Cat!;
    if (isPath(mode)) {
      const defaults = pathExample("Cat", rules.Cat, "Full", {});
      cat.code = defaults.source;
      cat.props = slots(defaults.source, {});
      cat.behavior = "Player";
      cat.effects = [];
    } else {
      cat.code = example("Cat", mode, {}).source;
      cat.props.speed = mode === "Mix" ? 120 : 0;
    }
  }
  for (const [name, x, y] of positions[scene]) {
    const walking = name === "Cat" || name === "Hero";
    l.items.push(
      createItem(name, walking && trial && rules[trial].start ? rules[trial].start : x, y),
    );
  }
  if (scene === "Lantern Pass") {
    const second = emptyLevel("Moon Bridge");
    second.theme = "Twilight";
    second.ground = { ...l.ground };
    second.items = [
      createItem("Cat", 46, 176),
      createItem("Pine", 17, 176),
      createItem("Star", 148, 171),
      createItem("Flag", 330, 176),
    ];
    game.levels.push(second);
  }
  return game;
}
