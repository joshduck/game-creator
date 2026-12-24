import { useState } from "react";
import { floors } from "../pack/floors";
import { image, scenery } from "./art";
import {
  activeScene,
  distant,
  isFloor,
  type Layers,
  nearby,
  presets,
  type Scene,
  selectScene,
  skies,
} from "./landscape";
import { type Game, type Level, themes } from "./model";
import { Thumb } from "./ui";

const samples = new Map<Scene, HTMLCanvasElement>();
function sample(theme: Scene) {
  const old = samples.get(theme);
  if (old) return old;
  const c = document.createElement("canvas");
  c.width = 384;
  c.height = 216;
  const g = c.getContext("2d");
  if (g) scenery(g, theme, 0);
  samples.set(theme, c);
  return c;
}
export function Backdrops({
  game,
  level,
  change,
}: {
  game: Game;
  level: Level;
  change: (fn: (l: Level) => void) => void;
}) {
  const config: Layers = level.backdrop ?? presets[level.theme];
  const [query, search] = useState("");
  const [mix, show] = useState(!!level.backdrop && !level.backdrop.floor);
  function update(patch: Partial<Layers>) {
    change((l) => {
      l.backdrop = { ...config, ...patch };
    });
  }
  const def = game.objects[config.stamp ?? ""];
  const matches = [...themes, ...floors]
    .sort()
    .filter((t) =>
      [t, ...(isFloor(t) ? ["top down"] : Object.values(presets[t]))]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
    );
  return (
    <div className="backdrops">
      <div className="pair">
        <button type="button" aria-pressed={!mix} className="soft" onClick={() => show(false)}>
          Scenes
        </button>
        <button type="button" aria-pressed={mix} className="soft" onClick={() => show(true)}>
          Mix layers
        </button>
      </div>
      {!mix ? (
        <>
          <label className="search">
            <input
              type="search"
              value={query}
              aria-label="Search scenes"
              placeholder="Search scenes"
              onChange={(e) => search(e.target.value)}
            />
          </label>
          <div className="catalog">
            {matches.map((t) => (
              <button
                type="button"
                key={t}
                aria-pressed={activeScene(level) === t}
                onClick={() => change((l) => selectScene(l, t))}
              >
                <span>
                  <Thumb img={sample(t)} />
                </span>
                {t}
              </button>
            ))}
          </div>
          {matches.length ? (
            <p>Pick a scene for this level. Use Mix layers to change the sky and scenery.</p>
          ) : (
            <p role="status">No scenes found. Try Space, Village or Ruins.</p>
          )}
        </>
      ) : (
        <>
          <p>Choose a picture for each layer. Closer layers move faster as you scroll.</p>
          {(
            [
              ["sky", "1 · Sky", skies],
              ["far", "2 · Far away", distant],
              ["near", "3 · Up close", nearby],
            ] as const
          ).map(([key, title, choices]) => (
            <label key={key}>
              {title}
              <select
                value={key === "sky" && config.floor ? "" : config[key]}
                onChange={(e) =>
                  update({ [key]: e.target.value, ...(key === "sky" ? { floor: undefined } : {}) })
                }
              >
                {key === "sky" && config.floor && (
                  <option value="" disabled>
                    {config.floor}
                  </option>
                )}
                {choices.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
          ))}
          <label>
            4 · Repeat a picture
            <select
              value={config.stamp ?? ""}
              onChange={(e) => update({ stamp: e.target.value || undefined })}
            >
              <option value="">None</option>
              {Object.values(game.objects)
                .sort(
                  (a, b) => Number(!!b.pixels) - Number(!!a.pixels) || a.name.localeCompare(b.name),
                )
                .map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
            </select>
          </label>
          {def ? (
            <>
              <div className="portrait">
                <Thumb img={image(def)} />
              </div>
              {(
                [
                  ["base", "Height", 48, 216, 173, 1],
                  ["spacing", "Spacing", 32, 384, 96, 8],
                  ["size", "Size", 1, 4, 2, 1],
                  ["speed", "Scroll speed", 0, 100, 50, 5],
                ] as const
              ).map(([key, title, min, max, value, step]) => (
                <label key={key}>
                  {title} · {config[key] ?? value}
                  {key === "speed" ? "%" : key === "size" ? "×" : " px"}
                  <input
                    type="range"
                    min={min}
                    max={max}
                    step={step}
                    value={config[key] ?? value}
                    aria-label={title}
                    onChange={(e) => update({ [key]: Number(e.target.value) })}
                  />
                </label>
              ))}
            </>
          ) : (
            <p>Try Pine, or use Objects → Create new to make your own picture.</p>
          )}
        </>
      )}
    </div>
  );
}
