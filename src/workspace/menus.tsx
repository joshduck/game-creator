import { CopyPlus, Ruler, Trash2, X } from "lucide-react";
import { type ReactNode, useLayoutEffect, useRef } from "react";
import { bound } from "../editor/Canvas";
import { duplicateLevel } from "../editor/model";
import { Field } from "../editor/ui";
import { useStudio } from "./model";

type ToolName = "Pan" | "Select" | "Place object" | "Draw map" | "Background";
export type ToolState = { visible: boolean; menu?: Menu; choose: (name?: Menu) => void };
export type Menu = ToolName | "Map size" | "Tile properties" | "Levels" | "Object types";
type Pick = (name?: Menu) => void;
export function Popup({
  name,
  choose,
  children,
  title = name,
}: {
  name: Menu;
  choose: Pick;
  children: ReactNode;
  title?: string;
}) {
  const inner = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = inner.current!;
    const stage = document.querySelector(".stagePanel");
    function fit() {
      const anchor =
        document.querySelector('[data-menu="' + name + '"]') ?? document.querySelector(".mapTools");
      const rect = anchor?.getBoundingClientRect();
      if (!rect) return;
      const top = Math.max(8, Math.min(rect.bottom + 6, innerHeight - 380));
      const edge = Math.min(innerWidth, stage?.getBoundingClientRect().right ?? innerWidth);
      el.style.left = Math.max(8, Math.min(edge - el.offsetWidth - 8, rect.left)) + "px";
      el.style.top = top + "px";
      el.style.maxHeight = innerHeight - top - 10 + "px";
    }
    el.showModal();
    fit();
    // WebKit can finish reflowing the stage after the window resize event.
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    if (stage) observer.observe(stage);
    window.addEventListener("resize", fit);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", fit);
      el.close();
    };
  }, [name]);
  return (
    <dialog
      className="flyout toolFly"
      ref={inner}
      aria-label={title}
      data-which={name}
      onCancel={() => choose()}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) {
          const rect = e.currentTarget.getBoundingClientRect();
          if (
            e.clientX < rect.left ||
            e.clientX > rect.right ||
            e.clientY < rect.top ||
            e.clientY > rect.bottom
          )
            choose();
        }
      }}
    >
      <div className="lineRow">
        <h2>{title}</h2>
        <button
          type="button"
          className="plain square"
          aria-label="Close menu"
          onClick={() => choose()}
        >
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function LevelActions({ choose }: { choose?: Pick }) {
  const c = useStudio(),
    { level } = c;
  function copy() {
    const clone = duplicateLevel(c.game, level);
    c.edit((g) => {
      g.levels.push(clone);
    });
    c.go(clone.id);
  }
  function remove() {
    if (!confirm("Delete " + level.name + " and everything in it? You can undo this.")) return;
    const next = c.game.levels.find((l) => l !== level);
    if (next) {
      c.edit((g) => {
        g.levels = g.levels.filter((l) => l.id !== level.id);
      });
      c.go(next.id);
    }
  }
  return (
    <div className="menuRow">
      <button type="button" className="soft" onClick={copy}>
        <CopyPlus />
        Duplicate Level
      </button>
      {choose && (
        <button type="button" className="soft" onClick={() => choose("Map size")}>
          <Ruler />
          Size
        </button>
      )}
      <button type="button" className="danger" onClick={remove} disabled={c.game.levels.length < 2}>
        <Trash2 />
        Delete
      </button>
    </div>
  );
}
export function Size({ choose }: { choose?: Pick }) {
  const c = useStudio();
  return (
    <>
      <p>One screen is 384 × 216 pixels. Increase either size to scroll further.</p>
      <div className={choose ? "fieldPair" : undefined}>
        {(["width", "height"] as const).map((k) => (
          <Field
            key={k}
            label={k === "width" ? "Width" : "Height"}
            value={c.level[k]}
            change={(v) =>
              c.change((l) => {
                const wide = k === "width";
                l[k] = Math.max(
                  bound(Number(v), 10000000),
                  l.items.reduce((n, i) => Math.max(n, wide ? i.x : i.y), wide ? 384 : 216),
                );
              })
            }
          />
        ))}
      </div>
      {choose && (
        <button type="button" onClick={() => choose()}>
          Done
        </button>
      )}
    </>
  );
}
