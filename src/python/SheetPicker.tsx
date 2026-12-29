import { Check, ChevronDown, Gamepad2, Layers3 } from "lucide-react";
import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import { image } from "../editor/art";
import { effectsOf, roleOf } from "../editor/behaviors";
import type { Definition, Game, Level } from "../editor/model";
import { Thumb } from "../editor/ui";
import { inspect } from "./inspect";

type Owner = Game | Level | Definition;
function SheetLabel({ owner }: { owner: Owner }) {
  const object = "behavior" in owner ? owner : undefined;
  const n = useMemo(() => inspect(owner.code).handlers.length, [owner.code]);
  const b =
    object && !("local" in owner)
      ? Object.keys(object.helpers ?? {}).length +
        effectsOf(object).length +
        Number(!object.scriptedRole && roleOf(object) !== "Still")
      : 0;
  const game = "levels" in owner;
  return (
    <>
      <i aria-hidden="true">
        {object ? <Thumb img={image(object)} /> : game ? <Gamepad2 /> : <Layers3 />}
      </i>
      <div className="ownerName">
        <small>
          {"local" in owner ? "Instance" : object ? "Object type" : game ? "Game" : "Level"}
        </small>
        <strong>{owner.name}</strong>
      </div>
      <div className="ownerCounts">
        <small>
          {b} {b === 1 ? "behaviour" : "behaviours"}
        </small>
        <small>
          {n} {n === 1 ? "Python event" : "Python events"}
        </small>
      </div>
    </>
  );
}

export function SheetPicker({
  current,
  owners,
  choose,
}: {
  current: Owner;
  owners: Owner[];
  choose: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const picker = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const root = picker.current!;
    const outside = (e: Event) => {
      if (!root.contains(e.target as Node)) setOpen(false);
    };
    root.querySelector<HTMLButtonElement>('[aria-current="true"]')?.focus();
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("focusin", outside);
    };
  }, [open]);
  function keyDown(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.key === "Escape" && open) {
      e.stopPropagation();
      setOpen(false);
      button.current?.focus();
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return setOpen(true);
      const rows = Array.from(
        picker.current!.querySelectorAll<HTMLButtonElement>(".ownerMenu button"),
      );
      const index = rows.indexOf(document.activeElement as HTMLButtonElement);
      rows[(index + (e.key === "ArrowDown" ? 1 : -1) + rows.length) % rows.length]?.focus();
    }
  }
  return (
    <div className="sheetPicker" ref={picker}>
      <button
        className="sheetOwner"
        type="button"
        onKeyDown={keyDown}
        ref={button}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span className="srOnly">Event sheet</span>
        <SheetLabel owner={current} />
        <ChevronDown aria-hidden="true" />
      </button>
      {open && (
        <section className="ownerMenu" aria-label="Event sheets">
          {owners.map((o) => (
            <button
              type="button"
              onKeyDown={keyDown}
              key={o.id}
              data-owner={o.id}
              aria-current={o.id === current.id}
              onClick={() => {
                setOpen(false);
                button.current?.focus();
                choose(o.id);
              }}
            >
              <SheetLabel owner={o} />
              {o.id === current.id && <Check aria-hidden="true" />}
            </button>
          ))}
        </section>
      )}
    </div>
  );
}
