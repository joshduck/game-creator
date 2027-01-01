import { ArrowRight, LockKeyhole } from "lucide-react";
import { Fragment, useState } from "react";
import { acceptsTouch, info, type Role, roleOf, roles, togglePart } from "../editor/behaviors";
import { type Definition, type Extra, edgeRules, effects, extras } from "../editor/model";
import { Modal } from "../editor/ui";
import {
  activeRules,
  convert,
  defaults,
  extra,
  type Part,
  recipe,
  remove,
  ruleName,
  setup,
  source,
  values,
} from "../python/convert";
import { inspect } from "../python/inspect";
import { type Group, SheetAdd } from "../python/SheetAdd";
import { short } from "./fields";
import { player, useStudio } from "./model";

const extraUses: Record<Extra, string> = {
  "Slide around obstacles":
    "Add to Player - Free Movement to slip past corners of walls and solid objects.",
  Follow: "Give the player a companion that stays nearby.",
  Shoot: "Fire a projectile, then wait for the next shot.",
  Jump: "Give a character a jump button.",
  Carry: "Let the player pick this up and drop it somewhere else.",
  Face: "Point an arrow or a character in a starting direction.",
  Spin: "Make a wheel turn or a prize spin.",
  Broadcast: "Turn this into a switch that sends a message when tapped.",
  Navigate: "Open a level when the player taps this button.",
};
const driftUses: Record<(typeof edgeRules)[number], string> = {
  Bounce: "Make a ball bounce off the edges of the level.",
  Wrap: "Bring a cloud back in on the opposite side.",
  Disappear: "Remove a shot when it reaches the edge.",
  Stop: "Keep a moving object at the edge when it gets there.",
};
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
  const [error, explain] = useState("");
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
  if (choices) {
    const missing = !choices.includes(String(value));
    return (
      <>
        <select aria-label={label} value={String(value)} onChange={(e) => set(e.target.value)}>
          {missing && (
            <option disabled value={String(value)}>
              {String(value)} (missing)
            </option>
          )}
          {choices.map((option) => (
            <option key={option} value={option}>
              {JSON.stringify(option)}
            </option>
          ))}
        </select>
        {missing && (
          <small className="fieldError" role="alert">
            Choose a new {label.toLowerCase()} from the list.
          </small>
        )}
      </>
    );
  }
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
    <>
      <input
        key={String(value)}
        onInput={() => explain("")}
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
          const min =
            name === "delay"
              ? 0.01
              : ["speed", "range", "height", "power", "jump_strength", "pace"].includes(name)
                ? 0
                : -10000;
          if (
            !input.value.trim() ||
            (numeric &&
              (!Number.isFinite(input.valueAsNumber) ||
                input.valueAsNumber < min ||
                input.valueAsNumber > 10000))
          ) {
            input.value = String(value);
            explain(
              numeric
                ? `Choose a number from ${min} to 10000. Kept ${value}.`
                : "Enter a message. Kept the previous one.",
            );
            return;
          }
          set(numeric ? input.valueAsNumber : input.value.slice(0, 80));
        }}
      />
      {error && (
        <small className="fieldError" role="alert">
          {error}
        </small>
      )}
    </>
  );
}
function Preview({ d, part }: { d: Definition; part: Part }) {
  const c = useStudio();
  const text = recipe(d, part, c.game).replaceAll('@touch("@player")\n', "");
  const pieces = text.split(
    /(\{\{\w+\}\}|#[^\n]*|"[^"\n]*"|\b(?:def|if|else|elif|is|and|not|or|in|True|False|return|on_\w+)\b)/g,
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
        const trigger =
          part === "Player" || part === "Explorer"
            ? "Keys"
            : part === "Drift"
              ? "Always"
              : contact
                ? "Touches"
                : part === "Navigate" || part === "Button" || part === "Broadcast"
                  ? "Tapped"
                  : part === "Face" || part === "Slide around obstacles"
                    ? "Start"
                    : part === "Jump" || part === "Shoot"
                      ? "Key down"
                      : "Always";
        return (
          <Fragment key={part}>
            <div className="eventHeader presetHeader" data-rule={part}>
              <LockKeyhole className="presetLock" size={16} aria-label="Read-only behaviour" />
              <span>{trigger}</span>
              {contact && <span>Player</span>}
              <ArrowRight size={15} />
              <strong>{ruleName(part, d)}</strong>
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
                Edit as Python
              </button>
              <button
                type="button"
                className="removeEvent"
                aria-label={"Delete " + ruleName(part, d)}
                onClick={() =>
                  c.edit((g) => {
                    const obj = g.objects[d.id]!;
                    if (part === "Navigate" && obj.helpers?.Navigate?.owns_target) {
                      delete obj.props.target;
                      for (const l of g.levels)
                        for (const i of l.items) if (i.object === d.id) delete i.props.target;
                    }
                    remove(obj, part);
                  })
                }
              >
                Delete
              </button>
            </div>
            {part === "Drift" && (
              <pre className="presetPython">
                self.speed_x = <Slot d={d} part={part} name="vx" />
                {"\n"}self.speed_y = <Slot d={d} part={part} name="vy" />
                {"  # pixels per second"}
              </pre>
            )}
            {(part === "Navigate" || part === "Button" || part === "Exit") && (
              <small>Choose Go to on each instance. Next opens the following level.</small>
            )}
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
  const [pending, confirmChange] = useState<{
    value: string;
    next: string;
    lost: string[];
    kept: string[];
  }>();
  function add(value: string, confirmed = false) {
    const edge = edgeRules.find((r) => value === "Drift - " + r);
    const patrol =
      value === "PatrolVertical"
        ? "Up and down"
        : value === "PatrolFour"
          ? "All directions"
          : "Side to side";
    const part = edge ? "Drift" : value.startsWith("Patrol") ? "Patrol" : (value as Part);
    if (!part) return;
    if (!confirmed && roles.some((r) => r === part)) {
      const next = ruleName(part, { ...d, patrolMode: patrol, edgeRule: edge });
      if (role === part && next === ruleName(role, d) && !d.scriptedRole) return;
      const lost = parts.filter(
        (p) => p === role || (!acceptsTouch(part as Role) && effects.some((e) => e === p)),
      );
      if (lost.length) {
        confirmChange({
          value,
          next,
          lost: lost.map((p) => ruleName(p, d)),
          kept: parts.filter((p) => !lost.includes(p)).map((p) => ruleName(p, d)),
        });
        return;
      }
    }
    c.edit((g) => {
      const obj = g.objects[d.id]!;
      if (extra(part)) {
        obj.helpers ??= {};
        obj.helpers[part] = defaults(part, g);
        if (part === "Navigate" && obj.props.target === undefined) {
          obj.props.target = "Next";
          obj.helpers.Navigate!.owns_target = true;
        }
      } else {
        if (roles.some((r) => r === part)) delete obj.scriptedRole;
        if (part === "Patrol") {
          obj.patrolMode = patrol;
          obj.gravity = patrol === "Side to side";
        }
        if (part === "Player" || part === "Walk towards player") obj.gravity = true;
        if (part === "Explorer" || part === "Fly towards player" || edge) obj.gravity = false;
        if (edge) {
          obj.edgeRule = edge;
          delete obj.scriptedEdges;
          obj.props.ax = 0;
          obj.props.ay = 0;
        }
        togglePart(obj, part, true);
        obj.pythonRules = true;
        delete obj.contact;
        delete obj.reward;
        setup(g, obj, part);
      }
    });
  }
  // Changing the movement role also changes how a button or text is drawn.
  const display = role === "Button" || role === "Label";
  const groups: Group[] = [
    {
      title: role === "Still" || d.scriptedRole ? "Movement" : "Replace " + ruleName(role, d),
      choices: display
        ? []
        : roles
            .filter(
              (p) =>
                !["Still", "Drift", "Patrol", "Label", "Button"].includes(p) && !parts.includes(p),
            )
            .map((value) => ({ value, label: ruleName(value), detail: info[value] })),
    },
    {
      title: "Patrol",
      choices: display
        ? []
        : [
            {
              value: "Patrol",
              label: "Patrol - Side to side",
              detail: "Guard a platform and turn back at walls and gaps.",
            },
            {
              value: "PatrolVertical",
              label: "Patrol - Up and down",
              detail: "Make an obstacle rise and fall across a path.",
            },
            {
              value: "PatrolFour",
              label: "Patrol - All directions",
              detail: "Send a guard around an area, turning at each limit.",
            },
          ].filter((p) => !parts.includes("Patrol") || p.label !== ruleName("Patrol", d)),
    },
    {
      title: "Move through tiles",
      choices: display
        ? []
        : edgeRules
            .filter((r) => !parts.includes("Drift") || r !== (d.edgeRule ?? "Bounce"))
            .map((r) => ({ value: "Drift - " + r, label: "Drift - " + r, detail: driftUses[r] })),
    },
    {
      title: "Touches player",
      choices: acceptsTouch(role)
        ? effects
            .filter((p) => !parts.includes(p))
            .map((value) => ({
              value,
              label: value,
              detail:
                value === "Collect" && d.props.healing !== undefined
                  ? "Make a pickup that restores health."
                  : info[value],
            }))
        : [],
    },
    {
      title: "More behaviours",
      choices: extras
        .filter(
          (p) =>
            !parts.includes(p) &&
            (p !== "Navigate" ||
              (d.behavior === "Button" &&
                d.scriptedRole &&
                !d.code.includes("game.load_level(self.target)"))),
        )
        .map((value) => ({ value, label: ruleName(value), detail: extraUses[value] })),
    },
  ];
  return (
    <>
      {pending && (
        <Modal
          title={"Replace " + pending.lost.join(" and ") + "?"}
          close={() => confirmChange(undefined)}
        >
          <p>
            {pending.next} will replace {pending.lost.join(" and ")} for every {d.name}.
          </p>
          {!!pending.kept.length && <p>Keep {pending.kept.join(" and ")}.</p>}
          <div className="row">
            <button type="button" className="soft" onClick={() => confirmChange(undefined)}>
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                add(pending.value, true);
                confirmChange(undefined);
              }}
            >
              Replace with {pending.next}
            </button>
          </div>
        </Modal>
      )}
      <SheetAdd behaviour groups={groups} choose={add} />
      {!player(c.game, c.level) &&
        parts.some(
          (p) =>
            effects.some((e) => e === p) || p.includes("player") || p === "Carry" || p === "Follow",
        ) && <small>Add a Player behaviour or set level.player in Start.</small>}
    </>
  );
}
