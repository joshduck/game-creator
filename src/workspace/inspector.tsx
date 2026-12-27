import {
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
  Gamepad2,
  Hand,
  Layers3,
  Move,
  Palette,
  Route,
  Trash2,
  X,
} from "lucide-react";
import { type ReactNode, useLayoutEffect, useMemo, useRef, useState } from "react";
import { artFrames } from "../editor/art";
import {
  acceptsTouch,
  behaviorKeys,
  choosePlayer,
  effectsOf,
  hasGravity,
  info,
  partsOf,
  type Role,
  roleOf,
  roles,
  settingsOf,
  togglePart,
} from "../editor/behaviors";
import { CodeSection, Section } from "../editor/Inspector";
import {
  type Art,
  artNames,
  cell,
  copyName,
  type Definition,
  type Effect,
  effects,
  type Item,
} from "../editor/model";
import { OrientationTools } from "../editor/Orientation";
import { renameChoice } from "../editor/propertyKinds";
import { depth, ordered, plane } from "../editor/stack";
import { Field, Properties } from "../editor/ui";
import { inspect } from "../python/inspect";
import { Defaults, Icon, short } from "./fields";
import { player, useStudio } from "./model";

export function Events({ d }: { d: Definition }) {
  const c = useStudio(),
    role = roleOf(d),
    active = effectsOf(d);
  function choose(part: Role | Effect) {
    if (part === role) return;
    const movement = roles.some((r) => r === part);
    if (
      movement &&
      !acceptsTouch(part as Role) &&
      active.length &&
      !confirm("Switching to " + part + " removes " + active.join(" and ") + ". Continue?")
    )
      return;
    c.edit((g) => {
      const obj = g.objects[d.id]!;
      if (movement) delete obj.scriptedRole;
      togglePart(obj, part, !active.some((a) => a === part));
      delete obj.contact;
      delete obj.reward;
    });
    if (movement) c.expand(null);
  }
  const cards = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (c.trigger)
      cards.current
        ?.querySelector<HTMLElement>('[aria-expanded="true"]')
        ?.scrollIntoView({ block: "nearest" });
  }, [c.trigger]);
  return (
    <div className="triggers" ref={cards}>
      {(["movement", "contact"] as const).map((kind) => {
        const moving = kind === "movement",
          open = c.trigger === kind;
        if (moving && d.scriptedRole) return null;
        if (!moving && !acceptsTouch(role)) return null;
        const title = moving ? "When the game runs" : "When the player touches me",
          Glyph = moving ? Route : Hand;
        return (
          <div key={kind} className={"trigger " + kind}>
            <div className={import.meta.env.PANEL_LAB ? "legacyTrigger" : "eventHeader ruleHeader"}>
              <button
                className="ruleChoice"
                type="button"
                aria-label={title}
                aria-expanded={open}
                onClick={() => c.expand(open ? null : kind)}
              >
                <Glyph />
                <span>
                  <small>{title}</small>
                  <strong>
                    <ArrowRight />
                    {moving
                      ? role === "Still"
                        ? "Stay still"
                        : role
                      : active.join(" + ") || "Choose an effect"}
                  </strong>
                </span>
                {open ? <ChevronDown /> : <ChevronRight />}
              </button>
            </div>
            {open && (
              <div className="choiceBody">
                <p>
                  {moving
                    ? "Choose one movement or role."
                    : "Choose one or more. Tap again to remove."}
                </p>
                <div className="options">
                  {(moving ? roles : effects).map((p) => {
                    const on = p === role || active.some((a) => a === p);
                    return (
                      <button
                        type="button"
                        aria-pressed={on}
                        aria-label={p}
                        key={p}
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
              </div>
            )}
            {(moving ? [role] : active).map((p) => (
              <Defaults part={p} key={p} />
            ))}
          </div>
        );
      })}
      {acceptsTouch(role) && !player(c.game, c.level) && (
        <p>Choose a player in Level properties to trigger player events.</p>
      )}
      {d.contact && <p>Changing behaviours will replace the old touch rule.</p>}
    </div>
  );
}
function TypeFields({ d, simple }: { d: Definition; simple: boolean }) {
  const c = useStudio();
  const common = simple && !import.meta.env.PANEL_LAB;
  const flat = simple && c.level.perspective && c.level.perspective !== "Platform";
  const solid = (
    <Field label="Solid" value={!!d.solid} change={(v) => c.redefine({ solid: Boolean(v) })} />
  );
  const overrides = behaviorKeys(d).filter((key) =>
    c.groups.some((group) => group.items.some((i) => Object.hasOwn(i.props, key))),
  );
  return (
    <>
      {simple && overrides.length > 0 && (
        <p className="instanceNote">
          Some instances have older values for {overrides.join(", ")}. Changing one of these
          settings updates it for every {d.name}.
        </p>
      )}
      {!simple && (
        <div className="sharedNote">
          <Boxes />
          <span>
            Shared by {c.total} {c.total === 1 ? "instance" : "instances"} across {c.groups.length}{" "}
            {c.groups.length === 1 ? "level" : "levels"}
          </span>
        </div>
      )}
      {(!simple || import.meta.env.PANEL_LAB) && <Events d={d} />}
      <Section title="Type properties" icon={Braces}>
        <Field
          label="Type name"
          value={d.name}
          change={(v) => c.redefine({ name: String(v).trim() || d.name })}
        />
        <Properties
          context={c}
          scope={d}
          levels={c.game.levels}
          defaults={d.props}
          edit={c.edit}
          labels={
            d.scriptedEdges
              ? {
                  vx: "speed_x",
                  vy: "speed_y",
                  ax: "Horizontal acceleration",
                  ay: "Vertical acceleration",
                }
              : undefined
          }
          omit={[
            ...partsOf(d)
              .filter((p) => !d.scriptedRole || p !== roleOf(d))
              .flatMap((p) => settingsOf(d, p)),
            ...(d.scriptedEdges ? ["ax", "ay"].filter((key) => !d.props[key]) : []),
          ]}
          change={(props) => c.redefine({ props })}
        />
      </Section>
      {flat && (
        <Section title="Ground area" icon={Layers3} tone="blue">
          {solid}
          <label className="field">
            Draw layer
            <select
              value={d.layer ?? "World"}
              onChange={(e) => c.redefine({ layer: e.target.value as Definition["layer"] })}
            >
              {["Ground", "World", "Foreground"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          {(["footWidth", "footDepth"] as const).map((k) => (
            <label className="field" key={k}>
              {k === "footWidth" ? "Width in tiles" : "Depth in tiles"}
              <select
                value={d[k] ?? 1}
                onChange={(e) => c.redefine({ [k]: Number(e.target.value) })}
              >
                {[0.25, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10, 12].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
          ))}
          <small>
            {c.level.perspective === "Isometric"
              ? "The base starts at the bottom tip of the picture. Turn on Solid to block the player. Select a copy to see its outline."
              : "Only this area at the feet blocks the player when Solid is on."}
          </small>
        </Section>
      )}
      <Section title="Direction" icon={Move} tone="blue">
        {(artFrames(d) >= 4 || d.directional) && (
          <>
            <Field
              label="Four directions"
              value={!!d.directional}
              change={(v) => c.redefine({ directional: Boolean(v) })}
            />
            {d.directional && (
              <small>Each set of four frames faces ↘ ↙ ↖ ↗. Turn to change the view.</small>
            )}
          </>
        )}
        {!flat && solid}
        {common && (
          <Field
            label="Gravity"
            value={hasGravity(d)}
            change={(gravity) => c.redefine({ gravity: Boolean(gravity) })}
          />
        )}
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
        <OrientationTools def={d} change={(orientation) => c.redefine({ orientation })} />
      </Section>
    </>
  );
}
function StackButtons({ item }: { item: Item }) {
  const c = useStudio();
  const group = plane(c.game, item);
  const layer = ordered(c.level.items, player(c.game, c.level)?.id, c.level, c.game).filter(
    (x) =>
      plane(c.game, x) === group && (group !== 1 || depth(c.level, x) === depth(c.level, item)),
  );
  const index = layer.indexOf(item);
  function move(to: number) {
    const ids = layer.map((x) => x.id);
    ids.splice(index, 1);
    ids.splice(to, 0, item.id);
    const ranks = new Map(ids.map((id, n) => [id, n + 1 - ids.length]));
    c.change((l) => {
      for (const i of l.items) if (ranks.has(i.id)) i.stack = ranks.get(i.id);
    });
  }
  return (
    <Section title="Stacking order" icon={Move} tone="blue">
      {c.level.perspective && c.level.perspective !== "Platform" && plane(c.game, item) === 1 && (
        <small>Nearer objects appear in front. These buttons break ties.</small>
      )}
      <div className="zButtons">
        {["Move Up", "Move Down", "Move to Top", "Move to Bottom"].map((label, n) => {
          const to = [index + 1, index - 1, layer.length - 1, 0][n]!;
          return (
            <button
              key={label}
              className="soft"
              type="button"
              disabled={to === index || to < 0 || to >= layer.length}
              onClick={() => move(to)}
            >
              {label}
            </button>
          );
        })}
      </div>
    </Section>
  );
}
function InstanceFields({ d, i, simple }: { d: Definition; i: Item; simple: boolean }) {
  const c = useStudio();
  const shared = d.scriptedRole && d.behavior === "Button" ? [] : behaviorKeys(d);
  return (
    <>
      {simple && !import.meta.env.PANEL_LAB && (
        <div className="typeLinks">
          <button type="button" className="plain" onClick={() => c.chooseType(d.id, true)}>
            <Icon def={d} />
            <span>Type: {d.name}</span>
            <ChevronRight size={18} />
          </button>
          <button type="button" onClick={() => c.code(d.id)}>
            <CodeXml size={18} /> Edit Type Code
          </button>
          {d.behavior !== "Label" && d.behavior !== "Button" && (
            <button
              type="button"
              onClick={() => {
                c.chooseType(d.id, true);
                c.draw(d);
              }}
            >
              <Palette size={18} /> Edit Type Pixels
            </button>
          )}
        </div>
      )}
      {simple && (
        <div className="instanceIdentity">
          {!import.meta.env.PANEL_LAB && (
            <button type="button" className="wide" onClick={() => c.code(i.id)}>
              <CodeXml size={18} />
              Edit Instance Code
            </button>
          )}
          <Field
            label="Instance name"
            value={copyName(i, d)}
            change={(v) => c.patch({ name: String(v).trim() || undefined })}
          />
          {!i.screen &&
            !import.meta.env.PANEL_LAB &&
            (i === player(c.game, c.level) ? (
              <div className="playerBadge">
                <Gamepad2 size={18} /> Player for this level
              </div>
            ) : (
              <button
                type="button"
                className="soft wide"
                onClick={() => c.change((l) => choosePlayer(l, i.id))}
              >
                <Gamepad2 size={18} /> Make this the player
              </button>
            ))}
        </div>
      )}
      {(!simple || import.meta.env.PANEL_LAB) && (
        <div className="instanceNote">
          <b>Only {copyName(i, d)}</b>
          <p>Choose Edit type to change how every {d.name} behaves.</p>
          {!simple &&
            (["movement", "contact"] as const).map((k) => {
              const moving = k === "movement",
                Glyph = moving ? Route : Hand;
              if (!moving && !acceptsTouch(roleOf(d))) return null;
              return (
                <button
                  type="button"
                  key={k}
                  className="sharedLink"
                  aria-label={moving ? "Edit shared movement" : "Edit shared touch"}
                  onClick={() => {
                    c.chooseType(d.id, true);
                    c.expand(k);
                  }}
                >
                  <Glyph />
                  <span>
                    <small>{moving ? "When the game runs" : "When the player touches me"}</small>
                    {moving ? roleOf(d) : effectsOf(d).join(" + ") || "Choose an effect"}
                  </span>
                  <ChevronRight />
                </button>
              );
            })}
        </div>
      )}
      {Object.keys(d.props).some((key) => !shared.includes(key)) && (
        <Section title="Instance values" icon={Braces} tone="teal">
          <Properties
            context={c}
            levels={c.game.levels}
            defaults={d.props}
            definition={d}
            values={i.props}
            omit={shared}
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
        {d.behavior === "Player" && !i.screen && !Object.keys(c.level.ground).length && (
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
        <div className="rotationField">
          <Field
            label="Rotation"
            value={Number(i.props.rotation ?? 0)}
            change={(v) =>
              c.patch({ props: { ...i.props, rotation: ((Number(v) % 360) + 360) % 360 } })
            }
          />
          <button
            type="button"
            className="angleDial"
            aria-label="Rotation dial"
            title="Tap a direction, or press to turn 45 degrees"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const x = e.clientX - rect.left - rect.width / 2,
                y = e.clientY - rect.top - rect.height / 2;
              const degrees =
                e.detail && Math.hypot(x, y) > 5
                  ? Math.round((Math.atan2(x, -y) * 180) / Math.PI)
                  : Number(i.props.rotation ?? 0) + 45;
              c.patch({ props: { ...i.props, rotation: (degrees + 360) % 360 } });
            }}
          >
            <span style={{ transform: "rotate(" + Number(i.props.rotation ?? 0) + "deg)" }}>↑</span>
          </button>
        </div>
        <OrientationTools def={d} item={i} change={(orientation) => c.patch({ orientation })} />
        {(!simple || import.meta.env.PANEL_LAB) &&
          !i.screen &&
          ["Player", "Explorer"].includes(d.behavior) &&
          i !== player(c.game, c.level) && (
            <button
              type="button"
              className="soft wide"
              onClick={() =>
                c.change((l) => {
                  choosePlayer(l, i.id);
                })
              }
            >
              Control this instance
            </button>
          )}
      </Section>
      {!simple && (
        <Section title="Make unique" icon={Box}>
          <p>Create a separate type for this instance.</p>
          <button type="button" className="soft wide" onClick={c.unique}>
            Make unique
          </button>
        </Section>
      )}
      <div className="fixedActions">
        <button type="button" onClick={() => c.paste(i, true)}>
          <CopyPlus />
          Duplicate
        </button>
        {!simple && (
          <button type="button" className="soft" onClick={() => c.copy(i)}>
            <Copy />
            {c.clipboard?.id === i.id ? "Copied" : "Copy"}
          </button>
        )}
        <button type="button" className="soft danger" onClick={c.remove}>
          <Trash2 />
          Delete
        </button>
      </div>
    </>
  );
}
function ProjectFields() {
  const c = useStudio(),
    isGame = c.panel === "Game",
    owner = isGame ? c.game : c.level;
  return (
    <>
      <Section title={isGame ? "Game properties" : "Level properties"} icon={Braces}>
        <Field
          label="Name"
          value={owner.name}
          change={(v) => {
            const name = String(v).trim() || owner.name;
            if (isGame)
              c.edit((g) => {
                g.name = name;
              });
            else
              c.change((l, g) => {
                renameChoice(g, "level", l.name, name);
                l.name = name;
              });
          }}
        />
        <Properties
          context={c}
          scope={owner}
          levels={c.game.levels}
          defaults={owner.props}
          edit={c.edit}
          change={(props) => {
            if (isGame)
              c.edit((g) => {
                g.props = props;
              });
            else
              c.change((l) => {
                l.props = props;
              });
          }}
        />
      </Section>
      {isGame && (
        <Section title="Touch controls" icon={Gamepad2} tone="teal">
          {(["moveRight", "large"] as const).map((k) => (
            <Field
              key={k}
              label={k === "moveRight" ? "Move buttons on the right" : "Bigger buttons"}
              value={!!c.game.controls?.[k]}
              change={(v) =>
                c.edit((g) => {
                  g.controls = { ...g.controls, [k]: Boolean(v) };
                })
              }
            />
          ))}
        </Section>
      )}
    </>
  );
}
export function Inspector({
  close,
  actions,
  before,
  simple = false,
  children,
}: {
  close: () => void;
  actions?: ReactNode;
  before?: ReactNode;
  simple?: boolean;
  children?: ReactNode;
}) {
  const c = useStudio(),
    { def: d, item: i } = c,
    game = c.panel === "Game";
  const source = simple && !i ? c.owner.code : "";
  const scan = useMemo(() => (source ? inspect(source) : null), [source]);
  return (
    <section className="propertiesPanel itemProperties" aria-label="Selected item properties">
      <div className="scopeHead" data-scope={i ? "instance" : "type"}>
        <div className="lineRow">
          {d ? <Icon def={d} i={i} /> : game ? <Gamepad2 /> : <Layers3 />}
          <span>
            <small>{i ? "Instance" : d ? "Object type" : game ? "Game" : "Level"}</small>
            <strong>{d ? (i ? copyName(i, d) : d.name) : c.owner.name}</strong>
          </span>
          {(!simple || import.meta.env.PANEL_LAB) && i && d && (
            <button type="button" className="switchScope" onClick={() => c.chooseType(d.id, true)}>
              Edit type
            </button>
          )}
          {(!game || !simple || import.meta.env.PANEL_LAB) && (
            <button
              type="button"
              className="plain square"
              aria-label="Close properties"
              onClick={close}
            >
              <X />
            </button>
          )}
        </div>
      </div>
      {actions}
      <div className="objectScroll" key={i?.id ?? c.owner.id}>
        {before}
        {d ? (
          i ? (
            <>
              <InstanceFields d={d} i={i} simple={simple} />
              {simple && !import.meta.env.PANEL_LAB && <StackButtons item={i} />}
            </>
          ) : (
            <TypeFields d={d} simple={simple} />
          )
        ) : (
          <ProjectFields />
        )}
        {scan && <CodeSection scan={scan} open={(line) => c.code(c.owner.id, line)} />}
        {children}
      </div>
    </section>
  );
}

export function LevelTree({ compact, all }: { compact: boolean; all: boolean }) {
  const c = useStudio();
  const [state, set] = useState({
    revision: c.reveal,
    folded: [] as string[],
    other: "",
    shut: false,
  });
  const current =
    state.revision === c.reveal
      ? state
      : { revision: c.reveal, folded: [], other: "", shut: false };
  const { folded, other, shut } = current;
  const fold = (keys: string[]) => set({ ...current, folded: keys });
  const levels = all ? c.game.levels : [c.level];
  const box = useRef<HTMLDivElement>(null);
  const selected = c.item?.id ?? c.def?.id;
  useLayoutEffect(() => {
    const area = box.current;
    if (!area || !selected || !compact) return;
    const target = area.querySelector<HTMLElement>('[aria-current="true"]');
    if (!target) return;
    const rect = area.getBoundingClientRect(),
      item = target.getBoundingClientRect();
    if (item.top < rect.top + 44 || item.bottom > rect.bottom)
      area.scrollTop += item.top - rect.top - 48;
  }, [compact, selected]);
  return (
    <section className="outlineTree" aria-label="Level tree">
      <button type="button" className="treeTitle plain" onClick={() => c.section("Game")}>
        <Gamepad2 />
        <b>{c.game.name}</b>
        <small>Game</small>
        <ChevronRight />
      </button>
      <div className="treeScroll" ref={box}>
        {levels.map((l) => {
          const active = l === c.level,
            open = active ? !shut : other === l.id;
          const types = c.types
            .filter((d) => l.items.some((i) => i.object === d.id))
            .sort((a, b) => Number(b.id === "Slime") - Number(a.id === "Slime"));
          return (
            <div key={l.id}>
              <div className="sceneRow" data-current={active}>
                {all && (
                  <button
                    type="button"
                    className="plain square"
                    aria-label={"Browse " + l.name}
                    aria-expanded={open}
                    onClick={() => {
                      if (active) set({ ...current, shut: !shut });
                      else set({ ...current, other: open ? "" : l.id });
                    }}
                  >
                    {open ? <ChevronDown /> : <ChevronRight />}
                  </button>
                )}
                <button
                  type="button"
                  className="plain"
                  aria-label={"Inspect level " + l.name}
                  onClick={() => c.go(l.id)}
                >
                  <Layers3 />
                  <b>{l.name}</b>
                  <small>{l.items.length} here</small>
                </button>
              </div>
              {open && (
                <div className="branches">
                  {types.map((d) => {
                    const key = l.id + d.id,
                      items = l.items.filter((i) => i.object === d.id);
                    const expanded = !folded.includes(key);
                    return (
                      <div className="familyBlock" key={key}>
                        <div className="treeRow">
                          <button
                            type="button"
                            className="plain square"
                            aria-expanded={expanded}
                            aria-label={"Show " + d.name + " instances in " + l.name}
                            onClick={() =>
                              fold(expanded ? [...folded, key] : folded.filter((k) => k !== key))
                            }
                          >
                            {expanded ? <ChevronDown /> : <ChevronRight />}
                          </button>
                          <button
                            type="button"
                            className="plain"
                            aria-label={"Edit " + d.name + " type in " + l.name}
                            aria-current={
                              (compact && active && !c.item && d === c.def) || undefined
                            }
                            onClick={() => {
                              if (!active) c.go(l.id);
                              c.chooseType(d.id);
                            }}
                          >
                            <Icon def={d} />
                            <b>{d.name}</b>
                            <small>Type · {items.length}</small>
                          </button>
                        </div>
                        {expanded && (
                          <div className="leaves">
                            {items.map((i) => (
                              <button
                                type="button"
                                key={i.id}
                                className="plain"
                                aria-label={"Inspect " + copyName(i, d) + " in " + l.name}
                                aria-current={(compact && c.item === i) || undefined}
                                onClick={() => c.chooseInstance(i, l)}
                              >
                                <Icon def={d} i={i} />
                                <span>{copyName(i, d)}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {!types.length && <p>This level is empty. Use Place object above the map.</p>}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
