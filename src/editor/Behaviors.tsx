import { X, Zap } from "lucide-react";
import { useMemo } from "react";
import { inspect } from "../python/inspect";
import { effectsOf, info, type Role, roleOf, roles, togglePart } from "./behaviors";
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
  const parts = [...(role === "Still" ? [] : [role]), ...active];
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
          {!parts.length && !scan.rules.length && !scan.handlers.length && (
            <p>Stays still. Add a behavior or write code.</p>
          )}
          {parts.map((part) => (
            <div key={part} className="part">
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
          ))}
          <select
            aria-label="Add behavior"
            value=""
            onChange={(e) => {
              if (e.target.value) change(e.target.value as Role | Effect, true);
            }}
          >
            <option value="">＋ Add behavior</option>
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
                  <option value="Auto">Use behaviours</option>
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
          {scan.rules.length > 0 && (
            <div className="scriptParts">
              <h4>From Python</h4>
              <p>These numbers edit the script.</p>
              {scan.rules.map((rule) => (
                <div className="scriptPart" key={rule.key}>
                  <button type="button" className="plain" onClick={() => code(rule.line)}>
                    <strong>
                      {rule.conditional ? "May " + rule.verb.toLowerCase() : rule.verb + "s"}{" "}
                      {rule.part ?? "a behavior"}
                    </strong>
                    <small>
                      {rule.event} · line {rule.line}
                    </small>
                  </button>
                  {rule.settings.map((setting) => (
                    <Field
                      key={setting.from}
                      label={setting.name}
                      value={setting.value}
                      change={(value) => {
                        if (typeof value !== "number" || !Number.isFinite(value)) return;
                        edit((g) => {
                          const obj = g.objects[def.id];
                          if (!obj || obj.code !== def.code) return;
                          obj.code =
                            obj.code.slice(0, setting.from) + value + obj.code.slice(setting.to);
                        });
                      }}
                    />
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      </Section>
      <CodeSection scan={scan} open={code} />
    </>
  );
}
