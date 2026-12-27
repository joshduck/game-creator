import { Boxes, CodeXml, CopyPlus, Gamepad2, Layers3, Palette, Ruler, X } from "lucide-react";
import { useState } from "react";
import { tileImage } from "../editor/art";
import { choosePlayer, levelPlayer } from "../editor/behaviors";
import { Section } from "../editor/Inspector";
import { copyName, tileSettings } from "../editor/model";
import { TileSettings } from "../editor/Tiles";
import { Thumb } from "../editor/ui";
import { Icon } from "./fields";
import { Inspector } from "./inspector";
import { ManageLevels } from "./levels";
import { LevelActions, Size } from "./menus";
import { useStudio } from "./model";

function Perspective() {
  const c = useStudio(),
    l = c.level;
  const perspective =
    l.perspective ??
    (c.game.objects[levelPlayer(c.game, l)?.object ?? ""]?.behavior === "Explorer"
      ? "Top down"
      : "Platform");
  return (
    <Section title="Perspective" icon={Layers3} tone="blue">
      <div className="perspectives">
        {(["Platform", "Top down", "Isometric"] as const).map((v) => (
          <button
            type="button"
            key={v}
            className="soft"
            aria-pressed={perspective === v}
            onClick={() => {
              const next = { ...l, perspective: v };
              c.change((d) => {
                d.perspective = v;
              });
              c.camera(next, levelPlayer(c.game, next));
              c.stop();
            }}
          >
            {v}
          </button>
        ))}
      </div>
      {perspective === "Isometric" && (
        <>
          <label className="field">
            Placement
            <select
              value={l.snap ?? 16}
              onChange={(e) => {
                const step = Number(e.target.value) as 0 | 8 | 16;
                c.change((d) => {
                  d.snap = step;
                });
              }}
            >
              <option value="16">Whole tile</option>
              <option value="8">Half tile</option>
              <option value="0">Free</option>
            </select>
          </label>
          <label className="field">
            Movement
            <select
              value={l.gridMovement ? "grid" : "screen"}
              onChange={(e) => {
                const grid = e.target.value === "grid";
                c.change((d) => {
                  d.gridMovement = grid;
                });
              }}
            >
              <option value="screen">Across screen</option>
              <option value="grid">Along tiles</option>
            </select>
          </label>
          <small>Use Move to explore the diamond. Paint Lawn or Path for walkable ground.</small>
        </>
      )}
    </Section>
  );
}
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
                {i.script?.trim() && " · </>"}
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
          !import.meta.env.PANEL_LAB && (
            <>
              {!d && (
                <>
                  <Perspective />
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
