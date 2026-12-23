import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  Images,
  Layers3,
  LibraryBig,
  Paintbrush,
  Palette,
  Plus,
  X,
} from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { type Batch, blank, useLab } from "./model";
import { Icon } from "./objects";
import { Scene } from "./world";

export function MapBar() {
  const c = useLab();
  return (
    <div className="mapBar">
      <button
        type="button"
        className="addHere"
        data-anchor="types"
        aria-haspopup="dialog"
        onClick={() => c.open("types")}
      >
        <Plus />
        Add object
        <ChevronDown />
      </button>
      <button
        type="button"
        className="plain"
        aria-pressed={c.panel === "Map"}
        onClick={() => c.section("Map")}
      >
        <Paintbrush />
        Draw map
      </button>
      <button
        type="button"
        className="plain"
        aria-pressed={c.panel === "Backdrops"}
        onClick={() => c.section("Backdrops")}
      >
        <Images />
        Background
      </button>
      <button
        type="button"
        className="plain"
        data-anchor="levels"
        aria-haspopup="dialog"
        aria-pressed={c.panel === "Levels"}
        onClick={() => c.open("levels")}
      >
        <Layers3 />
        Levels
        <ChevronDown />
      </button>
    </div>
  );
}
function AddObject() {
  const c = useLab();
  const [kind, how] = useState<Batch>(
    c.demo.id === "2A" ? "repeat" : c.demo.id === "2B" ? "row" : "single",
  );
  return (
    <>
      <div className="ways">
        {(["single", "repeat", "row"] as const).map((k) => (
          <button
            type="button"
            className="plain"
            key={k}
            aria-pressed={kind === k}
            onClick={() => how(k)}
          >
            {{ single: "One", repeat: "Stamp", row: "Row" }[k]}
          </button>
        ))}
      </div>
      <p>
        Choose a type, then{" "}
        {kind === "single"
          ? "tap to place one instance."
          : kind === "repeat"
            ? "tap to place each instance."
            : "tap the start and end of your row."}
      </p>
      <div className="flyList typeGrid">
        {c.types.map((d) => {
          const count = c.level.items.filter((i) => i.object === d.id).length;
          return (
            <button
              type="button"
              key={d.id}
              className="typeChip"
              aria-label={"Add " + d.name}
              onClick={() => c.stamp(d.id, kind)}
            >
              <Icon def={d} />
              <span>
                {d.name}
                <small>{count} here</small>
              </span>
            </button>
          );
        })}
      </div>
      <div className="flyFoot">
        <button
          type="button"
          className="soft"
          onClick={() => {
            c.nextBatch(kind);
            c.open("library");
          }}
        >
          <LibraryBig />
          From library
        </button>
        <button type="button" className="soft" onClick={() => c.draw(blank(), kind)}>
          <Palette />
          Draw new
        </button>
      </div>
    </>
  );
}
export function ManageLevels() {
  const c = useLab();
  function move(index: number, offset: number) {
    c.edit((g) => {
      const [scene] = g.levels.splice(index, 1);
      if (scene) g.levels.splice(index + offset, 0, scene);
    });
  }
  return (
    <>
      <p>The game starts at the first level. Tap a level to open its settings.</p>
      <div className="flyList">
        {c.game.levels.map((l, n) => (
          <div key={l.id} className="flyRow">
            <button
              type="button"
              className="levelKey"
              aria-label={"Open level " + l.name}
              aria-pressed={c.level === l}
              onClick={() => c.go(l.id)}
            >
              <Scene level={l} game={c.game} />
              <span>
                <b>
                  {n + 1} · {l.name}
                </b>
                <small>
                  {n === 0 ? "Starts here · " : ""}
                  {l.items.length} instances
                </small>
              </span>
            </button>
            <button
              type="button"
              className="plain stepOrder"
              disabled={n === 0}
              aria-label={"Move " + l.name + " up"}
              onClick={() => move(n, -1)}
            >
              <ArrowUp />
            </button>
            <button
              type="button"
              className="plain stepOrder"
              disabled={n === c.game.levels.length - 1}
              aria-label={"Move " + l.name + " down"}
              onClick={() => move(n, 1)}
            >
              <ArrowDown />
            </button>
          </div>
        ))}
      </div>
      <div className="flyFoot">
        <button type="button" className="wide" onClick={c.newLevel}>
          <Plus />
          New level
        </button>
      </div>
    </>
  );
}
export function Flyout() {
  const c = useLab();
  const ref = useRef<HTMLDialogElement>(null);
  const kind = c.modal;
  useLayoutEffect(() => {
    const el = ref.current!;
    function fit() {
      const rect = document.querySelector('[data-anchor="' + kind + '"]')?.getBoundingClientRect();
      if (!rect) return;
      const left = kind === "types" ? rect.left : rect.right - el.offsetWidth;
      el.style.left = Math.max(8, Math.min(innerWidth - el.offsetWidth - 8, left)) + "px";
      const y = Math.max(8, Math.min(rect.bottom + 6, innerHeight - 345));
      el.style.top = y + "px";
      el.style.maxHeight = innerHeight - y - 10 + "px";
    }
    el.showModal();
    fit();
    window.addEventListener("resize", fit);
    return () => {
      window.removeEventListener("resize", fit);
      el.close();
    };
  }, [kind]);
  const close = () => c.open(undefined);
  const title = kind === "types" ? "Add object" : "Levels";
  return (
    <dialog
      aria-label={title}
      className="flyout"
      ref={ref}
      onCancel={close}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) {
          const r = e.currentTarget.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            close();
        }
      }}
    >
      <div className="lineRow">
        <h2>{title}</h2>
        <button type="button" className="plain square" aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {kind === "types" ? <AddObject /> : <ManageLevels />}
    </dialog>
  );
}
