import { ArrowLeft, ArrowRight, ChevronDown, Plus } from "lucide-react";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import "../../src/studio.css";
import "../../src/playtest.css";
import "../../src/editor/editor.css";
import "../../src/editor/views.css";
import "../../src/editor/inspector.css";
import { listProjects, save } from "../../src/editor/storage";
import { useProject } from "../../src/editor/useProject";
import { Panel } from "../../src/workspace/panel";
import { StampPreview } from "../../src/workspace/preview";
import { trials } from "../map/design";
import { Studio } from "../map/studio";
import { island } from "../panels/design";
import { Icon } from "../panels/objects";
import { Scene } from "../panels/world";
import { GameTools, Toolbar } from "./toolbar";
import "../../src/workspace/panels.css";
import "../../src/workspace/stack.css";
import "../../src/workspace/map.css";
import "../../src/workspace/add.css";
import "../../src/workspace/shelf.css";

const initial = new URL(location.href).searchParams.get("demo");
const trial = {
  ...trials[2]!,
  levelTabs: false,
  id: "AddShelf",
  color: "#006f60",
  tint: "#dff6ee",
};
function App() {
  const project = useProject();
  const [bar, setBar] = useState(initial === "B");
  function swap() {
    history.replaceState(null, "", "?demo=" + (bar ? "A" : "B"));
    setBar(!bar);
  }
  if (!project.history) return <div className="loading">Opening your project…</div>;
  return (
    <Studio
      project={project}
      trial={trial}
      links={<GameTools bar={bar} swap={swap} />}
      controls={(props) => <Toolbar {...props} bar={bar} />}
      panel={(close) => <Panel close={close} />}
      cursor={<StampPreview />}
    />
  );
}
function Gallery() {
  const game = island();
  return (
    <div className="mapGallery shelfGallery">
      <header>
        <div>
          <b>
            Studio Lab <small>Round 5</small>
          </b>
          <a href="/ux4/">
            <ArrowLeft />
            Round 4
          </a>
        </div>
      </header>
      <main>
        <h1>Where should the tools open?</h1>
        <p>Both versions use Stamp. Tap a star, press + Star, then tap a few places on the map.</p>
        <div className="menuCards">
          {(["A", "B"] as const).map((id) => (
            <a key={id} href={"?demo=" + id}>
              <div className="menuSketch" data-bar={id === "B"} aria-hidden="true">
                <div>
                  <span>Sunrise Bay</span>
                  <b>
                    <Plus size={16} /> Add <ChevronDown size={14} />
                  </b>
                  <span>Map</span>
                  <span>Erase</span>
                </div>
                <section>
                  {["Cat", "Star", "Slime", "Door", "Spring", "Gem"].map((key) => (
                    <span key={key}>
                      <Icon def={game.objects[key]!} />
                      {key}
                    </span>
                  ))}
                </section>
                <Scene level={game.levels[0]!} game={game} />
              </div>
              <h2>
                {id} · {id === "A" ? "Flyout" : "Tool bar"}
                <ArrowRight />
              </h2>
              <p>
                {id === "A"
                  ? "Choose a picture. The menu closes and the whole map is yours."
                  : "Keep the pictures above the map. Switch objects or tiles as you go."}
              </p>
            </a>
          ))}
        </div>
        <p className="challenge">
          Both versions share a local save. Use the A and B buttons to switch without leaving the
          level.
        </p>
      </main>
    </div>
  );
}
async function start() {
  if (!import.meta.env.PANEL_LAB) throw Error("Build the tool menus lab first.");
  const root = createRoot(document.getElementById("root")!);
  if (initial !== "A" && initial !== "B") {
    root.render(<Gallery />);
    return;
  }
  try {
    if (!(await listProjects()).length) await save(island(), 0);
  } catch {
    root.render(<div className="loading">Allow browser storage and reload to open this demo.</div>);
    return;
  }
  root.render(<App />);
}
void start();
