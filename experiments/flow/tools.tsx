import {
  Boxes,
  Check,
  ChevronDown,
  Eraser,
  Hand,
  Images,
  Layers3,
  MousePointer2,
  Paintbrush,
} from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import { scenery, tileImage } from "../../src/editor/art";
import { type Theme, themes } from "../../src/editor/model";
import { Thumb } from "../../src/editor/ui";
import type { ToolState } from "../map/studio";
import { type Menu, Popup } from "../map/tools";
import { ManageLevels } from "../panels/flyouts";
import { useLab } from "../panels/model";
import { Icon } from "../panels/objects";
import { Objects, Tiles } from "../shelf/toolbar";

function ScenePicture({ theme }: { theme: Theme }) {
  const picture = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const g = picture.current?.getContext("2d");
    if (g) scenery(g, theme, 0);
  }, [theme]);
  return <canvas ref={picture} width="384" height="216" />;
}
function Presets({ close }: { close: () => void }) {
  const c = useLab();
  return (
    <div className="sceneGrid">
      {themes.map((theme) => (
        <button
          type="button"
          key={theme}
          aria-pressed={c.level.theme === theme && !c.level.backdrop}
          onClick={() => {
            c.change((level) => {
              level.theme = theme;
              delete level.backdrop;
            });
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
  const c = useLab();
  const painting = c.tool === c.tile;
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
        <button
          type="button"
          className="plain toolKey"
          aria-pressed={c.tool === "Hand"}
          onClick={() => c.setTool("Hand")}
        >
          <Hand />
          <span>Move</span>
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
          aria-pressed={painting}
          onClick={() => open("Draw map")}
        >
          {painting ? <Thumb img={tileImage(c.game, c.tile)} /> : <Paintbrush />}
          <span>Map</span>
        </button>
        <button
          type="button"
          className="plain toolKey eraseKey"
          aria-pressed={c.tool === "Erase"}
          onClick={() => (c.tool === "Erase" ? c.stop() : c.setTool("Erase"))}
        >
          <Eraser />
          <span>Erase</span>
        </button>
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
          {menu === "Levels" ? (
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
