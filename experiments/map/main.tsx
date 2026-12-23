import {
  ArrowRight,
  ChevronLeft,
  Map as MapIcon,
  PanelRight,
  PanelsTopLeft,
  PanelTop,
} from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "../../src/studio.css";
import "../../src/playtest.css";
import "../../src/editor/editor.css";
import "../../src/editor/views.css";
import "../../src/editor/inspector.css";
import { listProjects, save } from "../../src/editor/storage";
import { useProject } from "../../src/editor/useProject";
import { island } from "../panels/design";
import { HeartButton } from "../panels/workshop";
import { current, link, type Trial, trials } from "./design";
import { colors, Studio } from "./studio";
import "../../src/workspace/panels.css";
import "../../src/workspace/stack.css";
import "../../src/workspace/map.css";

const seed = island();
const noop = () => {};
function Thumbnail({ trial }: { trial: Trial }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const resize = new ResizeObserver(([r]) =>
      box.current?.style.setProperty("--size", String(r!.contentRect.width / 1024)),
    );
    resize.observe(box.current!);
    return () => resize.disconnect();
  }, []);
  return (
    <div className="mapPreview" ref={box} inert>
      <div>
        <Studio
          trial={trial}
          mini
          project={{
            history: { game: seed, past: [], future: [] },
            status: "Saved",
            failure: "",
            clearSyncWarning: noop,
            edit: noop,
            open: noop,
            undo: noop,
            redo: noop,
          }}
        />
      </div>
    </div>
  );
}
function Gallery() {
  const [layout, pick] = useState(-1);
  return (
    <div className="mapGallery">
      <header>
        <div>
          <b>
            <MapIcon /> Studio Lab <small>Round 3</small>
          </b>
          <a href="/ux2/">
            <ChevronLeft />
            Round 2
          </a>
        </div>
      </header>
      <main>
        <h1>How should the map tools work?</h1>
        <p>
          Try the same game six ways. A opens a flyout. B keeps choices above the map. Use Compare
          inside a demo to mix all four decisions.
        </p>
        <nav>
          {["All six", "Split tree", "Level shelf", "Map focus"].map((s, n) => (
            <button
              key={s}
              type="button"
              aria-pressed={layout === n - 1}
              onClick={() => pick(n - 1)}
            >
              {s}
            </button>
          ))}
        </nav>
        <div className="mapCards" data-pair={layout !== -1}>
          {trials
            .filter((t) => layout === -1 || t.index === layout)
            .map((t) => {
              const Glyph = t.index === 0 ? PanelsTopLeft : t.index === 1 ? PanelRight : PanelTop;
              return (
                <article key={t.id} style={colors(t)}>
                  <div className="trialName">
                    <b>{t.id}</b>
                    <strong>{t.name}</strong>
                    <HeartButton id={"map-" + t.id} />
                  </div>
                  <div className="trialShot">
                    <Thumbnail trial={t} />
                    <a aria-label={"Open " + t.id} href={link(t)}>
                      <span>
                        {t.label}
                        <ArrowRight />
                      </span>
                    </a>
                  </div>
                  <p>{t.detail}</p>
                  <small>
                    {t.levelTabs ? "Level tabs" : "Level picker"} ·{" "}
                    {t.exitTabs ? "Map tab" : "Close with ×"}
                  </small>
                  <a href={link(t)}>
                    <Glyph />
                    {t.shelf ? "Try submenus" : "Try flyouts"}
                    <ArrowRight />
                  </a>
                </article>
              );
            })}
        </div>
        <p className="challenge">
          <strong>Try this in each version</strong> Place a row of stars. Set one slime’s speed,
          open its Python, then return to the map. Draw a bridge and change the background. Mark
          your favourites with a heart.
        </p>
      </main>
    </div>
  );
}
function Open({ trial }: { trial: Trial }) {
  const project = useProject();
  return project.history ? (
    <Studio trial={trial} project={project} />
  ) : (
    <div className="loading">Opening your project…</div>
  );
}
async function start() {
  if (!import.meta.env.PANEL_LAB) throw Error("Build this experiment with npm run map-lab.");
  const root = createRoot(document.getElementById("root")!);
  if (!current) {
    root.render(<Gallery />);
    return;
  }
  document.title = current.id + " · " + current.name + " · Studio Lab";
  try {
    if (!(await listProjects()).length) await save(seed, 0);
  } catch {
    root.render(
      <div className="loading">
        This demo needs browser storage. Please allow storage and reload.
      </div>,
    );
    return;
  }
  root.render(<Open trial={current} />);
}
void start();
