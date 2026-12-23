import {
  ArrowLeft,
  ChevronDown,
  CodeXml,
  Gamepad2,
  Layers3,
  Map as MapIcon,
  Palette,
  Plus,
  SlidersHorizontal,
} from "lucide-react";
import { type CSSProperties, type ReactNode, useState } from "react";
import { Modal } from "../../src/editor/ui";
import { Inspector, LevelTree } from "../../src/workspace/inspector";
import { demos } from "../panels/design";
import { Context, type Project, useLab, useWorkspace } from "../panels/model";
import { Dialogs, HeartButton } from "../panels/workshop";
import { link, type Trial, trials } from "./design";
import { type Menu, Toolbox } from "./tools";
export const colors = (t: Trial) => ({ "--accent": t.color, "--tint": t.tint }) as CSSProperties;

import { Editors, GameActions, MapBoard } from "../../src/workspace/stage";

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
      <GameActions />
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

import { useInteraction } from "../../src/workspace/interaction";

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
  const { workspace, root, overlay, menu, choose, visible, tree, clear, show, close } =
    useInteraction(c, { mini, gameFirst, controls: !!controls, panel: !!panel, trial });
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
