export const patterns = [
  {
    name: "Split tree",
    detail:
      "Keep the level tree above the trigger cards. Close properties to give the tree more space.",
    color: "#6044cc",
    tint: "#eeeaff",
  },
  {
    name: "Level shelf",
    detail: "Pick a type or a numbered instance. Properties fill the panel until you close it.",
    color: "#087566",
    tint: "#dff6ef",
  },
  {
    name: "Map focus",
    detail:
      "Choose a level up top. Tap an object on the map to inspect it. Close properties for a full-width map.",
    color: "#ae4a19",
    tint: "#ffeadd",
  },
] as const;
export const trials = patterns.flatMap((pattern, index) =>
  ["A", "B"].map((letter) => ({
    ...pattern,
    index,
    levelTabs: index === 1,
    exitTabs: index === 2,
    id: String(index + 1) + letter,
    shelf: letter === "B",
    label: letter === "B" ? "Submenus" : "Flyouts",
  })),
);
export type Trial = (typeof trials)[number];
const query = new URL(location.href).searchParams;
export const current = trials.find((t) => t.id === query.get("demo"));
export const link = (t: Trial) => "?demo=" + t.id;
