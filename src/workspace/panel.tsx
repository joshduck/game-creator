import { Boxes, CodeXml, Layers3, Palette, Ruler, X } from "lucide-react";
import { useState } from "react";
import { tileImage } from "../editor/art";
import { Section } from "../editor/Inspector";
import { copyName, tileSettings } from "../editor/model";
import { TileSettings } from "../editor/Tiles";
import { Thumb } from "../editor/ui";
import { Icon } from "./fields";
import { Inspector } from "./inspector";
import { ManageLevels } from "./levels";
import { LevelActions, Size } from "./menus";
import { useStudio } from "./model";

function Instances() {
  const c = useStudio();
  const items = c.def ? c.instances : c.level.items;
  const [limit, show] = useState(8);
  return (
    <Section title={c.def ? "Instances in " + c.level.name : "Instances"} icon={Boxes} tone="blue">
      {!items.length && <small>No instances in this level.</small>}
      <div className="instanceList">
        {items.slice(0, limit).map((i) => {
          const d = c.game.objects[i.object];
          if (!d) return null;
          const name = copyName(i, d);
          return (
            <button
              type="button"
              className="soft"
              key={i.id}
              aria-label={"Inspect " + name + " in " + c.level.name}
              onClick={() => {
                c.chooseInstance(i, c.level);
                c.view("Canvas");
              }}
            >
              <Icon def={d} i={i} />
              <span>{name}</span>
            </button>
          );
        })}
      </div>
      {items.length > limit && (
        <button className="plain wide" type="button" onClick={() => show(limit + 32)}>
          Show more ({items.length - limit} left)
        </button>
      )}
    </Section>
  );
}

export function Panel({ close, gameFirst = false }: { close: () => void; gameFirst?: boolean }) {
  const c = useStudio(),
    d = c.def;
  const tile = c.panel === "Map";
  const pixels = tile || (d && d.behavior !== "Label" && d.behavior !== "Button");
  const actions = (
    <>
      <div className="launchEditors">
        {!tile && (
          <button
            type="button"
            aria-pressed={c.mode === "Python"}
            onClick={() => {
              c.stop();
              c.view("Python");
            }}
          >
            <CodeXml />
            Edit Code
          </button>
        )}
        {pixels && (
          <button
            type="button"
            onClick={() => {
              if (tile) c.drawTile(c.tile);
              else if (d) c.draw(d);
            }}
          >
            <Palette />
            Edit Pixels
          </button>
        )}
      </div>
      {d && c.item && !gameFirst && (
        <small className="editScope">
          {pixels ? "Code and pixels are" : "Code is"} shared by every {d.name}.
        </small>
      )}
    </>
  );
  if (tile)
    return (
      <section
        className="propertiesPanel itemProperties shelfTile"
        aria-label="Selected tile properties"
      >
        <div className="scopeHead">
          <div className="lineRow">
            <Thumb img={tileImage(c.game, c.tile)} />
            <span>
              <small>Tile</small>
              <strong>{tileSettings(c.game, c.tile).name}</strong>
            </span>
            <button
              type="button"
              aria-label="Close properties"
              className="plain square"
              onClick={close}
            >
              <X />
            </button>
          </div>
        </div>
        {actions}
        <div className="objectScroll" key={c.tile}>
          <TileSettings
            game={c.game}
            id={c.tile}
            edit={c.edit}
            select={c.pickTile}
            draw={c.drawTile}
          />
        </div>
      </section>
    );
  return (
    <Inspector
      simple={gameFirst}
      close={close}
      actions={gameFirst && c.item ? null : actions}
      before={
        gameFirst &&
        !c.item &&
        (c.panel === "Game" ? (
          <Section title="Levels" icon={Layers3} tone="blue">
            <div className="gameLevels">
              <ManageLevels />
            </div>
          </Section>
        ) : (
          !import.meta.env.PANEL_LAB && <Instances />
        ))
      }
    >
      {c.panel === "Levels" && (
        <>
          <Section title="Level size" icon={Ruler} tone="teal">
            <Size />
          </Section>
          <div className="levelActions">
            <LevelActions />
          </div>
        </>
      )}
    </Inspector>
  );
}
