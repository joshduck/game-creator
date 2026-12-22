import { X, Zap } from "lucide-react";
import { useMemo } from "react";
import { inspect } from "../python/inspect";
import {
  effectsOf,
  info,
  partsOf,
  type Role,
  roleOf,
  roles,
  settingsOf,
  togglePart,
} from "./behaviors";
import { CodeSection, Section } from "./Inspector";
import { type Contact, type Definition, type Effect, effects, type Game } from "./model";
import { Field } from "./ui";
import type { Edit } from "./useProject";

export function Behaviors({
  def,
  edit,
  game,
  code,
  screen,
}: {
  def: Definition;
  edit: Edit;
  game: Game;
  code: (line?: number) => void;
  screen: boolean;
}) {
  const scan = useMemo(() => inspect(def.code), [def.code]);
  const role = roleOf(def);
  const active = effectsOf(def);
  const playable = role === "Still" || role === "Patrol";
  const parts = partsOf(def);
  function change(part: Role | Effect, add: boolean) {
    edit((g) => {
      const d = g.objects[def.id];
      if (!d) return;
      togglePart(d, part, add);
      if (effects.includes(part as Effect)) d.contact = "Auto";
    });
  }
  return (
    <>
      <Section title="Behaviours" icon={Zap} tone="amber">
        <div className="parts">
          {!parts.length && !scan.handlers.length && (
            <p>Stays still. Add a behaviour or write code.</p>
          )}
          {parts.map((part) => (
            <div key={part} className="behaviorCard">
              <div className="part">
                <div>
                  <strong>{part}</strong>
                  <small>{info[part]}</small>
                </div>
                <button
                  type="button"
                  className="plain square"
                  aria-label={"Remove " + part}
                  onClick={() => change(part, false)}
                >
                  <X size={16} />
                </button>
              </div>
              {settingsOf(def, part).map((key) => (
                <Field
                  key={key}
                  label={key.replaceAll("_", " ")}
                  value={def.props[key] as number}
                  change={(value) =>
                    edit((g) => {
                      const d = g.objects[def.id];
                      if (d && typeof value === "number" && Number.isFinite(value))
                        d.props[key] = value;
                    })
                  }
                />
              ))}
            </div>
          ))}
          <select
            aria-label="Add behavior"
            value=""
            onChange={(e) => {
              if (e.target.value) change(e.target.value as Role | Effect, true);
            }}
          >
            <option value="">＋ Add behaviour</option>
            <optgroup label="Movement or role · pick one">
              {roles
                .filter((x) => x !== role)
                .map((x) => (
                  <option key={x} value={x}>
                    {x} · {info[x]}
                  </option>
                ))}
            </optgroup>
            {playable && !screen && (
              <optgroup label="On touch · combine any">
                {effects
                  .filter((x) => !active.includes(x))
                  .map((x) => (
                    <option key={x} value={x}>
                      {x} · {info[x]}
                    </option>
                  ))}
              </optgroup>
            )}
          </select>
          {playable && !screen && (
            <div className="contact">
              <label>
                On contact
                <select
                  aria-label="On contact"
                  value={def.contact ?? "Auto"}
                  onChange={(e) => {
                    const contact = e.target.value as Contact;
                    edit((g) => {
                      const d = g.objects[def.id];
                      if (d) d.contact = contact;
                    });
                  }}
                >
                  <option value="Auto">
                    {scan.handlers.some((h) => h.name === "collision")
                      ? "Behaviours + Python"
                      : "Use behaviours"}
                  </option>
                  <option value="Script">Python only</option>
                  <option value="Ignore">Do nothing</option>
                  {def.contact === "Hurt" && <option value="Hurt">Hazard</option>}
                  <option value="Bounce">Bounce up</option>
                  {(game.rules.reward || def.contact === "Reward") && (
                    <option value="Reward">Add {game.rules.reward?.property ?? "points"}</option>
                  )}
                </select>
              </label>
              {def.contact === "Reward" && (
                <Field
                  label="Points"
                  value={def.reward ?? 5}
                  change={(value) =>
                    edit((g) => {
                      const d = g.objects[def.id];
                      if (d) d.reward = Number(value);
                    })
                  }
                />
              )}
            </div>
          )}
        </div>
      </Section>
      <CodeSection scan={scan} open={code} />
    </>
  );
}
