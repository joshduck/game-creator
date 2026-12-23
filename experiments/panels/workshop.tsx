import {
  ArrowLeft,
  ChevronDown,
  ClipboardCheck,
  CodeXml,
  FolderOpen,
  Heart,
  Layers3,
  Monitor,
  Palette,
  Play,
  Redo2,
  RotateCcw,
  ScrollText,
  Star,
  Undo2,
} from "lucide-react";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { Files } from "../../src/editor/Files";
import { copyName } from "../../src/editor/model";
import { ObjectLibrary } from "../../src/editor/ObjectLibrary";
import { Pixel } from "../../src/editor/Pixel";
import { RunLog } from "../../src/editor/RunLog";
import { Modal } from "../../src/editor/ui";
import { Code } from "../../src/python/Code";
import { Player } from "../../src/runtime/Player";
import { type Demo, demos, home, read, url, write } from "./design";
import { blank, Context, type Project, useLab, useWorkspace } from "./model";
import { Levels, RightPanel, World } from "./world";

export const theme = (d: Demo) =>
  ({ "--tint": d.group.tint, "--accent": d.group.accent }) as CSSProperties;
export function HeartButton({ id, changed }: { id: string; changed?: () => void }) {
  const [liked, set] = useState(!!read(id).liked);
  return (
    <button
      type="button"
      aria-label={`Favourite ${id}`}
      aria-pressed={liked}
      className="plain favourite"
      onClick={() => {
        if (write(id, { ...read(id), liked: !liked })) {
          set(!liked);
          changed?.();
        } else alert("Allow local storage to save favourites.");
      }}
    >
      <Heart fill={liked ? "currentColor" : "none"} />
    </button>
  );
}
function Rate() {
  const { demo, open } = useLab();
  const [rating, score] = useState(read(demo.id).rating ?? 0);
  const [note, type] = useState(read(demo.id).note ?? "");
  return (
    <Modal title={`Rate ${demo.name}`} close={() => open(undefined)}>
      <div className="noteForm">
        <b>How easy was it to build?</b>
        <div className="stars">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              type="button"
              aria-label={`${n} stars`}
              key={n}
              onClick={() => score(n)}
              className="soft"
            >
              <Star fill={rating >= n ? "#ffc758" : "none"} />
              {n}
            </button>
          ))}
        </div>
        <label>
          What helped? What got confusing?
          <textarea rows={4} value={note} onChange={(e) => type(e.target.value)} />
        </label>
        <p>Your rating and notes stay in this browser.</p>
        <button
          type="button"
          onClick={() => {
            if (write(demo.id, { ...read(demo.id), rating, note })) open(undefined);
            else alert("Allow local storage to save notes.");
          }}
        >
          Save rating
        </button>
      </div>
    </Modal>
  );
}
function Dialogs() {
  const c = useLab(),
    { modal, open, demo } = c,
    close = () => open(undefined);
  if (c.playing)
    return (
      <Player
        game={c.game}
        start={c.playing}
        close={(result, log) => {
          c.play("");
          c.record(result);
          if (log) c.view("Log");
        }}
        fix={c.code}
      />
    );
  if (!modal) return null;
  if (modal === "files")
    return (
      <Files
        game={c.game}
        unsaved={c.dirty || c.project.status === "Unsaved"}
        close={close}
        open={(r) => {
          c.project.open(r);
          c.opened();
        }}
      />
    );
  if (modal === "library")
    return (
      <ObjectLibrary
        objects={Object.values(c.game.objects)}
        inGame={c.inGame}
        choose={c.addToLibrary}
        close={close}
      />
    );
  if (modal === "compare") return <Rate />;
  if (modal === "levels")
    return (
      <Modal title="Levels" close={close}>
        <Levels />
      </Modal>
    );
  if (modal === "reset")
    return (
      <Modal title="Start a fresh Island Run?" close={close}>
        <div className="noteForm">
          <p>
            Your saved game stays in Files. This creates a new copy of the three sample levels for{" "}
            {demo.name}.
          </p>
          <button type="button" onClick={c.resetProject}>
            New sample game
          </button>
        </div>
      </Modal>
    );
  return (
    <Modal title={demo.group.title} close={close}>
      <div className="noteForm">
        <h3>{demo.group.question}</h3>
        <p>{demo.group.goal}</p>
        <h3>Try the complete workflow</h3>
        <ol>
          <li>Open Objects and place two instances of one type.</li>
          <li>Edit a shared trigger, then change a value on just one numbered instance.</li>
          <li>Draw a platform in Map. Pick a backdrop.</li>
          <li>Copy a level, change the order and rename your game in Game.</li>
          <li>Play, stop and review the Log. Rate this demo, then try its partner.</li>
        </ol>
        <button type="button" className="soft" onClick={() => open("reset")}>
          <RotateCcw />
          Start a fresh sample
        </button>
      </div>
    </Modal>
  );
}
function Header() {
  const c = useLab(),
    { demo, open, project: p } = c;
  function follow(e: React.MouseEvent) {
    if ((c.dirty || p.status === "Unsaved") && !confirm("Leave with unsaved changes?"))
      e.preventDefault();
  }
  return (
    <>
      <div className="roundNav">
        <a className="homeLink" href={home(demo.pair)} onClick={follow} aria-label="All demos">
          <ArrowLeft />
          <span>Studio Lab</span>
        </a>
        <div className="alternatives">
          {demos
            .filter((d) => d.pair === demo.pair)
            .map((d) => (
              <a
                key={d.id}
                onClick={(e) => (d === demo ? e.preventDefault() : follow(e))}
                href={url(d.id)}
                aria-current={d === demo ? "page" : undefined}
              >
                <b>{d.id}</b>
                {d.name}
              </a>
            ))}
        </div>
        <div className="navActions">
          <button type="button" className="plain" aria-label="Tasks" onClick={() => open("help")}>
            <ClipboardCheck />
            <span>Tasks</span>
          </button>
          <button type="button" className="plain" aria-label="Rate" onClick={() => open("compare")}>
            <Star />
            <span>Rate</span>
          </button>
          <HeartButton id={demo.id} />
        </div>
      </div>
      <div className="studioBar">
        <button
          type="button"
          className="plain"
          aria-label="Files"
          onClick={() => {
            if (
              !c.dirty ||
              confirm(
                "Save your drawing in Pixels first if you want to keep it. Open Files anyway?",
              )
            )
              open("files");
          }}
        >
          <FolderOpen />
          <span>Files</span>
        </button>
        <button
          type="button"
          className="projectTitle plain"
          aria-label="Game settings"
          onClick={() => c.section("Game")}
        >
          <b>{c.game.name}</b>
          <small>{p.status}</small>
        </button>
        <button
          type="button"
          className="plain"
          aria-label="Undo"
          disabled={!p.history?.past.length}
          onClick={p.undo}
        >
          <Undo2 />
        </button>
        <button
          type="button"
          className="plain"
          aria-label="Redo"
          disabled={!p.history?.future.length}
          onClick={p.redo}
        >
          <Redo2 />
        </button>
        <div className="spacer" />
        <button
          type="button"
          className="soft"
          aria-label="Review levels"
          onClick={() => open("levels")}
        >
          <Layers3 />
          <b>{c.level.name}</b>
          <ChevronDown />
        </button>
        <button type="button" className="soft run" onClick={() => c.playtest(c.game.levels[0]!.id)}>
          Play game
        </button>
        <button type="button" className="run" onClick={() => c.playtest(c.level.id)}>
          <Play fill="currentColor" />
          Play level
        </button>
      </div>
    </>
  );
}
const modes = { Canvas: Monitor, Python: CodeXml, Pixels: Palette, Log: ScrollText };
function Views() {
  const c = useLab();
  return (
    <div className="labViews">
      {(Object.keys(modes) as Array<keyof typeof modes>).map((v) => {
        const I = modes[v];
        const disabled =
          (v === "Python" && !c.def && c.panel !== "Levels" && c.panel !== "Game") ||
          (v === "Pixels" && !c.art && c.panel !== "Objects" && c.panel !== "Map") ||
          (v === "Log" && !c.report);
        return (
          <button
            type="button"
            key={v}
            disabled={disabled}
            aria-pressed={c.mode === v}
            title={v === "Log" ? "Play and stop to see your replay" : v}
            className="plain"
            onClick={() => {
              if (v === "Python") c.code();
              else if (v === "Pixels") {
                if (c.art) c.draw(c.art);
                else if (c.panel === "Map") c.drawTile(c.tile);
                else
                  c.draw(c.def && !["Label", "Button"].includes(c.def.behavior) ? c.def : blank());
              } else c.view(v);
            }}
          >
            <I />
            {v}
            {v === "Pixels" && c.dirty ? " *" : ""}
          </button>
        );
      })}
    </div>
  );
}
function EditorViews() {
  const c = useLab();
  const { art, mode, item, def } = c;
  return (
    <>
      {mode === "Canvas" && <World />}
      {mode === "Python" && (
        <div className="mode">
          <Code
            edit={c.edit}
            target={c.owner.id}
            line={c.line}
            level={c.level}
            game={c.game}
            active={!c.playing}
            instance={def && item ? copyName(item, def) : undefined}
            navigate={c.navigate}
          />
        </div>
      )}
      {art && (
        <div className="mode pixelMode" hidden={mode !== "Pixels"}>
          <div className="artHeader">
            <strong>
              {"tile" in art ? "Tile" : "Object type"} · {art.name}
            </strong>
            <button
              type="button"
              className="soft"
              onClick={() => ("tile" in art ? c.drawTile() : c.draw(blank()))}
            >
              New
            </button>
            <span>Tap or drag to draw. Save to apply.</span>
            <button
              type="button"
              className="plain"
              onClick={() => {
                if (c.dirty && !confirm("Discard this drawing?")) return;
                c.view("Canvas");
                c.mark(false);
                c.drawing(undefined);
              }}
            >
              Cancel
            </button>
          </div>
          <Pixel
            key={art.id}
            object={art}
            save={c.saveArt}
            active={mode === "Pixels"}
            mark={c.mark}
          />
        </div>
      )}
      {mode === "Log" && <RunLog run={c.report} game={c.game} code={c.code} />}
    </>
  );
}
function Shell({ mini }: { mini: boolean }) {
  const c = useLab();
  const { project: p } = c;
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (mini) return;
    const viewport = window.visualViewport;
    function resize() {
      if (root.current)
        root.current.style.height =
          viewport && viewport.scale === 1 && c.mode === "Python" ? `${viewport.height}px` : "";
    }
    resize();
    viewport?.addEventListener("resize", resize);
    function key(e: KeyboardEvent) {
      if (
        c.playing ||
        c.modal ||
        c.mode !== "Canvas" ||
        document.querySelector("dialog[open]") ||
        (e.target instanceof HTMLElement &&
          e.target.closest("input,textarea,select,[contenteditable=true]"))
      )
        return;
      const k = e.key.toLowerCase(),
        mod = e.metaKey || e.ctrlKey;
      if (mod && k === "z") e.shiftKey ? p.redo() : p.undo();
      else if (mod && k === "y") p.redo();
      else if (mod && k === "c" && c.item) c.copy(c.item);
      else if (mod && k === "v" && c.clipboard) c.paste(c.clipboard);
      else if (mod && k === "d" && c.item) c.paste(c.item, true);
      else if (mod || e.altKey) return;
      else if (k === "escape" || k === "v") c.stop();
      else if (k === "h") c.setTool("Hand");
      else if (k === "g") c.snap(!c.grid);
      else if (k === "e") c.setTool("Erase");
      else if (k === "delete" || k === "backspace") c.remove();
      else if (k === "p") c.playtest(c.level.id);
      else return;
      e.preventDefault();
    }
    function leaving(e: BeforeUnloadEvent) {
      if (c.dirty) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    window.addEventListener("keydown", key);
    window.addEventListener("beforeunload", leaving);
    return () => {
      viewport?.removeEventListener("resize", resize);
      window.removeEventListener("keydown", key);
      window.removeEventListener("beforeunload", leaving);
    };
  }, [mini, c, p]);
  return (
    <div className="editor labEditor" ref={root} style={theme(c.demo)} data-demo={c.demo.id}>
      <Header />
      {p.failure && (
        <div role="alert" className="error">
          {p.failure}
        </div>
      )}
      <div className="layout labLayout" data-view={c.mode}>
        <div className="viewArea">
          <Views />
          <EditorViews />
        </div>
        {(c.mode === "Canvas" || c.mode === "Python") && <RightPanel />}
      </div>
      {!mini && <Dialogs />}
    </div>
  );
}
export function Workshop({
  demo,
  project,
  mini = false,
}: {
  demo: Demo;
  project: Project;
  mini?: boolean;
}) {
  const model = useWorkspace(demo, project);
  return (
    <Context.Provider value={model}>
      <Shell mini={mini} />
    </Context.Provider>
  );
}
