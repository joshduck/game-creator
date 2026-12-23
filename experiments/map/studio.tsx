import {
  ArrowLeft,
  ChevronDown,
  CodeXml,
  FolderOpen,
  Gamepad2,
  Layers3,
  Map as MapIcon,
  Palette,
  Play,
  Plus,
  Redo2,
  ScrollText,
  SlidersHorizontal,
  Undo2,
  X,
} from "lucide-react";
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { bound, Canvas } from "../../src/editor/Canvas";
import { copyName } from "../../src/editor/model";
import { Pixel } from "../../src/editor/Pixel";
import { RunLog } from "../../src/editor/RunLog";
import { Modal } from "../../src/editor/ui";
import { Code } from "../../src/python/Code";
import { demos } from "../panels/design";
import { Context, type Project, useLab, useWorkspace, type Workspace } from "../panels/model";
import { Dialogs, HeartButton } from "../panels/workshop";
import { link, type Trial, trials } from "./design";
import { Inspector, LevelTree } from "./inspector";
import { type Menu, Toolbox } from "./tools";
export const colors = (t: Trial) => ({ "--accent": t.color, "--tint": t.tint }) as CSSProperties;

function MapBoard({
  visible,
  clear,
  eraseObjects,
  cursor,
}: {
  cursor?: ReactNode;
  visible: boolean;
  clear: () => void;
  eraseObjects: boolean;
}) {
  const c = useLab();
  const { game, level, cam, top, zoom, corner } = c;
  const screen = c.def && ["Button", "Label"].includes(c.def.behavior);
  return (
    <div className="worldColumn">
      <div className="worldView">
        <fieldset className="board" aria-label="Map and objects">
          <Canvas
            key={level.id}
            game={game}
            level={level}
            tool={c.rectangle ? "Select" : c.tool}
            selected={visible ? (c.item?.id ?? "") : ""}
            brush={c.brush}
            grid={c.grid}
            zoom={zoom}
            cam={cam}
            top={top}
            setTop={(v) => c.raise(bound(v, level.height - 216))}
            setCam={(v) => c.pan(bound(v, level.width - 384))}
            setZoom={(v) => {
              if (!c.rectangle && c.batch !== "row") c.scale(Math.max(100, bound(v, 400)));
            }}
            select={(id) => {
              if (!id) clear();
              else c.pick(id);
            }}
            place={c.place}
            update={(edit) =>
              c.change((l) => {
                edit(l);
                if (
                  eraseObjects &&
                  c.tool === "Erase" &&
                  l.controller &&
                  !l.items.some((i) => i.id === l.controller)
                )
                  delete l.controller;
              })
            }
            pickTile={c.panel === "Map" && !eraseObjects ? c.pickTile : undefined}
          />
          {cursor}
          {corner && (
            <div className="startPoint">
              <b
                style={{
                  left: ((corner.x - (screen ? 0 : cam) + (c.rectangle ? 8 : 0)) / 384) * 100 + "%",
                  top: ((corner.y - (screen ? 0 : top) + (c.rectangle ? 8 : 0)) / 216) * 100 + "%",
                }}
              >
                1
              </b>
            </div>
          )}
        </fieldset>
      </div>
    </div>
  );
}
function Header({
  home,
  trial,
  compare,
  links,
}: {
  home?: string;
  trial: Trial;
  compare: () => void;
  links?: ReactNode;
}) {
  const c = useLab(),
    p = c.project;
  function leave(e: React.MouseEvent) {
    if ((c.dirty || p.status !== "Saved") && !confirm("Leave with unsaved changes?"))
      e.preventDefault();
  }
  return (
    <header className="labTop">
      <a className="roundHome" aria-label="All demos" onClick={leave} href={home ?? "./"}>
        <ArrowLeft />
        <span>Studio Lab</span>
      </a>
      {links ?? (
        <>
          <div className="switchTrials">
            {trials.map((t) => (
              <a
                key={t.id}
                aria-current={t.id === trial.id ? "page" : undefined}
                onClick={(e) => (t.id === trial.id ? e.preventDefault() : leave(e))}
                title={t.name + " · " + t.label}
                href={link(t)}
              >
                {t.id}
              </a>
            ))}
          </div>
          <button
            type="button"
            className="plain tuning"
            aria-label="Compare layouts"
            onClick={compare}
          >
            <SlidersHorizontal />
            Compare
          </button>
        </>
      )}
      <HeartButton key={trial.id} id={"map-" + trial.id} />
      <div className="spacer" />
      <button type="button" className="plain" aria-label="Files" onClick={() => c.open("files")}>
        <FolderOpen />
        <span>Files</span>
      </button>
      <button
        type="button"
        className="plain"
        aria-label="Undo"
        title="Undo"
        disabled={!p.history?.past.length || c.mode === "Pixels"}
        onClick={p.undo}
      >
        <Undo2 />
      </button>
      <button
        type="button"
        className="plain"
        aria-label="Redo"
        title="Redo"
        disabled={!p.history?.future.length || c.mode === "Pixels"}
        onClick={p.redo}
      >
        <Redo2 />
      </button>
      <button
        type="button"
        className="plain"
        aria-label="Replay"
        title="Replay the last run"
        disabled={!c.report}
        onClick={() => c.view("Log")}
      >
        <ScrollText />
      </button>
      <button type="button" className="plain" onClick={() => c.playtest(c.game.levels[0]!.id)}>
        Play game
      </button>
      <button type="button" className="playNow" onClick={() => c.playtest(c.level.id)}>
        <Play fill="currentColor" />
        Play level
      </button>
    </header>
  );
}
function ContextBar({
  trial,
  selected,
  show,
}: {
  trial: Trial;
  selected: boolean;
  show: () => void;
}) {
  const c = useLab(),
    d = c.def;
  const paintable = d && !["Label", "Button"].includes(d.behavior);
  return (
    <div className="contextBar">
      <button
        type="button"
        className="plain"
        aria-label="Game properties"
        title="Game properties"
        onClick={() => c.section("Game")}
      >
        <Gamepad2 />
        <span>
          {c.game.name}
          <small>{c.project.status}</small>
        </span>
      </button>
      <button
        type="button"
        className="soft"
        aria-label="Levels"
        title="Switch, add or reorder levels"
        data-menu="Levels"
        onClick={() => c.open("levels")}
      >
        <Layers3 />
        <span>{trial.levelTabs ? "Levels" : c.level.name}</span>
        <ChevronDown />
      </button>
      <div className="spacer" />
      {trial.exitTabs && (
        <button
          type="button"
          className="plain"
          aria-pressed="true"
          onClick={() => c.view("Canvas")}
        >
          <MapIcon />
          Map
        </button>
      )}
      <button
        type="button"
        className="plain"
        title={
          selected ? "Open Python for " + c.owner.name : "Select an object, level or game first"
        }
        aria-label="Python"
        disabled={!selected}
        onClick={() => {
          show();
          c.view("Python");
        }}
      >
        <CodeXml />
        Python
      </button>
      <button
        type="button"
        className="plain"
        title={c.dirty ? "Continue your drawing" : "Edit shared artwork"}
        aria-label="Pixels"
        disabled={!c.dirty && !(selected && paintable) && c.panel !== "Map"}
        onClick={() => {
          if (c.art && c.dirty) c.draw(c.art);
          else if (c.panel === "Map") c.drawTile(c.tile);
          else if (paintable) c.draw(d);
        }}
      >
        <Palette />
        Pixels{c.dirty && <i title={"Continue " + c.art?.name} />}
      </button>
    </div>
  );
}
function LevelTabs() {
  const c = useLab();
  return (
    <div className="levelTabs">
      {c.game.levels.map((l, n) => (
        <button
          type="button"
          className="plain"
          key={l.id}
          aria-pressed={l === c.level}
          onClick={() => c.go(l.id)}
        >
          {n + 1} · {l.name}
        </button>
      ))}
      <button type="button" className="soft square" aria-label="Add a level" onClick={c.newLevel}>
        <Plus />
      </button>
    </div>
  );
}
function Editors({ close, tabs }: { close: () => void; tabs: boolean }) {
  const c = useLab(),
    { mode, art } = c;
  const isPixel = mode === "Pixels";
  const heading =
    mode === "Python"
      ? "Python · " + c.owner.name
      : mode === "Log"
        ? "Replay"
        : art
          ? "Pixels · " + art.name
          : "";
  return (
    <section
      className="overMap viewArea"
      hidden={mode === "Canvas"}
      data-editor={mode}
      aria-label={heading}
    >
      <div className="overlayTitle">
        {tabs && (
          <div className="modeSwitch">
            <button type="button" className="plain" onClick={close}>
              <MapIcon />
              Map
            </button>
            <button
              type="button"
              aria-pressed={mode === "Python"}
              className="plain"
              disabled={!c.def && c.panel !== "Game" && c.panel !== "Levels"}
              onClick={() => c.view("Python")}
            >
              <CodeXml />
              Python
            </button>
            <button
              type="button"
              aria-pressed={isPixel}
              className="plain"
              disabled={!art && (!c.def || ["Label", "Button"].includes(c.def.behavior))}
              onClick={() => {
                if (art) c.draw(art);
                else if (c.def) c.draw(c.def);
              }}
            >
              <Palette />
              Pixels
            </button>
          </div>
        )}
        <strong>{heading}</strong>
        {isPixel && (
          <>
            <small>
              {c.dirty ? "Draft kept until you save or discard" : "Save to apply your changes"}
            </small>
            <button
              type="button"
              className="plain"
              onClick={() => {
                if (c.dirty && !confirm("Discard this drawing?")) return;
                c.drawing(undefined);
                c.mark(false);
                close();
              }}
            >
              Discard
            </button>
          </>
        )}
        {!tabs && (
          <button
            type="button"
            className="soft square"
            aria-label="Close editor"
            title="Back to map"
            onClick={close}
          >
            <X />
          </button>
        )}
      </div>
      {mode === "Python" && (
        <div className="mode">
          <Code
            edit={c.edit}
            target={c.owner.id}
            line={c.line}
            level={c.level}
            game={c.game}
            active={!c.playing}
            instance={c.item && c.def ? copyName(c.item, c.def) : undefined}
            navigate={c.navigate}
          />
        </div>
      )}
      {art && (
        <div className="mode pixelMode" hidden={!isPixel}>
          <Pixel key={art.id} object={art} save={c.saveArt} active={isPixel} mark={c.mark} />
        </div>
      )}
      {mode === "Log" && <RunLog run={c.report} game={c.game} code={c.code} />}
    </section>
  );
}
function selection(c: Workspace) {
  return [c.level.id, c.panel, c.item?.id, c.def?.id, c.reveal].join("/");
}
type Preferences = Pick<Trial, "index" | "shelf" | "levelTabs" | "exitTabs">;
function initial(trial: Trial): Preferences {
  const q = new URL(location.href).searchParams;
  const side = q.get("panel");
  return {
    index: side && ["0", "1", "2"].includes(side) ? Number(side) : trial.index,
    shelf: q.has("shelf") ? q.get("shelf") === "1" : trial.shelf,
    levelTabs: q.has("levels") ? q.get("levels") === "1" : trial.levelTabs,
    exitTabs: q.has("tabs") ? q.get("tabs") === "1" : trial.exitTabs,
  };
}
function Comparison({
  trial,
  value,
  change,
  close,
}: {
  trial: Trial;
  value: Preferences;
  change: (v: Preferences) => void;
  close: () => void;
}) {
  function group(name: string, k: keyof Preferences, items: string[]) {
    return (
      <fieldset>
        <legend>{name}</legend>
        <div className="menuRow">
          {items.map((item, n) => {
            const v = k === "index" ? n : !!n;
            return (
              <button
                type="button"
                key={item}
                className="plain"
                aria-pressed={value[k] === v}
                onClick={() => change({ ...value, [k]: v })}
              >
                {item}
              </button>
            );
          })}
        </div>
      </fieldset>
    );
  }
  return (
    <Modal title="Compare layouts" close={close}>
      <div className="compareOptions">
        <p>Change one thing at a time. Your game and selection stay here.</p>
        {group("Choose a level", "levelTabs", ["Level picker", "Level tabs"])}
        {group("Pick objects, tiles and backgrounds", "shelf", ["Flyouts", "Submenus"])}
        {group("Browse object types and instances", "index", [
          "Split tree",
          "Tree on close",
          "Map only",
        ])}
        {group("Return from Python and Pixels", "exitTabs", ["Close with ×", "Map tab"])}
        <div className="menuRow">
          <button type="button" className="soft" onClick={() => change(trial)}>
            Restore {trial.id}
          </button>
          <button type="button" onClick={close}>
            Try this layout
          </button>
        </div>
      </div>
    </Modal>
  );
}
export type ToolState = { visible: boolean; menu?: Menu; choose: (name?: Menu) => void };
export function Studio({
  trial: base,
  project,
  mini = false,
  links,
  controls,
  gameFirst = false,
  panel,
  cursor,
}: {
  trial: Trial;
  project: Project;
  mini?: boolean;
  links?: ReactNode;
  controls?: (args: ToolState) => ReactNode;
  gameFirst?: boolean;
  panel?: (close: () => void) => ReactNode;
  cursor?: ReactNode;
}) {
  const [options, setOptions] = useState<Preferences>(() =>
    mini || controls ? base : initial(base),
  );
  const trial = { ...base, ...options };
  const [compare, config] = useState(false);
  function change(v: Preferences) {
    setOptions(v);
    const url = new URL(location.href);
    url.searchParams.set("panel", String(v.index));
    url.searchParams.set("levels", String(Number(v.levelTabs)));
    url.searchParams.set("shelf", String(Number(v.shelf)));
    url.searchParams.set("tabs", String(Number(v.exitTabs)));
    history.replaceState(null, "", url);
  }
  // Start every comparison from the same event-first configuration.
  const c = useWorkspace(demos[4]!, project, gameFirst ? "Game" : undefined);
  const id = selection(c);
  const [closed, hide] = useState<string | undefined>(
    gameFirst || trial.index === 0 ? undefined : id,
  );
  const [menu, choose] = useState<Menu | undefined>(
    mini && trial.shelf ? (trial.index === 1 ? "Draw map" : "Place object") : undefined,
  );
  const root = useRef<HTMLDivElement>(null);
  const tileOpen =
    panel &&
    c.panel === "Map" &&
    (c.tool === c.tile || (c.art && "tile" in c.art && c.art.id === c.tile && c.mode === "Pixels"));
  const visible =
    !!tileOpen || (closed !== id && !!(c.def || c.panel === "Levels" || c.panel === "Game"));
  const tree = trial.index === 0 || (trial.index === 1 && !visible);
  const overlay = c.mode !== "Canvas";
  function clear() {
    hide(id);
    c.stop();
    choose(undefined);
  }
  function show() {
    hide(undefined);
    choose(undefined);
  }
  function close() {
    if (panel && c.mode === "Pixels" && c.panel === "Map" && c.art?.id === c.tile)
      c.pickTile(c.tile);
    if (c.mode === "Pixels" && !c.dirty) c.drawing(undefined);
    c.view("Canvas");
    choose(undefined);
  }
  const workspace: Workspace = {
    ...c,
    pick(itemId) {
      if (controls) show();
      c.pick(itemId);
    },
    open(name) {
      if (name === "levels") {
        choose("Levels");
        return;
      }
      choose(undefined);
      c.open(name);
    },
    newLevel() {
      show();
      c.newLevel();
    },
    go(level, outline) {
      show();
      c.go(level, outline);
    },
    section(panel) {
      show();
      c.section(panel);
    },
    chooseType(type, retain) {
      show();
      c.chooseType(type, retain);
    },
    chooseInstance(i, l, center) {
      show();
      c.chooseInstance(i, l, center);
    },
    draw(d, kind) {
      choose(undefined);
      c.draw(d, kind);
    },
    playtest(start) {
      choose(undefined);
      c.playtest(start);
    },
    view(v) {
      choose(undefined);
      c.view(v);
    },
  };
  useEffect(() => {
    if (mini) return;
    const viewport = window.visualViewport;
    function resize() {
      if (root.current)
        root.current.style.height =
          viewport && viewport.scale === 1 && c.mode === "Python" ? viewport.height + "px" : "";
    }
    function key(e: KeyboardEvent) {
      if (c.playing || c.modal || document.querySelector("dialog[open]") || e.defaultPrevented)
        return;
      const k = e.key.toLowerCase(),
        mod = e.ctrlKey || e.metaKey;
      if (k === "escape" && overlay) {
        close();
        e.preventDefault();
        return;
      }
      if (
        overlay ||
        (e.target instanceof HTMLElement &&
          e.target.closest("input,textarea,select,[contenteditable=true]"))
      )
        return;
      if (mod && k === "z") e.shiftKey ? project.redo() : project.undo();
      else if (mod && k === "y") project.redo();
      else if (mod && k === "c" && visible && c.item) c.copy(c.item);
      else if (mod && k === "v" && c.clipboard) c.paste(c.clipboard);
      else if (mod && k === "d" && visible && c.item) c.paste(c.item, true);
      else if (mod || e.altKey) return;
      else if (k === "escape" && menu) choose(undefined);
      else if (k === "escape" && !c.batch && c.tool === "Select") clear();
      else if (k === "v" || k === "escape") {
        c.stop();
        choose(undefined);
      } else if (k === "h") {
        c.setTool("Hand");
        choose(gameFirst ? undefined : "Pan");
      } else if (k === "g") c.snap(!c.grid);
      else if (k === "e") {
        c.setTool("Erase");
        choose(undefined);
      } else if ((k === "delete" || k === "backspace") && visible) c.remove();
      else if (k === "p") workspace.playtest(c.level.id);
      else return;
      e.preventDefault();
    }
    resize();
    viewport?.addEventListener("resize", resize);
    window.addEventListener("keydown", key);
    return () => {
      viewport?.removeEventListener("resize", resize);
      window.removeEventListener("keydown", key);
    };
  });
  return (
    <Context.Provider value={workspace}>
      <div
        ref={root}
        className="editor labEditor mapLab"
        style={colors(trial)}
        data-trial={trial.id}
      >
        <Header
          home={gameFirst ? "/ux5/" : undefined}
          links={links}
          trial={trial}
          compare={() => {
            choose(undefined);
            config(true);
          }}
        />
        {project.failure && (
          <div role="alert" className="error">
            {project.failure}
          </div>
        )}
        <div
          className="labLayout mapWork"
          data-side={tree || visible}
          data-cover={c.mode !== "Python"}
          data-open={overlay}
        >
          <div className="stagePanel" inert={overlay}>
            {controls ? (
              controls({ visible, menu, choose })
            ) : (
              <>
                <ContextBar trial={trial} selected={visible} show={show} />
                {trial.levelTabs && <LevelTabs />}
                <Toolbox trial={trial} menu={menu} choose={choose} />
              </>
            )}
            <MapBoard
              visible={visible}
              clear={gameFirst ? () => workspace.section("Game") : clear}
              eraseObjects={!!controls}
              cursor={cursor}
            />
          </div>
          {(tree || visible) && (
            <div
              className="propertyColumn"
              data-split={tree && visible}
              inert={overlay && c.mode !== "Python" && !(gameFirst && c.mode === "Pixels")}
            >
              {tree && <LevelTree compact={visible} all={trial.index === 0} />}
              {visible && (panel ? panel(clear) : <Inspector close={clear} />)}
            </div>
          )}
          <Editors close={close} tabs={trial.exitTabs} />
        </div>
        {compare && (
          <Comparison trial={base} value={options} change={change} close={() => config(false)} />
        )}
        {!mini && <Dialogs />}
      </div>
    </Context.Provider>
  );
}
