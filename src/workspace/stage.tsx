import {
  CodeXml,
  FolderOpen,
  History,
  Map as MapIcon,
  Palette,
  Play,
  Redo2,
  Undo2,
  X,
} from "lucide-react";
import { type ReactNode, useLayoutEffect } from "react";
import { bound, Canvas } from "../editor/Canvas";
import { copyName } from "../editor/model";
import { Pixel, useFrameClipboard } from "../editor/Pixel";

import { RunLog } from "../editor/RunLog";
import { Code } from "../python/Code";
import { activeRules, source } from "../python/convert";
import { useStudio } from "./model";
import { BehaviourPicker, Rules } from "./Rules";
export function GameActions() {
  const c = useStudio(),
    p = c.project;
  return (
    <>
      {" "}
      <button type="button" className="plain" aria-label="Files" onClick={() => c.open("files")}>
        <FolderOpen />
        <span>Files</span>
      </button>
      <button
        type="button"
        className="plain"
        aria-label="Undo"
        title="Undo"
        disabled={
          import.meta.env.PANEL_LAB && c.mode === "Pixels"
            ? !c.pixelHistory.undo
            : !p.history?.past.length
        }
        onClick={import.meta.env.PANEL_LAB && c.mode === "Pixels" ? c.pixelHistory.undo : p.undo}
      >
        <Undo2 />
      </button>
      <button
        type="button"
        className="plain"
        aria-label="Redo"
        title="Redo"
        disabled={
          import.meta.env.PANEL_LAB && c.mode === "Pixels"
            ? !c.pixelHistory.redo
            : !p.history?.future.length
        }
        onClick={import.meta.env.PANEL_LAB && c.mode === "Pixels" ? c.pixelHistory.redo : p.redo}
      >
        <Redo2 />
      </button>
      <div className="spacer" />
      <button
        type="button"
        className="plain replayButton"
        aria-label="Replay"
        aria-hidden={!!c.playing}
        title="Replay the last run"
        disabled={!c.report}
        onClick={() => c.view("Log")}
      >
        <History />
        <span>Replay</span>
      </button>
      <button
        type="button"
        className="plain"
        title={"Start at " + c.game.levels[0]?.name}
        onClick={() => c.playtest(c.game.levels[0]!.id)}
      >
        <span className="playDestination">
          Play game
          {!import.meta.env.PANEL_LAB && <small aria-hidden="true">{c.game.levels[0]?.name}</small>}
        </span>
      </button>
      <button
        type="button"
        className="playNow"
        title={"Play " + c.level.name}
        onClick={() => c.playtest(c.level.id)}
      >
        <Play fill="currentColor" />
        <span className="playDestination">
          Play level{!import.meta.env.PANEL_LAB && <small aria-hidden="true">{c.level.name}</small>}
        </span>
      </button>
    </>
  );
}
export function MapBoard({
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
  const c = useStudio();
  const { game, level, cam, top, zoom, corner } = c;

  const screen = c.def && ["Button", "Label"].includes(c.def.behavior);
  return (
    <div className="worldColumn">
      <div className="worldView">
        <fieldset className="board" aria-label="Map and objects">
          <Canvas
            key={level.id}
            game={game}
            level={c.brushLevel}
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
              c.change((l, draft) => {
                edit(l, draft);
                if (
                  eraseObjects &&
                  c.tool === "Erase" &&
                  l.controller &&
                  !l.items.some((i) => i.id === l.controller)
                )
                  delete l.controller;
              })
            }
            eraseObjects={eraseObjects}
            tileKey={c.tileKey}
            pickTile={!eraseObjects ? c.inspectTile : undefined}
          />
          {cursor}
          {corner && (
            <div className="startPoint">
              <b
                style={{
                  left: ((corner.x - (screen ? 0 : cam)) / 384) * 100 + "%",
                  top: ((corner.y - (screen ? 0 : top)) / 216) * 100 + "%",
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
export function Editors({
  close,
  tabs,
  feedback,
}: {
  close: () => void;
  tabs: boolean;
  feedback?: HTMLElement | null;
}) {
  const c = useStudio(),
    { mode, art } = c;
  const instance =
    !import.meta.env.PANEL_LAB &&
    c.item &&
    c.def &&
    (c.def.instanceCode ?? c.def.behavior === "Button")
      ? c.item
      : undefined;
  const isPixel = mode === "Pixels";
  useLayoutEffect(() => {
    if (mode !== "Python" || !c.replaySource?.rule || c.owner.id !== c.replaySource.id) return;
    const block = Array.from(
      document.querySelectorAll<HTMLElement>(".sheetScroll [data-rule]"),
    ).find((node) => node.dataset.rule === c.replaySource?.rule);
    if (!block) return;
    block.scrollIntoView({ block: "start" });
    block.classList.add("replayRule");
    return () => block.classList.remove("replayRule");
  }, [mode, c.replaySource, c.owner.id]);
  const frameClipboard = useFrameClipboard();
  const heading =
    mode === "Python"
      ? "Python · " + c.owner.name
      : mode === "Log"
        ? "Replay"
        : art
          ? (c.returnCopy && c.def ? copyName(c.returnCopy, c.def) + " › " : "Pixels · ") +
            (c.draftName ||
              ("tile" in art ? c.game.tileTypes?.[art.id]?.name : c.game.objects[art.id]?.name) ||
              art.name)
          : "";
  return (
    <section
      className="overMap viewArea"
      hidden={mode === "Canvas"}
      data-editor={mode}
      aria-label={heading}
    >
      {(mode !== "Python" || import.meta.env.PANEL_LAB) && (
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
          {isPixel && import.meta.env.PANEL_LAB && (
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
      )}
      {mode === "Python" && (
        <div className="mode">
          <Code
            breadcrumb={c.returnCopy && c.def ? copyName(c.returnCopy, c.def) : undefined}
            sheet={!import.meta.env.PANEL_LAB}
            feedback={feedback}
            close={close}
            behaviours={
              instance && c.def
                ? {
                    blocks: (
                      <div className="sharedCode">
                        <details>
                          <summary>Shared code · {c.def.name}</summary>
                          <pre>
                            {[
                              ...activeRules(c.def).map((p) => source(c.def!, p, c.game)),
                              c.def.code,
                            ]
                              .filter(Boolean)
                              .join("\n\n") || "No shared events yet."}
                          </pre>
                        </details>
                        <button type="button" className="soft" onClick={() => c.code(c.def!.id)}>
                          Edit type
                        </button>
                      </div>
                    ),
                    picker: null,
                  }
                : c.def && !import.meta.env.PANEL_LAB
                  ? { blocks: <Rules d={c.def} />, picker: <BehaviourPicker d={c.def} /> }
                  : undefined
            }
            edit={c.edit}
            target={instance?.id ?? c.owner.id}
            line={c.line}
            level={c.level}
            game={c.game}
            active={!c.playing}
            instance={instance && c.def ? copyName(instance, c.def) : undefined}
            navigate={c.navigate}
          />
        </div>
      )}
      {art && (
        <div className="mode pixelMode" hidden={!isPixel}>
          <Pixel
            live={!import.meta.env.PANEL_LAB}
            clipboard={frameClipboard}
            history={import.meta.env.PANEL_LAB ? undefined : c.setPixelHistory}
            draftName={c.draftName}
            key={art.id}
            object={art}
            save={c.saveArt}
            active={isPixel}
            mark={c.mark}
          />
        </div>
      )}
      {(mode === "Log" || (mode === "Python" && c.replaySource)) && (
        <RunLog hidden={mode !== "Log"} run={c.report} game={c.game} code={c.replayCode} />
      )}
    </section>
  );
}
