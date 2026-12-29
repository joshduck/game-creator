import { useState } from "react";
import { useProject } from "../editor/useProject";
import { ProjectDialogs } from "./dialogs";
import { useInteraction } from "./interaction";
import { Context, type Project, useWorkspace } from "./model";
import { Panel } from "./panel";
import { GameTools } from "./pickers";
import { StampPreview } from "./preview";
import { Editors, GameActions, MapBoard } from "./stage";
import { MapTools } from "./tools";

import "../editor/editor.css";
import "../editor/views.css";
import "../editor/inspector.css";
import "./panels.css";
import "./stack.css";
import "./map.css";
import "./add.css";
import "./shelf.css";
import "./flow.css";
import "./properties.css";
import "./pixels.css";

export default function Workspace() {
  const project = useProject();
  if (!project.history) return <div className="loading">Opening your project…</div>;
  return <Editor key={project.history.game.id} project={project} />;
}
function Editor({ project }: { project: Project }) {
  const [feedback, setFeedback] = useState<HTMLDivElement | null>(null);
  const c = useWorkspace(project, "Game");
  const { workspace, root, overlay, menu, choose, visible, clear, close } = useInteraction(c);
  return (
    <Context.Provider value={workspace}>
      <div ref={root} className="editor labEditor mapLab" data-trial="AddFlow" data-live>
        <header className="labTop">
          <GameTools />
          <GameActions />
        </header>
        {project.failure && (
          <div role="alert" className="error">
            {project.failure}
          </div>
        )}
        <div
          className="labLayout mapWork"
          data-side="true"
          data-cover={c.mode !== "Python"}
          data-open={overlay}
        >
          <div className="stagePanel" inert={overlay}>
            <MapTools visible={visible} menu={menu} choose={choose} />
            <MapBoard
              visible={visible}
              clear={() => workspace.section("Game")}
              eraseObjects={false}
              cursor={<StampPreview />}
            />
          </div>
          <div className="propertyColumn" data-split="false" inert={c.mode === "Log"}>
            <div className="sheetFeedback" ref={setFeedback} />
            <Panel
              key={c.panel === "Map" ? c.tile : (c.item?.id ?? c.owner.id)}
              close={clear}
              gameFirst
            />
          </div>
          <Editors feedback={feedback} close={close} tabs={false} />
        </div>
        <ProjectDialogs />
      </div>
    </Context.Provider>
  );
}
