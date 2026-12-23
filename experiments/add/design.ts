export const variants = [
  {
    id: "A",
    name: "One at a time",
    title: "Tap to place",
    detail:
      "Tap + Star, then tap the map once. The new star is selected so you can change its properties.",
    color: "#5b43c9",
    tint: "#eeeaff",
  },
  {
    id: "B",
    name: "Stamp",
    title: "Place several",
    detail: "Tap + Star once, then tap every spot that needs a star. Tap Done to stop placing.",
    color: "#067264",
    tint: "#ddf6ef",
  },
  {
    id: "C",
    name: "Instant",
    title: "Add right away",
    detail:
      "Tap + Star and a new star appears near your selection. Drag it or choose Select → Move by tap.",
    color: "#aa4319",
    tint: "#ffecde",
  },
] as const;
export type Variant = (typeof variants)[number];
export const current = variants.find(
  (v) => v.id === new URL(location.href).searchParams.get("demo"),
);
