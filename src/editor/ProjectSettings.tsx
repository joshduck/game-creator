import {
  ArrowDown,
  ArrowUp,
  Braces,
  Copy,
  Gamepad2,
  Layers3,
  Ruler,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { useMemo } from "react";
import { inspect } from "../python/inspect";
import { bound } from "./Canvas";
import { CodeSection, Inspector, type OpenScript, PythonButton, Section } from "./Inspector";
import { type Game, type Level, uid } from "./model";
import { Field, Properties } from "./ui";
import type { Edit } from "./useProject";

export function ProjectSettings({
  panel,
  coding,
  game,
  level,
  change,
  go,
  edit,
  code,
}: {
  panel: "Game" | "Levels";
  coding: boolean;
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
      <Inspector
        title="Game settings"
        actions={!coding && <PythonButton open={code} />}
        picture={<Gamepad2 size={22} />}
      >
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
        </div>
        <CodeSection scan={scan} open={code} />
        <Section title="Game properties" icon={Braces}>
          <p>Keep these values when you move between levels.</p>
          <Properties
            defaults={game.props}
            scope={game}
            edit={edit}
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
                ["moveRight", "Move buttons on the right"],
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
        </Section>
      </Inspector>
    );
  const index = game.levels.findIndex((l) => l.id === lid);
  function move(offset: number) {
    edit((g) => {
      const [moved] = g.levels.splice(index, 1);
      if (moved) g.levels.splice(index + offset, 0, moved);
    });
  }
  return (
    <Inspector
      title="Level settings"
      actions={
        <>
          {!coding && <PythonButton open={code} />}
          <button className="soft" type="button" disabled={index === 0} onClick={() => move(-1)}>
            <ArrowUp size={16} /> Move up
          </button>
          <button
            className="soft"
            type="button"
            disabled={index === game.levels.length - 1}
            onClick={() => move(1)}
          >
            <ArrowDown size={16} /> Move down
          </button>

          <button
            type="button"
            className="soft"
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
            Duplicate Level
          </button>
          <button
            type="button"
            className="soft danger"
            disabled={game.levels.length === 1}
            onClick={() => {
              if (!confirm("Delete “" + level.name + "” and everything in it? You can undo this."))
                return;
              edit((g) => {
                g.levels = g.levels.filter((l) => l.id !== lid);
              });
              go("");
            }}
          >
            <Trash2 size={16} />
            Delete level
          </button>
        </>
      }
      picture={<Layers3 size={22} />}
    >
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
        <p>
          One screen is 384 × 216 pixels. Increase width to scroll sideways or height to scroll up
          and down.
        </p>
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
      </Section>
      <Section title="Level properties" icon={Braces}>
        <p>These values reset each time you enter this level.</p>
        <Properties
          defaults={level.props}
          scope={level}
          edit={edit}
          change={(props) =>
            change((l) => {
              l.props = props;
            })
          }
        />
      </Section>
    </Inspector>
  );
}
