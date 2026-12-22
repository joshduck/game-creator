import { Braces, Copy, Gamepad2, Layers3, Ruler, SlidersHorizontal, Trash2 } from "lucide-react";
import { useMemo } from "react";
import { inspect } from "../python/inspect";
import { bound } from "./Canvas";
import { Counters } from "./Counters";
import { CodeSection, Inspector, type OpenScript, Section } from "./Inspector";
import { type Game, type Level, uid } from "./model";
import { Field, Properties } from "./ui";
import type { Edit } from "./useProject";

export function ProjectSettings({
  panel,
  game,
  level,
  change,
  go,
  edit,
  code,
}: {
  panel: "Game" | "Levels";
  game: Game;
  level: Level;
  edit: Edit;
  change: (update: (level: Level) => void) => void;
  go: (id: string) => void;
  code: OpenScript;
}) {
  const scope = panel === "Game" ? game : level;
  const scan = useMemo(() => inspect(scope.code), [scope.code]);
  const lid = level.id;
  if (panel === "Game")
    return (
      <Inspector title="Game settings" picture={<Gamepad2 size={22} />}>
        <div className="settingGroup identityFields">
          <Field
            label="Name"
            value={game.name}
            change={(v) =>
              edit((g) => {
                g.name = String(v) || "My game";
              })
            }
          />
          <label className="field">
            Start level
            <select
              aria-label="Start level"
              value={game.entry}
              onChange={(e) =>
                edit((g) => {
                  g.entry = e.target.value;
                })
              }
            >
              {game.levels.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <CodeSection scan={scan} open={code} />
        <Section title="Game properties" icon={Braces}>
          <p>Values shared across all levels.</p>
          <Properties
            defaults={game.props}
            change={(props) =>
              edit((g) => {
                g.props = props;
              })
            }
          />
        </Section>
        <Section title="Play settings" icon={SlidersHorizontal} tone="blue">
          <details>
            <summary>Touch controls</summary>
            {(
              [
                ["moveRight", "Move on right"],
                ["large", "Bigger buttons"],
              ] as const
            ).map(([key, label]) => (
              <Field
                key={key}
                label={label}
                value={game.controls?.[key] ?? false}
                change={(value) =>
                  edit((g) => {
                    g.controls = { ...g.controls, [key]: Boolean(value) };
                  })
                }
              />
            ))}
          </details>
          <details>
            <summary>Counters</summary>
            <Counters game={game} level={level} edit={edit} />
          </details>
        </Section>
      </Inspector>
    );
  return (
    <Inspector title="Level settings" picture={<Layers3 size={22} />}>
      <div className="settingGroup identityFields">
        <Field
          label="Name"
          value={level.name}
          change={(v) =>
            change((l) => {
              l.name = String(v) || "Level";
            })
          }
        />
      </div>
      <CodeSection scan={scan} open={code} />
      <Section title="Map size" icon={Ruler} tone="blue">
        <div className="fieldPair">
          <Field
            label="Width"
            value={level.width}
            change={(v) =>
              change((l) => {
                l.width = Math.max(
                  384,
                  bound(Number(v), 10000000),
                  l.items.reduce((x, i) => Math.max(x, i.x), 0),
                );
              })
            }
          />
          <Field
            label="Height"
            value={level.height}
            change={(v) =>
              change((l) => {
                l.height = Math.max(
                  216,
                  bound(Number(v), 10000000),
                  l.items.reduce((n, i) => Math.max(n, i.y), 0),
                );
              })
            }
          />
        </div>
        <div className="sizeActions">
          <button
            className="soft wide"
            type="button"
            onClick={() =>
              change((l) => {
                l.width = Math.min(10000000, l.width + 384);
              })
            }
          >
            Wider +384
          </button>
          <button
            className="soft wide"
            type="button"
            onClick={() =>
              change((l) => {
                l.height = Math.min(10000000, l.height + 216);
              })
            }
          >
            Taller +216
          </button>
        </div>
      </Section>
      <Section title="Level properties" icon={Braces}>
        <p>Values for this level only.</p>
        <Properties
          defaults={level.props}
          change={(props) =>
            change((l) => {
              l.props = props;
            })
          }
        />
      </Section>
      <div className="settingGroup inspectorActions">
        <button
          type="button"
          className="plain wide"
          onClick={() => {
            const items = level.items.map((i) => ({ ...i, id: uid() }));
            const next = {
              ...level,
              id: uid(),
              name: (level.name + " copy").slice(0, 80),
              items,
              controller: items[level.items.findIndex((i) => i.id === level.controller)]?.id,
            };
            edit((g) => {
              g.levels.push(next);
            });
            go(next.id);
          }}
        >
          <Copy size={16} />
          Copy level
        </button>
        <button
          type="button"
          className="plain danger wide"
          disabled={game.levels.length === 1}
          onClick={() => {
            if (!confirm("Remove this level? You can undo this.")) return;
            edit((g) => {
              g.levels = g.levels.filter((l) => l.id !== lid);
              if (g.entry === lid && g.levels[0]) g.entry = g.levels[0].id;
            });
            go("");
          }}
        >
          <Trash2 size={16} />
          Remove
        </button>
      </div>
    </Inspector>
  );
}
