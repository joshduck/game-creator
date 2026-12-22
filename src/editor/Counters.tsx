import { addCounters, type Game, type Level } from "./model";
import { Field } from "./ui";
import type { Edit } from "./useProject";

export function Counters({ game, level, edit }: { game: Game; level: Level; edit: Edit }) {
  const hero = level.items.find((i) =>
    ["Player", "Explorer"].includes(game.objects[i.object]?.behavior ?? ""),
  );
  const player =
    game.objects[hero?.object ?? ""] ??
    Object.values(game.objects).find((d) => ["Player", "Explorer"].includes(d.behavior));
  return (
    <>
      <h4>Game counters</h4>
      <p>Show a number on screen. You can use any number property.</p>
      {(["damage", "reward"] as const).map((key) => {
        const binding = game.rules[key],
          props = key === "damage" ? (player?.props ?? {}) : game.props;
        return (
          <div className="counter" key={key}>
            <label>
              {key === "damage" ? "Player · lose 1 when hurt" : "Game · gain from pickups"}
              <select
                value={binding?.property ?? ""}
                onChange={(e) => {
                  const property = e.target.value;
                  edit((g) => {
                    if (property)
                      g.rules[key] = {
                        property,
                        icon: binding?.icon ?? (key === "damage" ? "♥" : "★"),
                      };
                    else delete g.rules[key];
                  });
                }}
              >
                <option value="">Off</option>
                {Array.from(
                  new Set([
                    ...Object.keys(props).filter((name) => typeof props[name] === "number"),
                    ...(binding ? [binding.property] : []),
                  ]),
                ).map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
            {binding && (
              <>
                <Field
                  label="Symbol"
                  value={binding.icon}
                  change={(v) =>
                    edit((g) => {
                      const b = g.rules[key];
                      if (b) b.icon = String(v).slice(0, 12);
                    })
                  }
                />
                <Field
                  label={"Hide " + binding.property}
                  value={binding.hidden ?? false}
                  change={(v) =>
                    edit((g) => {
                      const b = g.rules[key];
                      if (b) b.hidden = Boolean(v);
                    })
                  }
                />
              </>
            )}
          </div>
        );
      })}
      {(!game.rules.damage || !game.rules.reward) && (
        <button type="button" className="wide soft" onClick={() => edit(addCounters)}>
          Add hearts and score
        </button>
      )}
    </>
  );
}
