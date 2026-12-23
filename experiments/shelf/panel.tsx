import { CodeXml, Palette, Ruler, X } from "lucide-react";
import { tileImage } from "../../src/editor/art";
import { Section } from "../../src/editor/Inspector";
import { tileSettings } from "../../src/editor/model";
import { TileSettings } from "../../src/editor/Tiles";
import { Thumb } from "../../src/editor/ui";
import { Inspector } from "../map/inspector";
import { LevelActions, Size } from "../map/tools";
import { useLab } from "../panels/model";

export function Panel({ close }: { close: () => void }) {
  const c = useLab(),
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
      {d && c.item && (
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
    <Inspector close={close} actions={actions}>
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
