import {
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Gamepad2,
  GripHorizontal,
  Image,
  Layers3,
  Map as MapIcon,
  PanelTopClose,
  PanelTopOpen,
  Plus,
  Zap,
} from "lucide-react";
import { type CSSProperties, useLayoutEffect, useRef, useState } from "react";
import { effectsOf, partsOf, roleOf } from "../../src/editor/behaviors";
import { copyName, type Item, type Level } from "../../src/editor/model";
import { useLab } from "./model";
import { Icon } from "./objects";
import { RightPanel, Scene } from "./world";

function Leaf({ i, l }: { i: Item; l: Level }) {
  const c = useLab(),
    variant = c.demo.id;
  const d = c.game.objects[i.object]!,
    name = copyName(i, d);
  const note =
    variant === "3A" ? partsOf(d).join(" + ") || "Still" : variant === "4A" ? i.x + ", " + i.y : "";
  return (
    <button
      type="button"
      className="node instanceNode"
      aria-current={i === c.item || undefined}
      data-linked={!c.item && c.def === d && c.level === l && !c.showList}
      aria-label={"Inspect " + name + " in " + l.name}
      onClick={() => c.chooseInstance(i, l)}
    >
      <Icon def={d} i={i} />
      <span>{name}</span>
      {note && <small>{note}</small>}
      {(Object.keys(i.props).length > 0 || !!i.orientation) && <i title="Has its own settings" />}
    </button>
  );
}

