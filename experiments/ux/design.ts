import { CircleDot, Footprints, Gamepad2, LayoutPanelLeft, ListTree } from "lucide-react";
import { partsOf, setParts } from "../../src/editor/behaviors";
import {
  type Art,
  cell,
  createItem,
  type Definition,
  fresh,
  type Game,
  type Item,
} from "../../src/editor/model";
export const pairs = [
  {
    name: "Canvas first",
    icon: LayoutPanelLeft,
    color: "#087566",
    background: "#ddf3ea",
    question: "Where should the tools live while you build?",
    demos: [
      ["Side panels", "Pick an object on the left and change its behaviours on the right."],
      ["Bottom dock", "Keep both hands near the bottom. Switch tools in a wide tray."],
    ],
  },
  {
    name: "Direct touch",
    icon: CircleDot,
    color: "#b64619",
    background: "#ffeadb",
    question: "What if the controls came to the object?",
    demos: [
      ["Action wheel", "Tap a sprite to fan out its tools, then choose what to change."],
      ["Floating toolbar", "Select a sprite and edit it from a small bar that follows it."],
    ],
  },
  {
    name: "Event logic",
    icon: ListTree,
    color: "#305ab8",
    background: "#e2ebff",
    question: "Is it easier to read all the rules or one object at a time?",
    demos: [
      ["Event sheet", "Read across the whole level. Tap any cell to edit a rule."],
      ["Trigger cards", "Pick a trigger on one object, then choose what happens next."],
    ],
  },
  {
    name: "Play first",
    icon: Gamepad2,
    color: "#0c667d",
    background: "#dcf2f4",
    question: "Would you rather edit beside the game or pause it to make changes?",
    demos: [
      ["Live simulator", "Try the controls while you edit. Each change restarts the simulator."],
      ["Freeze frame", "Tap a moving object to freeze the action. Edit it, then run again."],
    ],
  },
  {
    name: "Guided build",
    icon: Footprints,
    color: "#7240ae",
    background: "#eee6fc",
    question: "Would you start with a small step or a working example?",
    demos: [
      ["Step by step", "Work through one choice at a time, from object to playtest."],
      ["Recipe shelf", "Start with a ready-made combination, then adjust it to your liking."],
    ],
  },
] as const;
export const demos = pairs.flatMap((family, i) =>
  family.demos.map(([name, blurb], j) => ({
    id: i + 1 + (j ? "B" : "A"),
    name,
    blurb,
    family,
    group: i,
  })),
);
export type Demo = (typeof demos)[number];
export const first = demos[0]!;
export type Focus = "move" | "touch" | "tune" | "edit";
export const motions = ["Still", "Patrol", "Walk towards player", "Fly towards player"] as const;
export const actions = ["Bounce", "Hazard", "Collect"] as const;
export type Part = (typeof motions)[number] | (typeof actions)[number];
export const labels: Record<Part, string> = {
  Still: "Stay still",
  Patrol: "Patrol",
  "Walk towards player": "Walk to cat",
  "Fly towards player": "Fly to cat",
  Bounce: "Bounce",
  Hazard: "Hazard",
  Collect: "Collect",
};
export const meaning: Record<Part, string> = {
  Still: "Stay where I was placed",
  Patrol: "Walk back and forth",
  "Walk towards player": "Follow along the ground",
  "Fly towards player": "Follow through the air",
  Bounce: "Launch the cat upwards",
  Hazard: "Take away one shield",
  Collect: "Disappear and give stars",
};
export const tools: Record<Focus, string> = {
  move: "Movement",
  touch: "On touch",
  tune: "Settings",
  edit: "Object",
};
export const artList: Art[] = [
  "Star",
  "Slime",
  "Bee",
  "Gem",
  "Fish",
  "Spring",
  "Box",
  "Mushroom",
  "Butterfly",
  "Flowers",
  "Bush",
  "Heart",
];
export const library = fresh(false).objects;
export function add(g: Game, art: Art, x: number, y: number, original?: Item) {
  const level = g.levels[0]!;
  const item = createItem(art, x, y);
  let n = 1;
  while (g.objects[art + n]) n++;
  const id = art + n;
  const base = original ? g.objects[original.object]! : library[art]!;
  const def = structuredClone(base);
  def.name = `${art} ${n}`;
  def.id = id;
  if (!original) {
    setParts(
      def,
      art === "Bee" ? "Patrol" : "Still",
      art === "Bee"
        ? ["Hazard"]
        : art === "Spring"
          ? ["Bounce"]
          : ["Star", "Gem", "Fish", "Heart"].includes(art)
            ? ["Collect"]
            : [],
    );
  }
  item.id = id;
  item.object = id;
  item.orientation = original?.orientation;
  g.objects[id] = def;
  level.items.push(item);
  return id;
}
export function island(): Game {
  const g = fresh(false);
  const level = g.levels[0]!;
  const cat = g.objects.Cat!;
  g.objects = { Cat: cat };
  g.name = "Island Run";
  g.props = { stars: 0, shields: 3 };
  level.name = "Island Run";
  level.theme = "Lagoon";
  for (let x = 0; x < 384; x += 16)
    for (let y = 176; y < 216; y += 16) level.ground[cell(x, y)] = "Grass";
  for (const [x, y, length] of [
    [64, 128, 4],
    [160, 80, 4],
    [256, 128, 4],
  ] as const)
    for (let j = 0; j < length; j++) level.ground[cell(x + j * 16, y)] = "Wood";
  level.items.push({ ...createItem("Cat", 38, 176), id: "Cat" });
  add(g, "Star", 94, 119);
  add(g, "Star", 191, 69);
  add(g, "Star", 288, 119);
  add(g, "Slime", 185, 176);
  add(g, "Bee", 328, 79);
  add(g, "Gem", 345, 171);
  return g;
}
export function described(def: Definition) {
  return (
    partsOf(def)
      .map((p) => labels[p as Part] ?? p)
      .join(" + ") || "Still"
  );
}
export const presets = [
  { name: "Bouncy guard", move: "Patrol", touch: ["Bounce"], text: "Patrol and launch the cat." },
  {
    name: "Flying menace",
    move: "Fly towards player",
    touch: ["Hazard"],
    text: "Chase the cat and take a shield.",
  },
  {
    name: "Wandering prize",
    move: "Patrol",
    touch: ["Collect"],
    text: "Catch a moving collectible.",
  },
  { name: "Trampoline", move: "Still", touch: ["Bounce"], text: "Spring into the air on contact." },
  { name: "Pet", move: "Walk towards player", touch: [], text: "Follow the cat on foot." },
  { name: "Scenery", move: "Still", touch: [], text: "Stay in the background." },
] as const;
export type Feedback = {
  liked?: boolean;
  score?: number;
  note?: string;
  tried?: boolean;
  tested?: boolean;
};
export type Data = { game: Game; selected: string; feedback: Feedback };
export const selection = (data: Data) => data.game.objects[data.selected] ?? data.game.objects.Cat!;
export function progress(data: Data) {
  const slime = data.game.objects.Slime1;
  return [
    slime?.behavior === "Patrol",
    !!slime?.effects?.includes("Bounce"),
    !!data.feedback.tested,
  ];
}
