import {
  ArrowLeftRight,
  ArrowUpFromLine,
  Box,
  Check,
  ChevronRight,
  CodeXml,
  Copy,
  FlipHorizontal2,
  Footprints,
  Gem,
  Hand,
  MousePointer2,
  Move,
  Route,
  SlidersHorizontal,
  Snowflake,
  Trash2,
  TriangleAlert,
  Wind,
} from "lucide-react";
import { useRef } from "react";
import { partsOf, settingsOf } from "../../src/editor/behaviors";
import {
  actions,
  described,
  type Focus,
  labels,
  meaning,
  motions,
  type Part,
  tools,
} from "./design";
import { useLab } from "./editor";
import { Sprite } from "./scene";

const symbols = {
  Still: Snowflake,
  Patrol: ArrowLeftRight,
  "Walk towards player": Footprints,
  "Fly towards player": Wind,
  Bounce: ArrowUpFromLine,
  Hazard: TriangleAlert,
  Collect: Gem,
};
export const icons = { move: Route, touch: Hand, tune: SlidersHorizontal, edit: Box };
export const focuses = Object.keys(tools) as Focus[];
export function Roster({ strip = false }: { strip?: boolean }) {
  const { level, def, game, choose } = useLab();
  return (
    <div className={strip ? "roster strip" : "roster"}>
      {level.items.map((i) => {
        const obj = game.objects[i.object]!;
        return (
          <button
            type="button"
            aria-label={obj.name}
            aria-pressed={obj === def}
            onClick={() => choose(i.id)}
            key={i.id}
          >
            <Sprite def={obj} />
            <span>
              {obj.name}
              {!strip && <small>{described(obj)}</small>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
export function Heading({ details = true }: { details?: boolean }) {
  const { def, open } = useLab();
  return (
    <button
      type="button"
      className="heading"
      onClick={() => open("object")}
      aria-label={`Edit ${def.name}`}
    >
      <Sprite def={def} />
      <span>
        {def.name}
        {details && <small>{described(def)}</small>}
      </span>
      <ChevronRight size={17} />
    </button>
  );
}
export function Choice({ part, short = false }: { part: Part; short?: boolean }) {
  const { def, modify } = useLab();
  const Icon = symbols[part];
  const on = def.behavior === part || def.effects?.some((p) => p === part) || false;
  return (
    <button
      type="button"
      aria-label={labels[part]}
      className={`choice${short ? " short" : ""}`}
      aria-pressed={on}
      onClick={() => modify(part)}
    >
      <Icon size={20} />
      <span>
        {labels[part]}
        {!short && (
          <small>
            {part === "Collect" && def.props.healing ? "Restore a shield" : meaning[part]}
          </small>
        )}
      </span>
      {!short && <i>{on && <Check size={14} />}</i>}
    </button>
  );
}
export function Choices({ touch = false }: { touch?: boolean }) {
  return (
    <div className={`choices ${touch ? "touch" : "motion"}`}>
      {(touch ? actions : motions).map((part) => (
        <Choice key={part} part={part} />
      ))}
    </div>
  );
}
const limits: Record<string, [string, number, number]> = {
  range: ["Patrol distance", 5, 140],
  power: ["Bounce height", 180, 600],
  speed: ["Speed", 5, 180],
  points: ["Stars", 1, 10],
  healing: ["Shields", 1, 5],
  jump_strength: ["Jump height", 220, 500],
};
export function Tune() {
  const { def, change } = useLab();
  const sliding = useRef<string | null>(null);
  const keys = partsOf(def).flatMap((p) => settingsOf(def, p));
  if (!keys.length)
    return (
      <p className="hint">Choose a movement or add Bounce or Collect to unlock settings here.</p>
    );
  return (
    <div className="sliders">
      {keys.map((key) => {
        const [name, min, max] = limits[key]!;
        const n = Number(def.props[key]);
        return (
          <label key={key}>
            <span>
              {name}
              <b>{n}</b>
            </span>
            <input
              type="range"
              aria-label={name}
              min={min}
              max={max}
              value={n}
              onPointerDown={() => {
                sliding.current = "";
              }}
              onPointerUp={() => {
                sliding.current = null;
              }}
              onPointerCancel={() => {
                sliding.current = null;
              }}
              onBlur={() => {
                sliding.current = null;
              }}
              onChange={(e) => {
                const value = Number(e.target.value);
                change(
                  (d) => {
                    d.props[key] = value;
                  },
                  { drag: sliding.current === key },
                );
                if (sliding.current !== null) sliding.current = key;
              }}
            />
          </label>
        );
      })}
    </div>
  );
}
export function ObjectTools() {
  const { def, item, change, duplicate, startPlacement, remove, open } = useLab();
  return (
    <div className="objectTools">
      <button type="button" onClick={() => startPlacement({ moving: true })}>
        <MousePointer2 />
        Move by tap
      </button>
      <button
        type="button"
        onClick={() =>
          change((_d, _g, i) => {
            i.orientation = {
              turns: 0,
              flipY: false,
              ...item.orientation,
              flipX: !item.orientation?.flipX,
            };
          })
        }
      >
        <FlipHorizontal2 />
        Flip
      </button>
      {def.id !== "Cat" && (
        <button type="button" onClick={duplicate}>
          <Copy />
          Duplicate
        </button>
      )}
      <button type="button" onClick={() => open("python")}>
        <CodeXml />
        Python
      </button>
      {def.id !== "Cat" && (
        <button className="danger" type="button" onClick={remove}>
          <Trash2 />
          Delete
        </button>
      )}
    </div>
  );
}
export function PlayerHint() {
  return (
    <p className="hint">
      <Move />
      You control the cat. Use the arrows to move and Jump to reach the stars.
    </p>
  );
}
export function Panel({ focus }: { focus: Focus }) {
  const { def } = useLab();
  if (focus === "edit") return <ObjectTools />;
  if (focus === "tune") return <Tune />;
  if (def.id === "Cat") return <PlayerHint />;
  return <Choices touch={focus === "touch"} />;
}
export function Tabs() {
  const { focus, tool, def } = useLab();
  return (
    <div className="tabs">
      {focuses
        .filter((f) => def.id !== "Cat" || f === "tune" || f === "edit")
        .map((f) => {
          const Icon = icons[f];
          return (
            <button type="button" key={f} aria-pressed={f === focus} onClick={() => tool(f)}>
              <Icon />
              {tools[f]}
            </button>
          );
        })}
    </div>
  );
}
export function Inspector() {
  const { def } = useLab();
  return (
    <section className="inspector paper" key={def.id}>
      <Heading />
      {def.id === "Cat" ? (
        <PlayerHint />
      ) : (
        <>
          <h3>Movement</h3>
          <Choices />
          <h3>When the cat touches me</h3>
          <Choices touch />
        </>
      )}
      <h3>Settings</h3>
      <Tune />
      <h3>Object</h3>
      <ObjectTools />
    </section>
  );
}
