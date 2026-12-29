import {
  Boxes,
  Check,
  ChevronDown,
  Eraser,
  Gamepad2,
  Hand,
  Images,
  Layers3,
  MousePointer2,
  Paintbrush,
} from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import { scenery, tileImage } from "../editor/art";
import { activeScene, type Scene, selectScene } from "../editor/landscape";
import { themes } from "../editor/model";
import { Thumb } from "../editor/ui";
import { floors } from "../pack/floors";
import { Icon } from "./fields";
import { ManageLevels } from "./levels";
import type { ToolState } from "./menus";
import { type Menu, Popup } from "./menus";
import { useStudio } from "./model";
import { Objects, Tiles } from "./pickers";

function ScenePicture({ theme }: { theme: Scene }) {
  const picture = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const g = picture.current?.getContext("2d");
    if (g) scenery(g, theme, 0);
  }, [theme]);
  return <canvas ref={picture} width="384" height="216" />;
}
const scenes = [...themes, ...floors].sort();
function Presets({ close }: { close: () => void }) {
  const c = useStudio();
  return (
    <div className="sceneGrid">
      {scenes.map((theme) => (
        <button
          type="button"
          key={theme}
          aria-pressed={activeScene(c.level) === theme}
          onClick={() => {
            c.change((level) => selectScene(level, theme));
            close();
          }}
        >
          <ScenePicture theme={theme} />
          {theme}
        </button>
      ))}
    </div>
  );
}
export function MapTools({ menu, choose }: ToolState) {
  const c = useStudio();
  const painting = c.tool === c.tile;
  const erasing = !import.meta.env.PANEL_LAB && c.tool === "Erase";
  const busy = !!c.batch || painting || c.tool === "Erase";
  function open(name: Menu) {
    c.stop();
    choose(name);
  }
  const title = menu === "Place object" ? "Object" : menu === "Draw map" ? "Map" : menu;
  return (
    <>
      <section
        className="mapTools quickTools shelfTools flowTools"
        data-busy={busy}
        aria-label="Map tools"
      >
        {import.meta.env.PANEL_LAB ? (
          <button
            type="button"
            className="levelFirst plain"
            aria-label="Levels"
            title={c.level.name}
            data-menu="Levels"
            aria-expanded={menu === "Levels"}
            onClick={() => open("Levels")}
          >
            <Layers3 />
            <span>{c.level.name}</span>
            <ChevronDown />
          </button>
        ) : (
          <>
            <button
              type="button"
              className="plain toolKey gameKey"
              title="Game properties"
              onClick={() => c.section("Game")}
            >
              <Gamepad2 />
              <span>Game</span>
            </button>
            <button
              type="button"
              className="plain toolKey gameKey"
              title={"Level properties · " + c.level.name}
              onClick={() => c.section("Levels")}
            >
              <Layers3 />
              <span>Level</span>
            </button>
          </>
        )}
        <button
          type="button"
          className="plain toolKey"
          aria-pressed={c.tool === "Hand"}
          onClick={() => c.setTool("Hand")}
        >
          <Hand />
          <span>{import.meta.env.PANEL_LAB ? "Move" : "Pan"}</span>
        </button>
        <button
          type="button"
          className="plain toolKey"
          aria-pressed={c.tool === "Select" && !c.batch}
          onClick={c.stop}
        >
          <MousePointer2 />
          <span>Select</span>
        </button>
        <button
          type="button"
          className="plain toolKey"
          data-menu="Place object"
          aria-expanded={menu === "Place object"}
          aria-pressed={!!c.batch}
          onClick={() => open("Place object")}
        >
          {c.batch && c.def ? <Icon def={c.def} /> : <Boxes />}
          <span>Object</span>
        </button>
        <button
          type="button"
          className="plain toolKey"
          data-menu="Draw map"
          aria-expanded={menu === "Draw map"}
          aria-pressed={painting || erasing}
          onClick={() => open("Draw map")}
        >
          {erasing ? (
            <Eraser />
          ) : painting ? (
            <Thumb img={tileImage(c.game, c.tile)} />
          ) : (
            <Paintbrush />
          )}
          <span>{erasing ? "Erase" : "Map"}</span>
        </button>
        {import.meta.env.PANEL_LAB && (
          <button
            type="button"
            className="plain toolKey eraseKey"
            aria-pressed={c.tool === "Erase"}
            onClick={() => (c.tool === "Erase" ? c.stop() : c.setTool("Erase"))}
          >
            <Eraser />
            <span>Erase</span>
          </button>
        )}
        <button
          type="button"
          className="plain toolKey"
          data-menu="Background"
          aria-expanded={menu === "Background"}
          onClick={() => open("Background")}
        >
          <Images />
          <span>Background</span>
        </button>
        {busy && (
          <button type="button" className="plain toolKey doneKey" onClick={c.stop}>
            <Check />
            <span>Done</span>
          </button>
        )}
      </section>
      {menu && (
        <Popup name={menu} title={title} choose={choose}>
          {import.meta.env.PANEL_LAB && menu === "Levels" ? (
            <ManageLevels />
          ) : menu === "Place object" ? (
            <Objects
              stamp={(id) => {
                c.stamp(id, "repeat");
                choose();
              }}
            />
          ) : menu === "Draw map" ? (
            <Tiles bar={false} choose={choose} />
          ) : (
            <Presets close={() => choose()} />
          )}
        </Popup>
      )}
    </>
  );
}
