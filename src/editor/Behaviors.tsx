import { CodeXml, X, Zap } from "lucide-react";
import { effectsOf, info, type Role, roleOf, roles, togglePart } from "./behaviors";
import { type Definition, type Effect, effects } from "./model";
import type { Edit } from "./useProject";

export function Behaviors({
  def,
  edit,
  uses,
  events,
  code,
  screen,
}: {
  def: Definition;
  edit: Edit;
  uses: number;
  events: () => void;
  code: () => void;
  screen: boolean;
}) {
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
    <div className="parts">
      <h4>Behaviors</h4>
      {uses > 1 && <p>Shared by all {uses} copies.</p>}
      {!parts.length && <p>Stays still. Add a behavior or write code.</p>}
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
      {def.contact && def.contact !== "Auto" && (
        <p>
          Touch rule · {def.contact === "Script" ? "Python" : def.contact}. This replaces touch
          behaviors.
        </p>
      )}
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
      {screen && <p>On the screen layer, use tap events. Turn it off for collisions.</p>}
      <div className="pair">
        <button className="soft" type="button" aria-label="Object events" onClick={events}>
          <Zap size={15} />
          Events
        </button>
        <button className="soft" type="button" onClick={code}>
          <CodeXml size={15} />
          Code
        </button>
      </div>
    </div>
  );
}
