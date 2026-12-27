import { Search } from "lucide-react";
import { useState } from "react";
import { group } from "../pack";
import { image } from "./art";
import { partsOf } from "./behaviors";
import type { Definition } from "./model";
import { Modal, Thumb } from "./ui";

const views = ["All", "Platform", "Top down", "Isometric"] as const;
type View = (typeof views)[number];
function fits(d: Definition, view: View) {
  if (view === "All" || d.pixels || ["Label", "Button", "Collect"].includes(d.behavior))
    return true;
  const g = group(d.art);
  if (g === "Isometric") return view === "Isometric";
  if (view === "Isometric")
    return ["Cats", "Friends", "Heroes", "Prizes", "Equipment", "Garden"].includes(g);
  if (view === "Top down") return !["Player", "Bounce", "Checkpoint"].includes(d.behavior);
  return !["Explorer"].includes(d.behavior) && g !== "Space";
}
const category = (o: Definition) => (o.pixels || o.id !== o.art ? "My art" : group(o.art));
export function matchesObject(o: Definition, query: string) {
  return [o.name, category(o), o.behavior, ...partsOf(o)]
    .join(" ")
    .toLowerCase()
    .includes(query.toLowerCase().trim());
}

export function ObjectLibrary({
  perspective = "All",
  objects,
  inGame,
  choose,
  close,
}: {
  perspective?: View;
  objects: Definition[];
  inGame: (o: Definition) => boolean;
  choose: (o: Definition) => void;
  close: () => void;
}) {
  const [view, show] = useState<View>(perspective);
  const [query, search] = useState("");
  const [filter, setFilter] = useState("");
  const featured = (d: Definition) =>
    view === "Isometric"
      ? group(d.art) === view
      : view === "Top down"
        ? d.behavior === "Explorer" || group(d.art) === "Space"
        : view === "Platform" && ["Player", "Bounce", "Patrol"].includes(d.behavior);
  const matches = objects
    .filter((o) => fits(o, view) && (!filter || category(o) === filter) && matchesObject(o, query))
    .sort((a, b) => Number(featured(b)) - Number(featured(a)));
  return (
    <Modal title="Add from library" close={close}>
      <div className="perspectives libraryViews">
        {views.map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            className="soft"
            onClick={() => {
              show(v);
              setFilter("");
            }}
          >
            {v}
          </button>
        ))}
      </div>
      <div className="pickerTools">
        <label className="search">
          <Search size={18} />
          <input
            type="search"
            aria-label="Search library"
            placeholder="Search by name or behaviour"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <select aria-label="Category" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="">All categories</option>
          {Array.from(new Set(objects.filter((d) => fits(d, view)).map(category)))
            .sort()
            .map((name) => (
              <option key={name}>{name}</option>
            ))}
        </select>
      </div>
      <div className="catalog pickerGrid" key={view + query + filter}>
        {matches.map((o) => (
          <button type="button" key={o.id} aria-label={o.name} onClick={() => choose(o)}>
            <span>
              <Thumb img={image(o)} />
            </span>
            <b>{o.name}</b>
            {inGame(o) ? (
              <small className="codeTag">In this game</small>
            ) : (
              <small>{partsOf(o).join(" · ")}</small>
            )}
          </button>
        ))}
        {!matches.length && <p>No matches. Try a shorter name or a different category.</p>}
      </div>
    </Modal>
  );
}
