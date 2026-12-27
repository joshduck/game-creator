import {
  CodeXml,
  FolderOpen,
  Map as MapIcon,
  Palette,
  Play,
  Redo2,
  ScrollText,
  Undo2,
  X,
} from "lucide-react";
import type { ReactNode } from "react";
import { bound, Canvas } from "../editor/Canvas";
import { copyName } from "../editor/model";
import { Pixel, useFrameClipboard } from "../editor/Pixel";
import { extent, project } from "../editor/projection";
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
        disabled={c.mode === "Pixels" ? !c.pixelHistory.undo : !p.history?.past.length}
        onClick={c.mode === "Pixels" ? c.pixelHistory.undo : p.undo}
      >
        <Undo2 />
      </button>
      <button
        type="button"
        className="plain"
        aria-label="Redo"
        title="Redo"
        disabled={c.mode === "Pixels" ? !c.pixelHistory.redo : !p.history?.future.length}
        onClick={c.mode === "Pixels" ? c.pixelHistory.redo : p.redo}
      >
        <Redo2 />
      </button>
      <div className="spacer" />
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
  const offset = c.rectangle ? 8 : 0;
  const start = corner && project(level, corner.x + offset, corner.y + offset);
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
            setTop={(v) => c.raise(bound(v, extent(level).height - 216))}
            setCam={(v) => c.pan(bound(v, extent(level).width - 384))}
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
            pickTile={c.panel === "Map" && !eraseObjects ? c.pickTile : undefined}
          />
          {cursor}
          {corner && (
            <div className="startPoint">
              <b
                style={{
                  left: (((screen ? corner.x : start!.x) - (screen ? 0 : cam)) / 384) * 100 + "%",
                  top: (((screen ? corner.y : start!.y) - (screen ? 0 : top)) / 216) * 100 + "%",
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
  const isPixel = mode === "Pixels";
  const frameClipboard = useFrameClipboard();
  const heading =
    mode === "Python"
      ? "Python · " + c.owner.name
      : mode === "Log"
        ? "Replay"
        : art
          ? "Pixels · " +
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
      )}
      {mode === "Python" && (
        <div className="mode">
          <Code
            sheet={!import.meta.env.PANEL_LAB}
            feedback={feedback}
            close={close}
            behaviours={
              c.item && c.def && !import.meta.env.PANEL_LAB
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
            target={c.item && !import.meta.env.PANEL_LAB ? c.item.id : c.owner.id}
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
          <Pixel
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
      {mode === "Log" && <RunLog run={c.report} game={c.game} code={c.code} />}
    </section>
  );
}
