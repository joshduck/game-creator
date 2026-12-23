import {
  Check,
  ChevronDown,
  Eraser,
  Hand,
  Images,
  Layers3,
  MousePointer2,
  Paintbrush,
  Plus,
  X,
} from "lucide-react";
import { useEffect } from "react";
import { tileImage } from "../../src/editor/art";
import { Thumb } from "../../src/editor/ui";
import type { ToolState } from "../map/studio";
import { type Menu, Options, Popup } from "../map/tools";
import { ManageLevels } from "../panels/flyouts";
import { useLab } from "../panels/model";
import { Icon } from "../panels/objects";

type Props = ToolState & { bar: boolean };

import { GameTools, Objects, Tiles } from "../../src/workspace/pickers";

export { GameTools, Objects, Tiles };

const labels = { "Place object": "Add an object", "Draw map": "Map" };
export function Toolbar(props: Props) {
  const { bar, menu, choose, visible } = props;
  const c = useLab(),
    d = visible ? c.def : undefined;
  const active: Menu | "Erase" =
    c.tool === "Hand"
      ? "Pan"
      : c.tool === "Erase"
        ? "Erase"
        : c.tool !== "Select"
          ? "Draw map"
          : c.batch
            ? "Place object"
            : "Select";
  const busy = !!c.batch || active === "Erase" || active === "Draw map";
  const shelf =
    bar &&
    (menu === "Place object" ||
      menu === "Draw map" ||
      menu === "Pan" ||
      menu === "Select" ||
      menu === "Background");
  const name = bar ? "B · Tool bar" : "A · Flyout";
  useEffect(() => {
    document.title = name + " · Studio Lab";
  }, [name]);
  function toggle(key: Menu) {
    if (key === "Pan") c.setTool("Hand");
    else if (
      key === "Select" ||
      key === "Background" ||
      (key === "Draw map" && active !== "Draw map") ||
      (key === "Place object" && active !== "Place object")
    )
      c.stop();
    choose(menu === key ? undefined : key);
  }
  function stamp(id: string) {
    c.stamp(id, "repeat");
    choose(bar ? "Place object" : undefined);
  }
  function done() {
    c.stop();
    choose();
  }
  function tool(key: "Pan" | "Select" | "Draw map" | "Background", Glyph: typeof Hand) {
    const title = key === "Draw map" ? "Map" : key;
    return (
      <button
        type="button"
        className="plain toolKey"
        data-menu={key}
        aria-label={title}
        aria-expanded={menu === key}
        aria-pressed={active === key}
        onClick={() => toggle(key)}
      >
        {key === "Draw map" && active === key ? (
          <Thumb img={tileImage(c.game, c.tile)} />
        ) : (
          <Glyph />
        )}
        <span>{title}</span>
      </button>
    );
  }
  const choices =
    menu === "Levels" ? (
      <ManageLevels />
    ) : menu === "Place object" ? (
      <Objects stamp={stamp} />
    ) : menu === "Draw map" ? (
      <Tiles {...props} />
    ) : menu ? (
      <Options name={menu} choose={choose} selected={visible} shelf={shelf} />
    ) : null;
  return (
    <>
      <section className="mapTools quickTools shelfTools" data-busy={busy} aria-label="Map tools">
        <button
          type="button"
          className="levelFirst plain"
          data-menu="Levels"
          aria-label="Levels"
          aria-expanded={menu === "Levels"}
          title={c.level.name}
          onClick={() => toggle("Levels")}
        >
          <Layers3 />
          <span>{c.level.name}</span>
          <ChevronDown />
        </button>
        {tool("Pan", Hand)}
        {tool("Select", MousePointer2)}
        <div
          className="addSplit"
          data-menu="Place object"
          data-active={active === "Place object" || menu === "Place object"}
        >
          <button
            type="button"
            aria-label={"+ " + (d?.name ?? "Add")}
            aria-pressed={active === "Place object"}
            title={d ? "Stamp " + d.name : "Add an object"}
            onClick={() => (d ? stamp(d.id) : toggle("Place object"))}
          >
            {d && c.batch ? <Icon def={d} /> : <Plus />}
            <span>
              {c.batch && d ? "+ " : ""}
              {d?.name ?? "Add"}
            </span>
          </button>
          <button
            type="button"
            className="changeType"
            title="Choose object type"
            aria-label="Choose object type"
            aria-expanded={menu === "Place object"}
            onClick={() => toggle("Place object")}
          >
            <ChevronDown />
          </button>
        </div>
        {tool("Draw map", Paintbrush)}
        <button
          type="button"
          className="plain toolKey eraseKey"
          aria-pressed={active === "Erase"}
          onClick={() => {
            choose();
            if (active === "Erase") c.stop();
            else c.setTool("Erase");
          }}
        >
          <Eraser />
          <span>Erase</span>
        </button>
        {tool("Background", Images)}
        {busy && (
          <button type="button" className="plain toolKey doneKey" onClick={done}>
            <Check />
            <span>Done</span>
          </button>
        )}
      </section>
      {menu &&
        (shelf ? (
          <section className="pickBar" data-which={menu} aria-label={menu + " options"}>
            {choices}
            <button
              className="closeBar"
              type="button"
              aria-label="Close submenu"
              title="Close submenu"
              onClick={() => choose()}
            >
              <X />
            </button>
          </section>
        ) : (
          <Popup
            key={menu}
            name={menu}
            choose={choose}
            title={menu === "Place object" || menu === "Draw map" ? labels[menu] : menu}
          >
            {choices}
          </Popup>
        ))}
    </>
  );
}
