import { useEffect, useRef, useState } from "react";
import type { Menu } from "./menus";
import type { Workspace } from "./model";

function selection(c: Workspace) {
  return [c.level.id, c.panel, c.item?.id, c.def?.id, c.reveal].join("/");
}

export function useInteraction(
  c: Workspace,
  {
    mini = false,
    gameFirst = true,
    controls = true,
    panel = true,
    trial = { index: 1, shelf: false },
  }: {
    mini?: boolean;
    gameFirst?: boolean;
    controls?: boolean;
    panel?: boolean;
    trial?: { index: number; shelf: boolean };
  } = {},
) {
  const { project } = c;
  const id = selection(c);
  const [closed, hide] = useState<string | undefined>(
    gameFirst || trial.index === 0 ? undefined : id,
  );
  const [menu, choose] = useState<Menu | undefined>(
    mini && trial.shelf ? (trial.index === 1 ? "Draw map" : "Place object") : undefined,
  );
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const container = root.current;
    if (!container || mini || c.mode !== "Python") return;
    const viewport = window.visualViewport;
    let before: number | undefined;
    let frame = 0;
    function resize() {
      if (!container) return;
      const height = viewport && viewport.scale === 1 ? viewport.height : window.innerHeight;
      const sheet = container.querySelector(".sheetScroll");
      const compact =
        height < window.innerHeight - 100 ||
        (height <= 450 && !!sheet?.querySelector(".cm-content:focus"));
      container.style.height = height + "px";
      container.style.top = viewport && viewport.scale === 1 ? viewport.offsetTop + "px" : "";
      container.toggleAttribute("data-keyboard", compact);
      if (!sheet) return;
      cancelAnimationFrame(frame);
      if (compact) {
        before ??= sheet.scrollTop;
        frame = requestAnimationFrame(() => {
          const cursor = sheet.querySelector(".cm-cursor") ?? sheet.querySelector(".cm-activeLine");
          if (!cursor) return;
          const bounds = sheet.getBoundingClientRect();
          const caret = cursor.getBoundingClientRect();
          if (caret.top < bounds.top + 48 || caret.bottom > bounds.bottom - 18)
            sheet.scrollTop += caret.bottom - bounds.top - bounds.height * 0.74;
        });
      } else if (before !== undefined) {
        sheet.scrollTop = before;
        before = undefined;
      }
    }
    resize();
    viewport?.addEventListener("resize", resize);
    viewport?.addEventListener("scroll", resize);
    container.addEventListener("focusin", resize);
    container.addEventListener("focusout", resize);
    return () => {
      cancelAnimationFrame(frame);
      viewport?.removeEventListener("resize", resize);
      viewport?.removeEventListener("scroll", resize);
      container.removeEventListener("focusin", resize);
      container.removeEventListener("focusout", resize);
      container.removeAttribute("data-keyboard");
      container.style.height = "";
      container.style.top = "";
    };
  }, [c.mode, mini]);
  const tileOpen =
    panel &&
    c.panel === "Map" &&
    (c.tool === c.tile || (c.art && "tile" in c.art && c.art.id === c.tile && c.mode === "Pixels"));
  const visible =
    !!tileOpen || (closed !== id && !!(c.def || c.panel === "Levels" || c.panel === "Game"));
  const tree = trial.index === 0 || (trial.index === 1 && !visible);
  const overlay = c.mode !== "Canvas";
  function browse() {
    hide(id);
    c.stop();
    choose(undefined);
  }
  function clear() {
    if (import.meta.env.PANEL_LAB) browse();
    else {
      show();
      c.section("Game");
    }
  }
  function show() {
    hide(undefined);
    choose(undefined);
  }
  function close() {
    if (!import.meta.env.PANEL_LAB) {
      c.closeEditor();
      choose(undefined);
      return;
    }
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
    function protectDraft(e: BeforeUnloadEvent) {
      if (c.dirty) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    window.addEventListener("beforeunload", protectDraft);
    function commands(e: KeyboardEvent) {
      if (c.playing || c.modal || document.querySelector("dialog[open]") || e.defaultPrevented)
        return;
      const key = e.key.toLowerCase(),
        mod = e.metaKey || e.ctrlKey;
      if (mod && e.shiftKey && key === "f" && c.mode === "Python") {
        const field = root.current?.querySelector<HTMLInputElement>(".methodSearch");
        field?.dispatchEvent(new Event("search-methods"));
        field?.focus();
        field?.select();
      } else if (key === "f5" || (mod && key === "enter")) {
        if (!e.repeat) workspace.playtest(e.shiftKey ? c.game.entry : c.level.id);
      } else if (mod && key === "s") {
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)
          e.target.blur();
        if (c.mode === "Pixels")
          root.current?.querySelector<HTMLButtonElement>("[data-save-art]")?.click();
      } else return;
      e.preventDefault();
      e.stopPropagation();
    }
    function key(e: KeyboardEvent) {
      if (c.playing || c.modal || document.querySelector("dialog[open]") || e.defaultPrevented)
        return;
      const k = e.key.toLowerCase(),
        mod = e.ctrlKey || e.metaKey;
      if (
        c.mode === "Pixels" &&
        mod &&
        (k === "z" || k === "y") &&
        !(e.target instanceof HTMLInputElement)
      ) {
        const history = import.meta.env.PANEL_LAB ? c.pixelHistory : project;
        const action = k === "y" || e.shiftKey ? history.redo : history.undo;
        action?.();
        e.preventDefault();
        return;
      }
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
      } else if (k === "e") {
        c.setTool("Erase");
        choose(undefined);
      } else if ((k === "delete" || k === "backspace") && visible) c.remove();
      else if (
        c.item &&
        visible &&
        ["arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)
      ) {
        const step = e.shiftKey ? 10 : 1;
        const { screen, x, y } = c.item;
        const dx = k === "arrowleft" ? -step : k === "arrowright" ? step : 0;
        const dy = k === "arrowup" ? -step : k === "arrowdown" ? step : 0;
        c.patch({
          x: Math.max(0, Math.min(x + dx, screen ? 384 : c.level.width)),
          y: Math.max(0, Math.min(y + dy, screen ? 216 : c.level.height)),
        });
      } else if (k === "p") workspace.playtest(c.level.id);
      else return;
      e.preventDefault();
    }

    window.addEventListener("keydown", commands, true);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", commands, true);
      window.removeEventListener("keydown", key);
      window.removeEventListener("beforeunload", protectDraft);
    };
  });
  return { workspace, root, overlay, menu, choose, visible, tree, clear, show, close };
}
