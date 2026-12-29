import { Boxes, CodeXml, CopyPlus, Grid2X2, Layers3, Palette, Ruler, Trash2 } from "lucide-react";
import { tileImage } from "../editor/art";
import { levelPlayer } from "../editor/behaviors";
import { nextTileKey, tilePosition } from "../editor/grid";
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
import { PropertyPanel, TypeLink } from "./PropertyPanel";

function Instances() {
  const c = useStudio();
  const player = levelPlayer(c.game, c.level);
  const all = c.def ? c.instances : c.level.items;
  const items = player && all.includes(player) ? [player, ...all.filter((i) => i !== player)] : all;

  return (
    <Section title={c.def ? "Instances in " + c.level.name : "Instances"} icon={Boxes} tone="blue">
      {!items.length && <small>No instances in this level.</small>}
      <div className="instanceList">
        {items.map((i) => {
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
    </Section>
  );
}

export function Panel({ close, gameFirst = false }: { close: () => void; gameFirst?: boolean }) {
  const c = useStudio(),
    d = c.def;
  if (gameFirst && c.mode === "Pixels" && c.art && c.draftName !== undefined) {
    const tile = "tile" in c.art;
    return (
      <PropertyPanel
        kind={tile ? "New tile" : "New object type"}
        title=""
        picture={tile ? <Grid2X2 /> : <Boxes />}
      >
        <Section title="Properties" icon={tile ? Grid2X2 : Boxes}>
          <label className="field">
            {tile ? "Tile name" : "Type name"}
            <input
              maxLength={64}
              value={c.draftName}
              onChange={(e) => c.setDraftName(e.target.value)}
            />
          </label>
        </Section>
      </PropertyPanel>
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
            aria-pressed={c.mode === "Pixels"}
            onClick={() => {
              if (c.mode === "Pixels") return;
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
  const key = c.mode === "Pixels" ? undefined : c.tileKey;
  const pos = key !== undefined ? tilePosition(key, c.level) : undefined;
  function reposition(x: number, y: number) {
    if (key === undefined || !pos) return;
    c.change((l, g) => {
      eraseTile(l, key);
      paintTile(g, l, c.tile, { x: Math.round(x), y: Math.round(y), width: pos.width });
    });
    c.inspectTile(c.tile, nextTileKey(c.level));
  }
  if (tile) {
    const name = tileSettings(c.game, c.tile).name;
    const picture = <Thumb img={tileImage(c.game, c.tile)} />;
    if (pos && key !== undefined) {
      return (
        <PropertyPanel
          key={key}
          kind="Tile instance"
          title={name}
          picture={picture}
          close={close}
          actions={
            <button
              type="button"
              className="soft danger"
              onClick={() => {
                c.change((l) => eraseTile(l, key));
                close();
              }}
            >
              <Trash2 /> Delete tile instance
            </button>
          }
        >
          <TypeLink name={name} picture={picture} open={() => c.inspectTile(c.tile)} />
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
            <small className="fieldHint">
              Top-left corner in pixels. Moving this tile brings it to the front.
            </small>
          </Section>
        </PropertyPanel>
      );
    }
    return (
      <TileSettings
        game={c.game}
        id={c.tile}
        edit={c.edit}
        select={c.pickTile}
        chooseTiles={c.chooseTiles}
        draw={c.drawTile}
        renderPanel={(body, footer) => (
          <PropertyPanel
            kind="Tile type"
            title={name}
            picture={picture}
            close={close}
            editors={actions}
            notice={<>Changes apply to all {name} tiles.</>}
            actions={footer}
          >
            {body}
          </PropertyPanel>
        )}
      />
    );
  }
  return (
    <Inspector
      footer={
        c.panel === "Levels" ? (
          <LevelActions />
        ) : gameFirst && !import.meta.env.PANEL_LAB && d && !c.item ? (
          c.dirty && c.art?.id === d.id ? (
            <small>Save your drawing before duplicating this type.</small>
          ) : (
            <button type="button" className="soft" onClick={c.duplicateType}>
              <CopyPlus size={18} /> Duplicate type
            </button>
          )
        ) : undefined
      }
      simple={gameFirst}
      close={close}
      actions={gameFirst && c.item ? null : actions}
      navigation={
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
        <Section title="Level size" icon={Ruler} tone="teal">
          <Size />
        </Section>
      )}
    </Inspector>
  );
}
