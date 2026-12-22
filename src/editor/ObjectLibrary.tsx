import { Search } from "lucide-react";
import { useState } from "react";
import { group } from "../pack";
import { image } from "./art";
import { partsOf } from "./behaviors";
import type { Definition } from "./model";
import { Modal, Thumb } from "./ui";

const category = (o: Definition) => (o.pixels || o.id !== o.art ? "My art" : group(o.art));
export function matchesObject(o: Definition, query: string) {
  return [o.name, category(o), o.behavior, ...partsOf(o)]
    .join(" ")
    .toLowerCase()
    .includes(query.toLowerCase().trim());
}

export function ObjectLibrary({
  objects,
  inGame,
  choose,
  close,
}: {
  objects: Definition[];
  inGame: (o: Definition) => boolean;
  choose: (o: Definition) => void;
  close: () => void;
}) {
  const [query, search] = useState("");
  const [filter, setFilter] = useState("");
  const matches = objects.filter(
    (o) => (!filter || category(o) === filter) && matchesObject(o, query),
  );
  return (
    <Modal title="Add from library" close={close}>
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
          {Array.from(new Set(objects.map(category)))
            .sort()
            .map((name) => (
              <option key={name}>{name}</option>
            ))}
        </select>
      </div>
      <div className="catalog pickerGrid" key={query + filter}>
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