function Branch({ l }: { l: Level }) {
  const c = useLab(),
    id = c.demo.id;
  const activeType = c.level === l && c.def ? c.type : "";
  const [manual, setManual] = useState<{ key: string; revision: number }>();
  const pinned = manual?.revision === c.reveal ? manual.key : activeType;
  const pin = (key: string) => setManual({ key, revision: c.reveal });
  const leaves = (items: Item[]) => items.map((i) => <Leaf key={i.id} l={l} i={i} />);
  if (!l.items.length)
    return (
      <button
        type="button"
        className="node emptyNode"
        onClick={() => {
          c.go(l.id);
          c.open("types");
        }}
      >
        <Plus />
        Place the first object
      </button>
    );
  if (id === "1B" || id === "2B") {
    const types = [...new Set(l.items.map((i) => i.object))];
    return (
      <>
        {types
          .sort(
            (a, b) =>
              Number(b === (id === "1B" ? "Slime" : "Star")) -
              Number(a === (id === "1B" ? "Slime" : "Star")),
          )
          .map((key) => {
            const d = c.game.objects[key]!,
              items = l.items.filter((i) => i.object === key);
            const open = pinned === key;
            return (
              <div className="familyLine" key={key}>
                {id === "1B" && (
                  <button
                    type="button"
                    aria-label={"Instances of " + d.name + " in " + l.name}
                    className="node tiny"
                    aria-expanded={open}
                    onClick={() => pin(open ? "" : key)}
                  >
                    {open ? <ChevronDown /> : <ChevronRight />}
                  </button>
                )}
                <button
                  type="button"
                  className="node family"
                  aria-label={"Inspect " + d.name + " type in " + l.name}
                  aria-current={
                    (c.level === l && d === c.def && !c.item && !c.showList) || undefined
                  }
                  onClick={() => {
                    if (c.level !== l) c.go(l.id);
                    c.chooseType(key);
                    pin(key);
                  }}
                >
                  <Icon def={d} />
                  <span>{d.name}</span>
                  {id === "1B" && <small>Type · {items.length}</small>}
                </button>
                {id === "1B" && open && <div className="subGroup">{leaves(items)}</div>}
                {id === "2B" && (
                  <>
                    <div className="numberRow">
                      {items.map((i) => (
                        <button
                          type="button"
                          className="node tiny"
                          key={i.id}
                          aria-current={c.item === i || undefined}
                          aria-label={"Inspect " + copyName(i, d) + " in " + l.name}
                          onClick={() => c.chooseInstance(i, l)}
                        >
                          #{i.number}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      className="node tiny"
                      aria-label={"Row of " + d.name + " in " + l.name}
                      onClick={() => {
                        if (l !== c.level) c.go(l.id);
                        c.stamp(key, "row");
                      }}
                    >
                      <Plus />
                    </button>
                  </>
                )}
              </div>
            );
          })}
      </>
    );
  }
  if (id === "3B" || id === "4B") {
    const by = new Map<string, Item[]>();
    for (const i of l.items) {
      const d = c.game.objects[i.object]!;
      const k =
        id === "4B" ? (i.screen ? "Screen" : "World") : effectsOf(d).join(" + ") || roleOf(d);
      if (!by.has(k)) by.set(k, []);
      by.get(k)?.push(i);
    }
    return (
      <>
        {id === "4B" && (
          <div className="subGroup">
            {(["Map", "Backdrops"] as const).map((p) => (
              <button
                type="button"
                key={p}
                className="node"
                aria-label={p + " for " + l.name}
                onClick={() => {
                  if (c.level !== l) c.go(l.id);
                  c.section(p);
                }}
              >
                {p === "Map" ? <MapIcon /> : <Image />}
                {p}
              </button>
            ))}
          </div>
        )}
        {[...by].map(([group, items]) => (
          <div key={group} className="subGroup">
            <strong>
              {id === "3B" ? <Zap /> : <Layers3 />}
              {group}
            </strong>
            {leaves(items)}
          </div>
        ))}
      </>
    );
  }
  const items = id === "4A" ? [...l.items].sort((a, b) => a.x - b.x) : l.items;
  return <div className="branchLeaves">{leaves(items)}</div>;
}

function Tree({
  height,
  setHeight,
  fold,
}: {
  height: number;
  setHeight: (n: number) => void;
  fold: () => void;
}) {
  const c = useLab();
  const request = [c.level.id, c.item?.id, c.reveal].join("/");
  const [manual, update] = useState<{ request: string; levels: Record<string, boolean> }>();
  const changed = manual?.request === request ? manual.levels : {};
  const area = useRef<HTMLDivElement>(null);
  const previous = useRef("");
  useLayoutEffect(() => {
    if (request === previous.current) return;
    previous.current = request;
    const list = area.current;
    if (!list) return;
    const current =
      (c.reveal > 0
        ? list.querySelector<HTMLElement>(
            ".instanceNode[aria-current],.numberRow [aria-current],.family[aria-current],.instanceNode[data-linked=true]",
          )
        : null) ?? list.querySelector<HTMLElement>(".onLevel > .levelLine");
    if (current) {
      const outer = list.getBoundingClientRect(),
        inner = current.getBoundingClientRect();
      const header = list.querySelector(".onLevel>.levelLine")?.getBoundingClientRect();
      if (header && inner.bottom - header.top <= outer.height)
        list.scrollTop += header.top - outer.top;
      else if (inner.top < outer.top || inner.bottom > outer.bottom)
        list.scrollTop += inner.top - outer.top - 46;
      const row = current.parentElement;
      if (row && row.scrollWidth > row.clientWidth)
        row.scrollLeft = current.offsetLeft - row.offsetLeft - 48;
    }
  }, [request, c.reveal]);
  function toggle(l: Level, wasOpen: boolean) {
    update({ request, levels: { ...changed, [l.id]: !wasOpen } });
  }
  return (
    <section className="objectTree" aria-label="Object tree">
      <div className="rootLine">
        <button
          type="button"
          className="node gameNode"
          aria-label="Game"
          aria-current={c.panel === "Game" || undefined}
          onClick={() => c.section("Game")}
        >
          <Gamepad2 />
          <span>{c.game.name}</span>
          <small>Game</small>
        </button>
        <button
          type="button"
          className="node tiny"
          aria-label={height > 45 ? "Shrink tree" : "Enlarge tree"}
          title="Resize tree"
          onClick={() => setHeight(height > 45 ? 37 : 57)}
        >
          {height > 45 ? <ChevronsDownUp /> : <ChevronsUpDown />}
        </button>
        <button
          type="button"
          className="node tiny"
          aria-label="Hide tree"
          title="Hide tree"
          onClick={fold}
        >
          <PanelTopClose />
        </button>
      </div>
      <div className="treeBody" ref={area}>
        {c.game.levels.map((l, n) => {
          const chosen = l === c.level;
          const open = changed[l.id] ?? (chosen || c.demo.id === "5B");
          return (
            <div key={l.id} className={chosen ? "levelBranch onLevel" : "levelBranch"}>
              <div className="levelLine">
                <button
                  type="button"
                  className="node tiny"
                  aria-expanded={open}
                  aria-label={"Toggle " + l.name}
                  onClick={() => toggle(l, open)}
                >
                  {open ? <ChevronDown /> : <ChevronRight />}
                </button>
                <button
                  type="button"
                  className="node levelNode"
                  aria-label={"Inspect level " + l.name}
                  aria-current={(chosen && c.panel === "Levels") || undefined}
                  onClick={() => {
                    c.go(l.id);
                    update({ request, levels: { ...changed, [l.id]: true } });
                  }}
                >
                  {c.demo.id === "5A" ? <Scene game={c.game} level={l} /> : <Layers3 />}
                  <span>
                    {n + 1} · {l.name}
                  </span>
                  <small>{l.items.length}</small>
                </button>
                {c.demo.pair === 2 && (
                  <button
                    type="button"
                    className="node tiny"
                    aria-label={"Add to " + l.name}
                    onClick={() => {
                      c.go(l.id);
                      c.open("types");
                    }}
                  >
                    <Plus />
                  </button>
                )}
              </div>
              {open && (
                <div className="levelChildren">
                  <Branch l={l} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function Inspectors() {
  const c = useLab();
  const [height, set] = useState(c.demo.id === "5B" || c.demo.id === "1B" ? 44 : 37);
  const split = useRef<HTMLDivElement>(null);
  const dragged = useRef(false);
  const resize = (v: number) => set(Math.round(Math.max(25, Math.min(61, v))));
  return (
    <div
      className="splitInspector"
      ref={split}
      style={{ "--upper": height + "%" } as CSSProperties}
      data-hidden={c.collapsed}
    >
      {!c.collapsed ? (
        <>
          <Tree height={height} setHeight={resize} fold={() => c.collapse(true)} />
          <button
            type="button"
            className="divider"
            aria-label="Resize tree and properties"
            title="Drag or tap to resize"
            onPointerDown={(e) => {
              dragged.current = false;
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (!e.currentTarget.hasPointerCapture(e.pointerId) || !split.current) return;
              const rect = split.current.getBoundingClientRect();
              const horizontal =
                getComputedStyle(split.current).gridTemplateColumns.split(" ").length > 1;
              const next = horizontal
                ? (100 * (e.clientX - rect.left)) / rect.width
                : (100 * (e.clientY - rect.top)) / rect.height;
              if (Math.abs(next - height) > 2 || dragged.current) {
                dragged.current = true;
                resize(next);
              }
            }}
            onKeyDown={(e) => {
              if (["ArrowDown", "ArrowUp", "ArrowRight", "ArrowLeft"].includes(e.key)) {
                e.preventDefault();
                resize(height + (e.key === "ArrowDown" || e.key === "ArrowRight" ? 5 : -5));
              }
            }}
            onClick={(e) => {
              if (!dragged.current || e.detail === 0) resize(height > 45 ? 37 : 57);
            }}
          >
            <GripHorizontal />
          </button>
        </>
      ) : (
        <button type="button" className="restoreTree plain" onClick={() => c.collapse(false)}>
          <PanelTopOpen />
          Show object tree
        </button>
      )}
      <RightPanel />
    </div>
  );
}
