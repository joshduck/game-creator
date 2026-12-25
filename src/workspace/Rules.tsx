import { ArrowRight } from "lucide-react";
import { Fragment } from "react";
import { acceptsTouch, effectsOf, type Role, roleOf, roles, togglePart } from "../editor/behaviors";
import { type Definition, effects, extras } from "../editor/model";
import {
  activeRules,
  convert,
  defaults,
  extra,
  type Part,
  recipe,
  remove,
  setup,
  source,
  values,
} from "../python/convert";
import { inspect } from "../python/inspect";
import { Defaults, short } from "./fields";
import { player, useStudio } from "./model";

const labels: Record<string, string> = {
  button: "Jump key",
  height: "Jump height",
  drop: "Drop key",
  fire: "Shoot key",
  projectile: "Projectile",
  launch: "Shot speed",
  delay: "Reload seconds",
  message: "Message",
  angle: "Direction",
  lift: "Carry height",
  degrees: "Degrees per tick",
  pace: "Follow speed",
  offset_x: "Horizontal offset",
  offset_y: "Vertical offset",
};
function Slot({ d, part, name }: { d: Definition; part: Part; name: string }) {
  const c = useStudio();
  const value = values(d, part, c.game)[name];
  const label = short[name] ?? labels[name] ?? name;
  const choices =
    name === "projectile"
      ? Object.values(c.game.objects).map((o) => o.name)
      : ["fire", "drop", "button"].includes(name)
        ? ["a", "b", "up", "down", "left", "right"]
        : null;
  const set = (v: number | string) => {
    if (v === value) return;
    if (extra(part))
      c.redefine({ helpers: { ...d.helpers, [part]: { ...d.helpers?.[part], [name]: v } } });
    else c.redefine({ pythonRules: true, props: { ...d.props, [name]: v } });
  };
  if (choices)
    return (
      <select aria-label={label} value={String(value)} onChange={(e) => set(e.target.value)}>
        {choices.map((option) => (
          <option key={option} value={option}>
            {JSON.stringify(option)}
          </option>
        ))}
      </select>
    );
  if (name === "angle")
    return (
      <select
        aria-label={label}
        value={String(value)}
        onChange={(e) => set(Number(e.target.value))}
      >
        {["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"].map((arrow, i) => (
          <option key={arrow} value={45 * i}>
            {arrow} {45 * i}°
          </option>
        ))}
      </select>
    );
  const numeric = typeof value === "number";
  return (
    <input
      key={String(value)}
      aria-label={label}
      title={label}
      type={numeric ? "number" : "text"}
      step={numeric ? "any" : undefined}
      defaultValue={String(value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
      onBlur={(e) => {
        const input = e.currentTarget;
        if (!input.value || (numeric && !Number.isFinite(input.valueAsNumber)))
          input.value = String(value);
        else if (numeric)
          set(
            Math.max(
              name === "delay"
                ? 0.01
                : ["speed", "range", "height", "power", "jump_strength", "pace"].includes(name)
                  ? 0
                  : -10000,
              Math.min(10000, input.valueAsNumber),
            ),
          );
        else set(input.value.slice(0, 80));
      }}
    />
  );
}
function Preview({ d, part }: { d: Definition; part: Part }) {
  const c = useStudio();
  const text = recipe(d, part, c.game).replaceAll('@touch("@player")\n', "");
  const pieces = text.split(
    /(\{\{\w+\}\}|#[^\n]*|"[^"\n]*"|\b(?:def|if|else|and|not|or|in|True|False|return|on_\w+)\b)/g,
  );
  return (
    <pre className="presetPython">
      {pieces.map((s, i) => {
        if (!(i % 2)) return s;
        const key = s + "-" + i;
        if (s.startsWith("{{")) return <Slot key={key} d={d} part={part} name={s.slice(2, -2)} />;
        return (
          <span
            key={key}
            className={
              s.startsWith("#")
                ? "comment"
                : s.startsWith('"')
                  ? "literal"
                  : s.startsWith("on_")
                    ? "function"
                    : "keyword"
            }
          >
            {s}
          </span>
        );
      })}
    </pre>
  );
}
export function Rules({ d }: { d: Definition }) {
  const c = useStudio();
  const parts = activeRules(d);
  if (!parts.length) return null;
  return (
    <div className="ruleStack">
      {parts.map((part) => {
        const contact = effects.some((e) => e === part) || part === "Carry";
        const trigger = contact
          ? "Touches"
          : part === "Button" || part === "Broadcast"
            ? "Tapped"
            : part === "Face" || part === "Label"
              ? "Start"
              : part === "Jump" || part === "Shoot"
                ? "Key down"
                : "Always";
        return (
          <Fragment key={part}>
            <div className="eventHeader presetHeader">
              <span>{trigger}</span>
              {contact && <span>Player</span>}
              <ArrowRight size={15} />
              <strong>{part}</strong>
              <button
                type="button"
                onClick={() => {
                  if (
                    inspect(d.code).syntaxLine ||
                    source(d, part, c.game).length + d.code.length + 2 > 100000
                  ) {
                    alert(
                      "Check your Python first. Fix any errors and leave space for this block.",
                    );
                    return;
                  }
                  c.edit((g) => {
                    const obj = g.objects[d.id]!;
                    convert(g, obj, part);
                    obj.pythonRules = true;
                  });
                }}
              >
                Convert to Python
              </button>
              <button
                type="button"
                className="removeEvent"
                aria-label={"Delete " + part}
                onClick={() => c.edit((g) => remove(g.objects[d.id]!, part))}
              >
                Delete
              </button>
            </div>
            {part === "Drift" && <Defaults part="Drift" />}
            <Preview d={d} part={part} />
          </Fragment>
        );
      })}
    </div>
  );
}
export function BehaviourPicker({ d }: { d: Definition }) {
  const c = useStudio();
  const parts = activeRules(d),
    role = roleOf(d);
  function add(part: Part) {
    if (!part) return;
    if (
      roles.some((r) => r === part) &&
      !acceptsTouch(part as Role) &&
      effectsOf(d).length &&
      !confirm("Switching to " + part + " removes " + effectsOf(d).join(" and ") + ". Continue?")
    )
      return;
    c.edit((g) => {
      const obj = g.objects[d.id]!;
      if (extra(part)) {
        obj.helpers ??= {};
        obj.helpers[part] = defaults(part, g);
      } else {
        if (roles.some((r) => r === part)) delete obj.scriptedRole;
        if (part === "Patrol") obj.gravity ??= true;
        togglePart(obj, part, true);
        obj.pythonRules = true;
        delete obj.contact;
        delete obj.reward;
        setup(g, obj, part);
      }
    });
  }
  return (
    <>
      <select aria-label="New behaviour" value="" onChange={(e) => add(e.target.value as Part)}>
        <option value="" disabled>
          New Behaviour…
        </option>
        <optgroup
          label={role === "Still" || d.scriptedRole ? "Movement or role" : "Replace " + role}
        >
          {roles
            .filter((p) => p !== "Still" && !parts.includes(p))
            .map((p) => (
              <option key={p}>{p}</option>
            ))}
        </optgroup>
        {acceptsTouch(role) && (
          <optgroup label="Touches player">
            {effects
              .filter((p) => !parts.includes(p))
              .map((p) => (
                <option key={p}>{p}</option>
              ))}
          </optgroup>
        )}
        <optgroup label="More behaviours">
          {extras
            .filter((p) => !parts.includes(p))
            .map((p) => (
              <option key={p}>{p}</option>
            ))}
        </optgroup>
      </select>
      {!player(c.game, c.level) &&
        parts.some(
          (p) =>
            effects.some((e) => e === p) || p.includes("player") || p === "Carry" || p === "Follow",
        ) && <small>Place a Player or Explorer in this level.</small>}
    </>
  );
}
