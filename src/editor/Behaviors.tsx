import { Zap } from "lucide-react";
import { useMemo } from "react";
import { inspect } from "../python/inspect";
import {
  acceptsTouch,
  effectsOf,
  followsPlayer,
  info,
  partsOf,
  type Role,
  roleOf,
  roles,
  settingsOf,
  togglePart,
} from "./behaviors";
import { CodeSection, Section } from "./Inspector";
import { type Definition, type Effect, effects } from "./model";
import { Field } from "./ui";
import type { Edit } from "./useProject";

export function Behaviors({
  def,
  edit,
  code,
  screen,
  hasPlayer,
}: {
  def: Definition;
  edit: Edit;
  code: (line?: number) => void;
  screen: boolean;
  hasPlayer: boolean;
}) {
  const scan = useMemo(() => inspect(def.code), [def.code]);
  const role = roleOf(def);
  const active = effectsOf(def);
  const playable = acceptsTouch(role);
  const parts = partsOf(def);
  function change(part: Role | Effect, add: boolean) {
    edit((g) => {
      const d = g.objects[def.id];
      if (!d) return;
      togglePart(d, part, add);
      delete d.contact;
      delete d.reward;
    });
  }
  return (
    <>
      <Section title="Behaviours" icon={Zap} tone="amber">
        <div className="parts">
          <select
            aria-label="Add behavior"
            value=""
            onChange={(e) => {
              if (e.target.value) change(e.target.value as Role | Effect, true);
            }}
          >
            <option value="">＋ Add behaviour</option>
            <optgroup label="Movement or role · choose one">
              {roles
                .filter((x) => x !== role && !(screen && followsPlayer(x)))
                .map((x) => (
                  <option key={x} value={x}>
                    {x} · {info[x]}
                    {active.length && !acceptsTouch(x) ? " · Replaces " + active.join(" and ") : ""}
                  </option>
                ))}
            </optgroup>
            {playable && !screen && (
              <optgroup label="On contact with player · combine effects">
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
          {!parts.length && !scan.handlers.length && (
            <p>Starts still. Choose a behaviour or use Python.</p>
          )}
          {playable && !screen && parts.length > 0 && (
            <p>Choose one movement. Combine effects like Hazard and Stomp.</p>
          )}
          {!screen && !hasPlayer && followsPlayer(role) && (
            <p>Place a Player or Explorer in this level for {def.name} to follow.</p>
          )}
          {screen && followsPlayer(role) && (
            <p>Turn off Screen layer on this copy to let it move.</p>
          )}
          {def.contact && (
            <p>
              This older object has a saved touch rule. Editing its behaviours or code replaces that
              rule.
            </p>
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
                  className="removePart soft"
                  aria-label={"Remove " + part}
                  onClick={() => change(part, false)}
                >
                  Remove
                </button>
              </div>
              <div className="partSettings">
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
            </div>
          ))}
        </div>
      </Section>
      <CodeSection scan={scan} open={code} />
    </>
  );
}
