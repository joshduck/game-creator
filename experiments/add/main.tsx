import { ArrowRight, ChevronLeft, Map as MapIcon, MousePointer2, Stamp, Zap } from "lucide-react";
import { createRoot } from "react-dom/client";
import "../../src/studio.css";
import "../../src/playtest.css";
import "../../src/editor/editor.css";
import "../../src/editor/views.css";
import "../../src/editor/inspector.css";
import { listProjects, save } from "../../src/editor/storage";
import { useProject } from "../../src/editor/useProject";
import { trials } from "../map/design";
import { colors, Studio } from "../map/studio";
import { island } from "../panels/design";
import { useLab } from "../panels/model";
import { current, type Variant, variants } from "./design";
import { Tools } from "./toolbar";
import "../../src/workspace/panels.css";
import "../../src/workspace/stack.css";
import "../../src/workspace/map.css";
import "../../src/workspace/add.css";

const glyphs = { A: MousePointer2, B: Stamp, C: Zap };
function preset(v: Variant) {
  return { ...trials[2]!, levelTabs: false, id: "Add" + v.id, color: v.color, tint: v.tint };
}
function Links({ v }: { v: Variant }) {
  const c = useLab();
  return (
    <div className="switchTrials addTrials">
      {variants.map((t) => {
        const Glyph = glyphs[t.id];
        return (
          <a
            href={"?demo=" + t.id}
            key={t.id}
            aria-label={t.id + " · " + t.name}
            aria-current={t === v ? "page" : undefined}
            onClick={(e) => {
              if (
                t === v ||
                ((c.dirty || c.project.status !== "Saved") &&
                  !confirm("Leave with unsaved changes?"))
              )
                e.preventDefault();
            }}
          >
            <b>{t.id}</b>
            <Glyph />
            <span>{t.name}</span>
          </a>
        );
      })}
    </div>
  );
}
function App({ v }: { v: Variant }) {
  const project = useProject();
  if (!project.history) return <div className="loading">Opening your project…</div>;
  return (
    <Studio
      trial={preset(v)}
      project={project}
      links={<Links v={v} />}
      controls={(props) => <Tools {...props} variant={v} />}
    />
  );
}
function Gallery() {
  return (
    <div className="mapGallery addGallery">
      <header>
        <div>
          <b>
            <MapIcon />
            Studio Lab <small>Round 4</small>
          </b>
          <a href="/ux3/">
            <ChevronLeft />
            Round 3
          </a>
        </div>
      </header>
      <main>
        <h1>What should + Star do?</h1>
        <p>
          Select a star on the map or in the tree. Tap + Star to add another, or tap the arrow to
          choose a different type.
        </p>
        <div className="mapCards">
          {variants.map((v) => {
            const Glyph = glyphs[v.id];
            return (
              <article key={v.id} style={colors(preset(v))}>
                <div className="trialName">
                  <b>{v.id}</b>
                  <strong>{v.title}</strong>
                </div>
                <div className="addExample" aria-hidden="true">
                  <Glyph />
                  <span>{v.id === "B" ? "★ ★ ★" : v.id === "C" ? "★ + ★" : "★"}</span>
                </div>
                <p>{v.detail}</p>
                <a href={"?demo=" + v.id}>
                  Try {v.id}
                  <ArrowRight />
                </a>
              </article>
            );
          })}
        </div>
        <p className="challenge">
          <strong>Try it</strong> Place three stars, erase one, then add a tile. Open Python and use
          × to return to your map. Each version has its own local saves.
        </p>
      </main>
    </div>
  );
}
async function start() {
  if (!import.meta.env.PANEL_LAB) throw Error("Build the Quick add experiment first.");
  const root = createRoot(document.getElementById("root")!);
  if (!current) {
    root.render(<Gallery />);
    return;
  }
  document.title = current.id + " · " + current.name + " · Studio Lab";
  try {
    if (!(await listProjects()).length) await save(island(), 0);
  } catch {
    root.render(<div className="loading">Allow browser storage and reload to open this demo.</div>);
    return;
  }
  root.render(<App v={current} />);
}
void start();
