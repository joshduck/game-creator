import {
  ArrowLeft,
  ArrowRight,
  Box,
  Boxes,
  Braces,
  Check,
  ChevronDown,
  ChevronRight,
  CodeXml,
  Copy,
  CopyPlus,
  Hand,
  LibraryBig,
  MapPin,
  Move,
  Palette,
  Plus,
  Route,
  Trash2,
  Zap,
} from "lucide-react";
import { useLayoutEffect, useMemo, useRef } from "react";
import { image } from "../../src/editor/art";
import {
  acceptsTouch,
  driftLabels,
  effectsOf,
  info,
  partsOf,
  type Role,
  roleOf,
  roles,
  settingsOf,
  togglePart,
} from "../../src/editor/behaviors";
import { CodeSection, Section } from "../../src/editor/Inspector";
import {
  type Art,
  artNames,
  cell,
  copyName,
  type Definition,
  type Effect,
  edgeRules,
  effects,
  type Item,
  type Level,
} from "../../src/editor/model";
import { OrientationTools } from "../../src/editor/Orientation";
import { Field, Properties, Thumb } from "../../src/editor/ui";
import { inspect } from "../../src/python/inspect";
import { blank, player, useLab } from "./model";

export function Icon({ def, i }: { def: Definition; i?: Item }) {
  return <Thumb img={image(def, 0, i)} />;
}
export function TypeButton({ d, stamp = false }: { d: Definition; stamp?: boolean }) {
  const c = useLab();
  const count = c.level.items.filter((i) => i.object === d.id).length;
  return (
    <button
      type="button"
      className="typeChip"
      draggable={window.matchMedia("(pointer:fine)").matches}
      onDragStart={(e) => {
        e.dataTransfer.setData("application/x-studio-object", d.id);
        e.dataTransfer.effectAllowed = "copy";
      }}
      aria-label={(stamp ? "Stamp " : "Type ") + d.name}
      aria-pressed={c.def === d && !c.item}
      onClick={() => (stamp ? c.stamp(d.id, "repeat") : c.chooseType(d.id))}
    >
      <Icon def={d} />
      <span>
        {d.name}
        <small>{count ? `${count} here` : "Type"}</small>
      </span>
    </button>
  );
}
function Placements({ d }: { d: Definition }) {
  const c = useLab();
  return (
    <div className="children">
      {c.game.levels.map((l) => {
        const instances = l.items.filter((i) => i.object === d.id);
        if (!instances.length) return null;
        return (
          <div key={l.id}>
            <small>{l.name}</small>
            <div className="many">
              {instances.map((i) => (
                <InstanceKey key={i.id} i={i} l={l} />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
export function InstanceKey({ i, l }: { i: Item; l: Level }) {
  const c = useLab(),
    d = c.game.objects[i.object]!;
  const name = copyName(i, d);
  return (
    <button
      type="button"
      className="instKey"
      aria-pressed={i === c.item}
      onClick={() => c.chooseInstance(i, l)}
    >
      <Icon def={d} i={i} />
      {name}
    </button>
  );
}
export function TypeList() {
  const c = useLab();
  const tree = c.collapsed && c.demo.id === "1B";
  return (
    <div className="indexPane">
      <div className="lineRow">
        <h2>{tree ? "Object tree" : "Object types"}</h2>
        <button type="button" className="soft" onClick={() => c.open("library")}>
          <LibraryBig />
          Library
        </button>
      </div>
      <p>Each type shares its artwork, behaviours and Python across levels.</p>
      {tree ? (
        c.types.map((d) => (
          <div className="tree" key={d.id}>
            <div className="lineRow">
              <button
                type="button"
                className="plain"
                aria-expanded={c.fold === d.id}
                onClick={() => c.unfold(c.fold === d.id ? "" : d.id)}
              >
                {c.fold === d.id ? <ChevronDown /> : <ChevronRight />}
                <Icon def={d} />
                {d.name}
              </button>
              <button
                type="button"
                aria-label={`Type ${d.name}`}
                className="soft"
                onClick={() => c.chooseType(d.id)}
              >
                Edit type
              </button>
            </div>
            {c.fold === d.id && (
              <>
                <button type="button" className="wide" onClick={() => c.stamp(d.id)}>
                  <Plus />
                  Place {d.name}
                </button>
                <Placements d={d} />
              </>
            )}
          </div>
        ))
      ) : (
        <div className="typeGrid">
          {c.types.map((d) => (
            <TypeButton key={d.id} d={d} />
          ))}
        </div>
      )}
      <button type="button" className="soft wide" onClick={() => c.draw(blank())}>
        <Palette />
        Draw a new type
      </button>
      {!tree && (
        <>
          <h3>Instances in {c.level.name}</h3>
          <div className="many">
            {c.level.items.map((i) => (
              <InstanceKey key={i.id} i={i} l={c.level} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
type Part = Role | Effect;
export const short: Record<string, string> = {
  power: "Bounce height",
  range: "Patrol distance",
  speed: "Speed",
  jump_strength: "Jump strength",
  points: "Points",
  healing: "Shields",
  ...driftLabels,
};
export function Defaults({ part }: { part: Part }) {
  const { def: d, redefine } = useLab();
  if (!d) return null;
  return (
    <>
      {part === "Drift" && (
        <label className="field">
          At the edge
          <select
            value={d.edgeRule ?? "Bounce"}
            onChange={(e) => redefine({ edgeRule: edgeRules[e.target.selectedIndex] })}
          >
            {edgeRules.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
      )}
      {settingsOf(d, part).map((k) => (
        <Field
          key={k}
          label={short[k] ?? k}
          value={d.props[k] as number}
          change={(v) => redefine({ props: { ...d.props, [k]: v } })}
        />
      ))}
    </>
  );
}
function Triggers({ d }: { d: Definition }) {
  const c = useLab(),
    role = roleOf(d),
    active = effectsOf(d);
  const actionFirst = c.demo.id === "3B";
  const { trigger: opened, expand } = c;
  const cards = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (opened)
      cards.current
        ?.querySelector<HTMLElement>('[aria-expanded="true"]')
        ?.scrollIntoView({ block: "start" });
  }, [opened]);
  const scan = useMemo(() => inspect(d.code), [d.code]);
  const canTouch = acceptsTouch(role);
  const movement = role === "Still" ? "Stay still" : role;
  function choose(p: Part) {
    if (p === role) return;
    if (
      roles.some((r) => r === p) &&
      !acceptsTouch(p as Role) &&
      active.length &&
      !confirm(`Switching to ${p} removes ${active.join(" + ")} from this type. Continue?`)
    )
      return;
    c.edit((g) => {
      const obj = g.objects[d.id]!;
      togglePart(obj, p, !active.some((a) => a === p));
      delete obj.contact;
      delete obj.reward;
    });
    if (!actionFirst && roles.some((r) => r === p)) expand(null);
  }
  function options(parts: readonly Part[]) {
    return (
      <div className="options">
        {parts.map((p) => {
          const on = role === p || active.some((a) => a === p);
          return (
            <button
              type="button"
              key={p}
              aria-pressed={on}
              aria-label={p}
              onClick={() => choose(p)}
            >
              <span>
                <b>{p}</b>
                <small>{info[p]}</small>
              </span>
              {on && <Check />}
            </button>
          );
        })}
      </div>
    );
  }
  function card(kind: "movement" | "contact", title: string, what: string) {
    const moving = kind === "movement",
      Icon = moving ? Route : Hand;
    const isOpen = opened === kind;
    return (
      <div className={`trigger ${kind}`}>
        <button
          type="button"
          aria-label={title}
          aria-expanded={isOpen}
          onClick={() => expand(isOpen ? null : kind)}
        >
          <Icon />
          <span>
            <small>{title}</small>
            <strong>
              <ArrowRight />
              {what}
            </strong>
          </span>
          {isOpen ? <ChevronDown /> : <ChevronRight />}
        </button>
        {isOpen && (
          <div className="choiceBody">
            <p>
              {moving
                ? "Choose one movement or role."
                : "Pick as many effects as you like. Tap again to remove."}
            </p>
            {options(moving ? roles : effects)}
          </div>
        )}
        {(moving ? [role] : active).map((p) => (
          <Defaults key={p} part={p} />
        ))}
      </div>
    );
  }
  return (
    <>
      <div className="triggers" ref={cards}>
        {actionFirst ? (
          <>
            <button
              type="button"
              className="wide"
              aria-expanded={opened === "actions"}
              onClick={() => expand(opened ? null : "actions")}
            >
              <Zap />
              {opened ? "Done choosing" : "Choose actions"}
            </button>
            {opened === "actions" && (
              <>
                <h3>Movement or role</h3>
                {options(roles)}
                {canTouch && (
                  <>
                    <h3>Touch effects</h3>
                    {options(effects)}
                  </>
                )}
              </>
            )}
            {[role, ...active].map((p) => (
              <div className={`actionCard ${role === p ? "movement" : "contact"}`} key={p}>
                <div className="lineRow">
                  <span>
                    <b>{p}</b>
                    <small>
                      {p === role ? "When the game runs" : "When the player touches me"}
                    </small>
                  </span>
                  {p !== "Still" && (
                    <button
                      type="button"
                      className="plain"
                      onClick={() => (p === role ? choose("Still") : choose(p))}
                    >
                      Remove
                    </button>
                  )}
                </div>
                <Defaults part={p} />
              </div>
            ))}
          </>
        ) : (
          <>
            {card("movement", "When the game runs", movement)}
            {canTouch &&
              card(
                "contact",
                "When the player touches me",
                active.join(" + ") || "Choose an effect",
              )}
          </>
        )}
        {!canTouch && <p>{role} has its own controls. Use Python for extra events.</p>}
        {c.selected?.screen && <p>Screen instances stay fixed and skip world collisions.</p>}
        {!player(c.game, c.level) && (
          <p>This level needs a Player or Explorer for player events.</p>
        )}
        {d.contact && <p>Changing behaviours replaces this type’s older touch rule.</p>}
        <button type="button" className="soft wide" onClick={() => c.code()}>
          <CodeXml />
          Open type Python
        </button>
      </div>
      {scan.handlers.length > 0 && <CodeSection scan={scan} open={(n) => c.code(d.id, n)} />}
    </>
  );
}
function Instance({ d, i }: { d: Definition; i: Item }) {
  const c = useLab(),
    name = copyName(i, d);
  const driver = player(c.game, c.level);
  const hero = d.behavior === "Player" || d.behavior === "Explorer";
  return (
    <>
      <div className="instanceNote">
        <b>Only {name}</b>
        <p>Position and overrides stay with this instance.</p>
        <small>Shared behaviours · {d.name} type</small>
        {(["movement", "contact"] as const).map((kind) => {
          const move = kind === "movement";
          if (!move && !acceptsTouch(roleOf(d))) return null;
          const TriggerIcon = move ? Route : Hand;
          return (
            <button
              type="button"
              className="sharedLink"
              key={kind}
              aria-label={move ? "Edit shared movement" : "Edit shared touch"}
              onClick={() => {
                c.chooseType(d.id, true);
                c.expand(c.demo.id === "3B" ? "actions" : kind);
              }}
            >
              <TriggerIcon />
              <span>
                <small>{move ? "When the game runs" : "When the player touches me"}</small>
                {move ? roleOf(d) : effectsOf(d).join(" + ") || "Choose an effect"}
              </span>
              <ChevronRight />
            </button>
          );
        })}
      </div>
      {Object.keys(d.props).length > 0 && (
        <Section title="Instance values" icon={Braces} tone="teal">
          <p>
            {Object.keys(i.props).length
              ? "Reset uses the type value again."
              : "These values come from the type until you change them."}
          </p>
          <Properties
            levels={c.game.levels}
            defaults={d.props}
            values={i.props}
            labels={short}
            change={(props) => c.patch({ props })}
          />
        </Section>
      )}
      <Section title="Position" icon={Move} tone="blue">
        <div className="fieldPair">
          <Field
            label="X"
            value={i.x}
            change={(x) =>
              c.patch({ x: Math.max(0, Math.min(Number(x), i.screen ? 384 : c.level.width)) })
            }
          />
          <Field
            label="Y"
            value={i.y}
            change={(y) =>
              c.patch({ y: Math.max(0, Math.min(Number(y), i.screen ? 216 : c.level.height)) })
            }
          />
        </div>
        <button type="button" className="soft wide" onClick={() => c.stamp(d.id, "move")}>
          <MapPin />
          Move by tap
        </button>
        <Field
          label="Screen layer"
          value={i.screen}
          change={(v) =>
            c.patch({
              screen: Boolean(v),
              x: Math.max(0, Math.min(i.x + (v ? -c.cam : c.cam), v ? 384 : c.level.width)),
              y: Math.max(0, Math.min(i.y + (v ? -c.top : c.top), v ? 216 : c.level.height)),
            })
          }
        />
        <OrientationTools def={d} item={i} change={(orientation) => c.patch({ orientation })} />
        {hero && !i.screen && driver !== i && (
          <button
            type="button"
            className="soft wide"
            onClick={() =>
              c.change((l) => {
                l.controller = i.id;
              })
            }
          >
            Control this instance
          </button>
        )}
        {hero && !Object.keys(c.level.ground).length && (
          <button
            type="button"
            className="soft wide"
            onClick={() =>
              c.change((l) => {
                for (let x = c.cam; x < c.cam + 384; x += 16)
                  for (let y = 176; y < 216; y += 16) l.ground[cell(x, y + c.top)] = "Grass";
              })
            }
          >
            Add grass floor
          </button>
        )}
      </Section>
      <Section title="Make unique" icon={Box}>
        <p>Give {name} a new type with its own behaviours, art and Python.</p>
        <button type="button" className="soft wide" onClick={c.unique}>
          Make unique
        </button>
      </Section>
    </>
  );
}
function Type({ d }: { d: Definition }) {
  const c = useLab();
  const count = c.groups.length;
  return (
    <>
      <div className="sharedNote">
        <Boxes />
        <span>
          <b>
            Shared by {c.total} {c.total === 1 ? "instance" : "instances"}
            {count > 0 ? ` in ${count}${count === 1 ? " level" : " levels"}` : ""}
          </b>
          <small>Behaviours, artwork and Python change together.</small>
        </span>
      </div>
      <Triggers d={d} />
      <Section title="Type properties" icon={Braces}>
        <Field
          label="Type name"
          value={d.name}
          change={(v) => c.redefine({ name: String(v).trim() || d.art })}
        />
        <Properties
          scope={d}
          edit={c.edit}
          levels={c.game.levels}
          defaults={d.props}
          omit={partsOf(d).flatMap((p) => settingsOf(d, p))}
          change={(props) => c.redefine({ props })}
        />
      </Section>
      <Section title="Artwork" icon={Palette}>
        <OrientationTools def={d} change={(orientation) => c.redefine({ orientation })} />
        {["Player", "Explorer"].includes(d.behavior) && !d.pixels && (
          <label className="field">
            Player look
            <select value={d.art} onChange={(e) => c.redefine({ art: e.target.value as Art })}>
              {artNames.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </label>
        )}
        {d.behavior !== "Button" && d.behavior !== "Label" && (
          <button type="button" className="wide soft" onClick={() => c.draw(d)}>
            Edit artwork
          </button>
        )}
      </Section>
      <Section title="Instances across levels" icon={MapPin}>
        <Placements d={d} />
      </Section>
    </>
  );
}
export function Objects() {
  const c = useLab();
  const { def: d, item: i } = c;
  if (!d || c.showList) return <TypeList />;
  const target = c.selected ?? c.instances[0];
  const name = i ? copyName(i, d) : d.name;
  const twin = c.demo.id === "1A";
  const inCode = c.mode === "Python";
  return (
    <div className="objectPanel" key={i?.id ?? d.id}>
      <div className="scopeHead" data-scope={i ? "instance" : "type"}>
        <div className="lineRow">
          <button
            type="button"
            className="goBack"
            aria-label="All object types"
            onClick={() => {
              c.stop();
              c.list(true);
            }}
          >
            <ArrowLeft />
          </button>
          <Icon def={d} i={i} />
          <span>
            <small>{i ? "Instance" : "Object type"}</small>
            <strong>{name}</strong>
          </span>
          {!twin &&
            (i ? (
              <button
                type="button"
                className="switchScope"
                onClick={() => c.chooseType(d.id, true)}
              >
                Edit type
              </button>
            ) : (
              <button type="button" className="switchScope" onClick={() => c.open("library")}>
                <Plus />
                Library
              </button>
            ))}
        </div>
        {twin && (
          <div className="scopeTabs">
            <button type="button" aria-pressed={!i} onClick={() => c.chooseType(d.id, true)}>
              <Boxes />
              Type · {d.name}
            </button>
            <button
              type="button"
              aria-pressed={!!i}
              disabled={!target}
              onClick={() => target && c.chooseInstance(target)}
            >
              <Box />
              {target ? copyName(target, d) : "No instance"}
            </button>
          </div>
        )}
      </div>
      <div className="objectScroll" key={i?.id ?? d.id}>
        {c.batch && (
          <div className="placeBox">
            {c.batch === "row" ? (
              <label className="field">
                How many?
                <input
                  key={c.count}
                  type="number"
                  min="2"
                  max="20"
                  defaultValue={c.count}
                  onBlur={(e) => {
                    const v = Math.max(2, Math.min(20, Math.round(Number(e.target.value)) || 2));
                    e.target.value = String(v);
                    c.howMany(v);
                  }}
                />
              </label>
            ) : null}
            <b>
              {c.batch === "row"
                ? c.corner
                  ? "Tap the end of the row"
                  : "Tap the start of the row"
                : c.batch === "repeat"
                  ? `Tap anywhere to stamp ${d.name}`
                  : c.batch === "move"
                    ? "Tap the new position"
                    : `Tap to place ${d.name}`}
            </b>
            <p>{c.instances.length} on this level</p>
          </div>
        )}
        {!i && c.collapsed && c.instances.length > 0 && (
          <div className="instanceStrip">
            {c.instances.map((obj) => (
              <InstanceKey key={obj.id} i={obj} l={c.level} />
            ))}
          </div>
        )}
        {i ? <Instance d={d} i={i} /> : <Type d={d} />}
      </div>
      <div className="fixedActions">
        {c.batch ? (
          <button type="button" className="wide" onClick={c.stop}>
            <Check />
            Done placing
          </button>
        ) : i ? (
          <>
            <button type="button" onClick={() => c.paste(i, true)}>
              <CopyPlus />
              Duplicate
            </button>
            <button
              type="button"
              className="soft"
              onClick={() => {
                c.copy(i);
              }}
            >
              <Copy />
              {c.clipboard?.id === i.id ? "Copied" : "Copy"}
            </button>
            <button type="button" className="soft danger" onClick={c.remove}>
              <Trash2 />
              Delete
            </button>
          </>
        ) : inCode ? (
          <button type="button" className="wide" onClick={() => c.view("Canvas")}>
            Back to canvas
          </button>
        ) : (
          <>
            <button type="button" onClick={() => c.stamp(d.id)}>
              <Plus />
              Place one
            </button>
            <button type="button" className="soft" onClick={() => c.stamp(d.id, "repeat")}>
              Stamp
            </button>
            <button type="button" className="soft" onClick={() => c.stamp(d.id, "row")}>
              Row
            </button>
          </>
        )}
      </div>
    </div>
  );
}
