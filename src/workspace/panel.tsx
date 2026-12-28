import { Boxes, CodeXml, CopyPlus, Gamepad2, Layers3, Palette, Ruler, X } from "lucide-react";
import { useState } from "react";
import { tileImage } from "../editor/art";
import { choosePlayer, levelPlayer } from "../editor/behaviors";
import { tilePosition } from "../editor/grid";
import { Section } from "../editor/Inspector";
import { copyName, tileSettings } from "../editor/model";
import { eraseTile, paintTile } from "../editor/paint";
import { TileSettings } from "../editor/Tiles";
import { Field, Thumb } from "../editor/ui";
import { Icon } from "./fields";
import { Inspector } from "./inspector";
import { ManageLevels } from "./levels";
import { LevelActions, Size } from "./menus";
import { useStudio } from "./model";

function PlayerPicker() {
  const c = useStudio();
  const selected = levelPlayer(c.game, c.level);
  const items = c.level.items.filter((i) => !i.screen);
  return (
    <Section title="Player" icon={Gamepad2} tone="teal">
      <select
        className="wide"
        aria-label="Level player"
        value={selected?.id ?? ""}
        onChange={(e) => {
          const id = e.target.value;
          c.change((l) => choosePlayer(l, id));
        }}
      >
        <option value="">No player</option>
        {items.map((i) => (
          <option key={i.id} value={i.id}>
            {copyName(i, c.game.objects[i.object]!)}
          </option>
        ))}
      </select>
      <small>
        {!selected
          ? "Choose an instance for the camera to follow, or leave this level without a player."
          : ["Player", "Explorer"].includes(c.game.objects[selected.object]!.behavior)
            ? "The controls move this instance. Python calls it player."
            : "The camera follows this instance. Python calls it player. Add movement in Edit Type Code."}
      </small>
    </Section>
  );
}

function Instances() {
  const c = useStudio();
  const player = levelPlayer(c.game, c.level);
  const all = c.def ? c.instances : c.level.items;
  const items = player && all.includes(player) ? [player, ...all.filter((i) => i !== player)] : all;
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
              <span>
                {name}
                {player === i && " · Player"}
                {d.instanceCode !== false && i.script?.trim() && " · </>"}
              </span>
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
  if (gameFirst && c.mode === "Pixels" && c.art && c.draftName !== undefined) {
    const tile = "tile" in c.art;
    return (
      <section className="propertiesPanel itemProperties">
        <div className="scopeHead">
          <strong>{tile ? "New tile" : "New object type"}</strong>
        </div>
        <label className="artName">
          {tile ? "Tile name" : "Type name"}
          <input
            maxLength={64}
            value={c.draftName}
            onChange={(e) => c.setDraftName(e.target.value)}
          />
        </label>
      </section>
    );
  }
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
  const key = c.tileKey;
  const pos = key !== undefined ? tilePosition(key, c.level) : undefined;
  function reposition(x: number, y: number) {
    if (key === undefined || !pos) return;
    c.change((l, g) => {
      eraseTile(l, key);
      paintTile(g, l, c.tile, { x: Math.round(x), y: Math.round(y), width: pos.width });
    });
    c.inspectTile(c.tile, 3_000_000_000_000 + (c.level.paintSerial ?? 0) + 1);
  }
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
              <small>{pos ? "Tile Instance" : "Tile Type"}</small>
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
        {pos && key !== undefined ? (
          <div className="objectScroll tileInstance">
            <button className="soft" type="button" onClick={() => c.inspectTile(c.tile)}>
              Edit Tile Type
            </button>
            <button className="soft" type="button" onClick={() => c.drawTile(c.tile)}>
              Edit Type Pixels
            </button>
            <Section title="Position" icon={Ruler}>
              <Field
                label="X"
                value={pos.x}
                change={(v) =>
                  reposition(Math.max(1 - pos.width, Math.min(Number(v), c.level.width - 1)), pos.y)
                }
              />
              <Field
                label="Y"
                value={pos.y}
                change={(v) =>
                  reposition(pos.x, Math.max(-15, Math.min(Number(v), c.level.height - 1)))
                }
              />
              <small>Top-left corner in pixels. Moving this tile brings it to the front.</small>
            </Section>
            <button
              type="button"
              className="soft danger"
              onClick={() => {
                c.change((l) => eraseTile(l, key));
                close();
              }}
            >
              Delete tile instance
            </button>
          </div>
        ) : (
          <>
            {actions}
            <div className="objectScroll" key={c.tile}>
              <TileSettings
                game={c.game}
                id={c.tile}
                edit={c.edit}
                select={c.pickTile}
                chooseTiles={c.chooseTiles}
                draw={c.drawTile}
              />
            </div>
          </>
        )}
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
          !import.meta.env.PANEL_LAB && (
            <>
              {!d && (
                <>
                  <PlayerPicker />
                </>
              )}
              <Instances />
            </>
          )
        ))
      }
    >
      {gameFirst && !import.meta.env.PANEL_LAB && d && !c.item && (
        <div className="fixedActions">
          {c.dirty && c.art?.id === d.id ? (
            <small>Save your drawing before duplicating this type.</small>
          ) : (
            <button type="button" className="soft" onClick={c.duplicateType}>
              <CopyPlus size={18} /> Duplicate type
            </button>
          )}
        </div>
      )}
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
