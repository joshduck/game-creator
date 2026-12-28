import { produce } from "immer";
import { useCallback, useEffect, useRef, useState } from "react";
import { fresh, type Game, NewerProject, parseProject } from "./model";
import { snapshot } from "./recovery";
import { type Revision, recent, remember, save, sync } from "./storage";

type History = { game: Game; past: Game[]; future: Game[]; opening?: boolean; blocked?: string };
export type Edit = (change: (draft: Game) => void) => void;
export function useProject() {
  const [history, set] = useState<History>();
  // Tie the badge to the exact revision, including undo and redo. A fresh
  // render must never inherit Saved from the previous asynchronous write.
  const [result, report] = useState<{ revision: History; status: string }>();
  const status = !history ? "Opening…" : result?.revision === history ? result.status : "Saving…";
  const [failure, fail] = useState("");
  const checkpoints = useRef(new Set<string>());
  const stamps = useRef(new Map<string, number>());
  const pending = useRef(Promise.resolve());
  const open = useCallback(({ game, stamp }: Revision) => {
    const checked = parseProject(game);
    stamps.current.set(game.id, stamp);
    if (stamp) checkpoints.current.add(game.id);
    set({ game: checked, past: [], future: [], opening: true });
  }, []);
  useEffect(() => {
    recent()
      .then(open)
      .catch((error) => {
        // Never replace the last open project or its pointer with an empty
        // autosave if the format is too new or the database cannot be read.
        const message =
          error instanceof NewerProject
            ? error.message
            : "Couldn’t open local saves. Look for recovery copies in Files. Export a backup before leaving.";
        set({ game: fresh(false), past: [], future: [], blocked: message });
      });
  }, [open]);
  useEffect(() => {
    if (!history) return;
    const { game } = history;
    let active = true;
    pending.current = pending.current.then(async () => {
      try {
        if (history.blocked) throw Error(history.blocked);
        const expected = stamps.current.get(game.id) ?? 0;
        if (history.opening && expected) {
          await remember(game.id, expected);
        } else {
          const stamp = await save(game, expected, checkpoints.current.has(game.id));
          checkpoints.current.delete(game.id);
          stamps.current.set(game.id, stamp);
          snapshot(game, stamp);
        }
        const warning = await sync(game, !!history.opening);
        if (active) {
          report({ revision: history, status: "Saved" });
          fail(warning);
        }
      } catch (e) {
        if (active) {
          report({ revision: history, status: "Unsaved" });
          fail(
            history.blocked ??
              (e instanceof Error && e.message.startsWith("Another tab")
                ? e.message
                : "Local save failed. Export a backup before leaving."),
          );
        }
      }
    });
    return () => {
      active = false;
    };
  }, [history]);
  useEffect(() => {
    if (status === "Saved") return;
    function leaving(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", leaving);
    return () => window.removeEventListener("beforeunload", leaving);
  }, [status]);
  const edit = useCallback<Edit>(
    (change) =>
      set((current) => {
        if (!current) return current;
        const game = produce(current.game, (draft) => {
          change(draft);
          // Keep the redundant entry field for readers of older project files.
          if (draft.levels[0]) draft.entry = draft.levels[0].id;
        });
        if (game === current.game) return current;
        return {
          blocked: current.blocked,
          game,
          past: [...current.past.slice(-59), current.game],
          future: [],
        };
      }),
    [],
  );
  function undo() {
    set((h) => {
      const previous = h?.past.at(-1);
      if (!h || !previous) return h;
      return {
        blocked: h.blocked,
        game: previous,
        past: h.past.slice(0, -1),
        future: [h.game, ...h.future],
      };
    });
  }
  function redo() {
    set((h) => {
      const next = h?.future[0];
      if (!h || !next) return h;
      return {
        blocked: h.blocked,
        game: next,
        past: [...h.past, h.game],
        future: h.future.slice(1),
      };
    });
  }
  return {
    history,
    edit,
    open,
    status,
    failure,
    undo,
    redo,
    clearSyncWarning: () => {
      if (status === "Saved") fail("");
    },
  };
}
