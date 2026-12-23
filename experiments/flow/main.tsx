import { createRoot } from "react-dom/client";
import "../../src/studio.css";
import "../../src/playtest.css";
import "../../src/editor/editor.css";
import "../../src/editor/views.css";
import "../../src/editor/inspector.css";
import { listProjects, save } from "../../src/editor/storage";
import { useProject } from "../../src/editor/useProject";
import { trials } from "../map/design";
import { Studio } from "../map/studio";
import { island } from "../panels/design";
import { Panel } from "../shelf/panel";
import { StampPreview } from "../shelf/preview";
import { GameTools } from "../shelf/toolbar";
import { MapTools } from "./tools";
import "../panels/panels.css";
import "../panels/stack.css";
import "../map/map.css";
import "../add/add.css";
import "../shelf/shelf.css";
import "./flow.css";

const trial = {
  ...trials[2]!,
  levelTabs: false,
  id: "AddFlow",
  color: "#006f60",
  tint: "#dff6ee",
};
function App() {
  const project = useProject();
  if (!project.history) return <div className="loading">Opening your project…</div>;
  return (
    <Studio
      project={project}
      trial={trial}
      gameFirst
      links={<GameTools />}
      controls={(props) => <MapTools {...props} />}
      panel={(close) => <Panel close={close} gameFirst />}
      cursor={<StampPreview />}
    />
  );
}
async function start() {
  if (!import.meta.env.PANEL_LAB) throw Error("Build the game properties lab first.");
  const root = createRoot(document.getElementById("root")!);
  try {
    if (!(await listProjects()).length) await save(island(), 0);
  } catch {
    root.render(<div className="loading">Allow browser storage and reload to open this demo.</div>);
    return;
  }
  root.render(<App />);
}
void start();
