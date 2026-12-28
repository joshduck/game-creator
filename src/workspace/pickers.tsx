import { Eraser, Gamepad2, LibraryBig, Palette } from "lucide-react";
import { tileImage } from "../editor/art";
import { paletteTiles, tileSettings } from "../editor/model";
import { Thumb } from "../editor/ui";
import { Icon } from "./fields";
import type { ToolState } from "./menus";
import { blank, useStudio } from "./model";

type Props = ToolState & { bar: boolean };
export function GameTools({ bar, swap }: { bar?: boolean; swap?: () => void }) {
  const c = useStudio();
  return (
    <>
      {swap && (
        <div className="demoChoice">
          <button
            type="button"
            aria-label="A · Flyout"
            aria-pressed={!bar}
            onClick={() => bar && swap()}
          >
            A<span>Flyout</span>
          </button>
          <button
            type="button"
            aria-label="B · Tool bar"
            aria-pressed={bar}
            onClick={() => !bar && swap()}
          >
            B<span>Tool bar</span>
          </button>
        </div>
      )}
      <button
        className="gameTitle plain"
        type="button"
        aria-label="Game properties"
        title={c.game.name}
        onClick={() => c.section("Game")}
      >
        <Gamepad2 />
        <span>
          <b>{c.game.name}</b>
          <small>
            {c.project.status !== "Saved"
              ? c.project.status
              : c.dirty
                ? "Art draft"
                : import.meta.env.PANEL_LAB
                  ? "Saved"
                  : "Saved on device"}
          </small>
        </span>
      </button>
      {c.dirty && c.art && c.mode !== "Pixels" && (
        <button
          type="button"
          aria-label="Resume drawing"
          title="Resume drawing"
          className="draftKey plain"
          onClick={() => c.art && c.draw(c.art)}
        >
          <Palette />
        </button>
      )}
    </>
  );
}
export function Objects({ stamp }: { stamp: (id: string) => void }) {
  const c = useStudio();
  return (
    <>
      <button
        className="soft snapToggle"
        type="button"
        aria-pressed={c.grid}
        onClick={() => c.snap(!c.grid)}
      >
        {c.level.grid === "Diamond" ? "Snap to grid" : "Snap to map"}
        <b>{c.grid ? "On" : "Off"}</b>
      </button>
      <section className="pickItems" aria-label="Objects in this game">
        {c.types.map((d) => (
          <button
            type="button"
            key={d.id}
            aria-label={"Add " + d.name}
            title={d.name}
            aria-pressed={!!c.batch && c.def === d}
            onClick={() => stamp(d.id)}
          >
            <Icon def={d} />
            <span>{d.name}</span>
          </button>
        ))}
        {!c.types.length && <small>Draw an object or pick one from the library.</small>}
      </section>
      <div className="pickActions">
        <button type="button" onClick={() => c.draw(blank(), "repeat")}>
          <Palette />
          Draw New
        </button>
        <button
          type="button"
          onClick={() => {
            c.nextBatch("repeat");
            c.open("library");
          }}
        >
          <LibraryBig />
          Library
        </button>
      </div>
    </>
  );
}
export function Tiles({ bar, choose }: Pick<Props, "bar" | "choose">) {
  const c = useStudio();

  return (
    <>
      <div className="tileShapes">
        {["Square", "Diamond"].map((label, n) => (
          <button
            className="soft"
            key={label}
            type="button"
            aria-pressed={c.diamondTiles === !!n}
            onClick={() => c.chooseTiles(!!n)}
          >
            {label}
          </button>
        ))}
      </div>
      <section className="pickItems" aria-label="Tiles">
        {paletteTiles(c.game, c.diamondTiles).map((id) => (
          <button
            type="button"
            aria-pressed={c.tool === id}
            key={id}
            onClick={() => {
              c.pickTile(id);
              if (!bar) choose();
            }}
          >
            <Thumb img={tileImage(c.game, id)} />
            <span>{tileSettings(c.game, id).name}</span>
            {!bar && (
              <small aria-hidden="true">
                {
                  { wall: "Solid", platform: "Platform", scenery: "Scenery" }[
                    tileSettings(c.game, id).collision
                  ]
                }
              </small>
            )}
          </button>
        ))}
      </section>
      <div className="pickActions">
        <button
          type="button"
          onClick={() => {
            choose();
            c.drawTile();
          }}
        >
          <Palette />
          Draw New
        </button>
        {!import.meta.env.PANEL_LAB && (
          <button
            type="button"
            title="Erase painted tiles only"
            onClick={() => {
              c.setTool("Erase");
              choose();
            }}
          >
            <Eraser /> Remove Background
          </button>
        )}
      </div>
    </>
  );
}
