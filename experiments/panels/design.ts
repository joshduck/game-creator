import { Boxes, Layers3, Paintbrush, Stamp, Zap } from "lucide-react";
import { setParts } from "../../src/editor/behaviors";
import {
  cell,
  createItem,
  emptyLevel,
  fresh,
  type Level,
  numberItems,
} from "../../src/editor/model";
export const groups = [
  {
    title: "Types & instances",
    icon: Boxes,
    accent: "#5640c8",
    tint: "#eeeaff",
    question: "How do you know which slimes will change?",
    goal: "Set speed on the Slime type, then change just Slime 2. Switch levels to check which values stayed shared.",
    demos: [
      [
        "Scope tabs",
        "Switch between a numbered instance and the shared type in the same inspector.",
      ],
      [
        "Object tree",
        "Expand a level, then a type. Tap Slime to edit them all or Slime 2 to change just one.",
      ],
    ],
  },
  {
    title: "Placing objects",
    icon: Stamp,
    accent: "#047565",
    tint: "#dff5ee",
    question: "How would you place a group of stars?",
    goal: "Place four more stars. Move one and flip another, then change the points on their type.",
    demos: [
      ["Stamp tray", "Stamp several copies. Find each one by its picture in the tree."],
      [
        "Place a row",
        "Set a count, then tap both ends of a row. Pick a number in the tree to edit that instance.",
      ],
    ],
  },
  {
    title: "Trigger cards",
    icon: Zap,
    accent: "#b44919",
    tint: "#ffeadc",
    question: "Do you look for the event or the action first?",
    goal: "Make all slimes patrol and bounce the player. Give one a different bounce height, then play.",
    demos: [
      [
        "Event first",
        "See what each instance does in the tree. Open a “When” card to add touch effects.",
      ],
      [
        "Action first",
        "Browse instances by action. Add an action to see when it happens and what you can change.",
      ],
    ],
  },
  {
    title: "Drawing maps",
    icon: Paintbrush,
    accent: "#1c5fb5",
    tint: "#e2eeff",
    question: "How would you draw a platform?",
    goal: "Draw a platform and a wall, erase one tile and change the backdrop. Test the jump.",
    demos: [
      [
        "Brush tray",
        "Paint with the tile tray below the map. The tree lists objects from left to right with their positions.",
      ],
      [
        "Two corners",
        "Draw a platform by tapping opposite corners. Find map and background layers inside each level.",
      ],
    ],
  },
  {
    title: "Levels & game",
    icon: Layers3,
    accent: "#9c3566",
    tint: "#ffe7f0",
    question: "How do you find your way around a game?",
    goal: "Review the levels, copy one, move it to the start and rename the game. Compare Play level and Play game.",
    demos: [
      [
        "Level strip",
        "Keep a row of live level previews in reach as you build. Tap one to switch scenes.",
      ],
      [
        "Project outline",
        "Explore the game, levels and numbered instances in one expandable outline.",
      ],
    ],
  },
] as const;
export const demos = groups.flatMap((group, j) =>
  group.demos.map(([name, detail], i) => ({
    name,
    detail,
    group,
    pair: j + 1,
    id: String(j + 1) + (i ? "B" : "A"),
  })),
);
export type Demo = (typeof demos)[number];
export const query = new URL(location.href).searchParams;
export const active = demos.find((d) => d.id === query.get("demo"));
export const url = (id: string) => `?demo=${id}`;
export const home = (n: number) => `?pair=${n}`;
export type Notes = { liked?: boolean; rating?: number; note?: string; visited?: boolean };
export function read(id: string): Notes {
  try {
    return JSON.parse(localStorage.getItem(`panel-feedback-${id}`) ?? "{}") ?? {};
  } catch {
    return {};
  }
}
export function write(id: string, notes: Notes) {
  try {
    localStorage.setItem(`panel-feedback-${id}`, JSON.stringify(notes));
    return true;
  } catch {
    return false;
  }
}

export function island() {
  const g = fresh(false);
  g.name = "Island Run";
  g.props = { stars: 0, shields: 3 };
  setParts(g.objects.Slime!, "Patrol", []);
  Object.assign(g.objects.Slime!.props, { range: 20, speed: 26 });
  g.objects.Door!.behavior = "Exit";
  const first = g.levels[0]!;
  first.name = "Sunrise Bay";
  first.theme = "Lagoon";
  const second = emptyLevel("Frost Ridge");
  second.theme = "Tundra";
  second.width = 656;
  const third = emptyLevel("Moon Garden");
  third.theme = "Twilight";
  g.levels = [first, second, third];
  function shelf(l: Level, x: number, y: number, n: number) {
    for (let k = 0; k < n; k++) l.ground[cell(x + k * 16, y)] = "Wood";
  }
  for (const [i, l] of g.levels.entries()) {
    for (let x = 0; x < l.width; x += 16)
      for (let y = 176; y < 216; y += 16)
        l.ground[cell(x, y)] = i === 1 ? "Cloud" : i === 2 ? "Rock" : "Grass";
    function place(object: string, x: number, y: number) {
      l.items.push(createItem(object, x, y));
    }
    place("Cat", 34, 176);
    if (i === 0) {
      shelf(l, 64, 128, 4);
      shelf(l, 160, 80, 4);
      shelf(l, 256, 128, 4);
      place("Slime", 144, 176);
      place("Slime", 260, 176);
      place("Star", 95, 120);
      place("Star", 192, 72);
      place("Star", 286, 120);
    } else if (i === 1) {
      shelf(l, 96, 112, 6);
      shelf(l, 240, 80, 4);
      shelf(l, 416, 128, 8);
      place("Slime", 188, 176);
      place("Star", 150, 104);
      place("Gem", 270, 72);
      place("Spring", 340, 176);
      place("Slime", 495, 176);
      place("Star", 450, 120);
    } else {
      shelf(l, 64, 112, 6);
      shelf(l, 208, 96, 7);
      place("Star", 105, 104);
      place("Gem", 261, 88);
      place("Slime", 195, 176);
      place("Spring", 125, 176);
    }
    place("Door", l.width - 30, 176);
    numberItems(l);
  }
  g.objects.Door!.props.target = "Next";
  return g;
}
