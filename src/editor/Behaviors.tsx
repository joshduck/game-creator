import { CodeXml, X, Zap } from "lucide-react";
import { useMemo } from "react";
import { inspect } from "../python/inspect";
import { effectsOf, info, type Role, roleOf, roles, togglePart } from "./behaviors";
import { type Definition, type Effect, effects } from "./model";
import { Field } from "./ui";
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
    <div className="parts">
      <h4>Behaviors</h4>
      {uses > 1 && <p>Shared by all {uses} copies.</p>}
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
        <button className="soft" type="button" onClick={() => code()}>
          <CodeXml size={15} />
          Code
        </button>
      </div>
      {scan.rules.length > 0 && (
        <div className="scriptParts">
          <h4>From Python</h4>
          <p>Tap a rule to see its code. Changing a number edits the script.</p>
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
      {scan.handlers.length > 0 && (
        <div className="handlerLinks">
          <h4>Python events</h4>
          {scan.handlers.map((h) => (
            <button key={h.from} className="plain" type="button" onClick={() => code(h.line)}>
              on_{h.name} · {h.line}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
