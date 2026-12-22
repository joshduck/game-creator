import { produce } from "immer";
import { useCallback, useEffect, useRef, useState } from "react";
import { fresh, type Game, parseProject } from "./model";
import { type Revision, recent, save, sync } from "./storage";

type History = { game: Game; past: Game[]; future: Game[] };
export type Edit = (change: (draft: Game) => void) => void;
export function useProject() {
  const [history, set] = useState<History>();
  // Tie the badge to the exact revision, including undo and redo. A fresh
  // render must never inherit Saved from the previous asynchronous write.
  const [result, report] = useState<{ revision: History; status: string }>();
  const status = !history ? "Opening…" : result?.revision === history ? result.status : "Saving…";
  const [failure, fail] = useState("");
  const expectedSaves = useRef(new Set<string>());
  const stamps = useRef(new Map<string, number>());
  const pending = useRef(Promise.resolve());
  const open = useCallback(({ game, stamp }: Revision) => {
    stamps.current.set(game.id, stamp);
    set({ game: parseProject(game), past: [], future: [] });
  }, []);
  useEffect(() => {
    recent()
      .then(open)
      .catch(() => {
        open({ game: fresh(false), stamp: 0 });
        fail("Unable to open local saves. Export a backup before leaving.");
      });
  }, [open]);
  useEffect(() => {
    if (!history) return;
    const { game } = history;
    let active = true;
    pending.current = pending.current.then(async () => {
      try {
        const expectedInitial = !expectedSaves.current.has(game.id);
        const stamp = await save(game, stamps.current.get(game.id) ?? 0);
        expectedSaves.current.add(game.id);
        stamps.current.set(game.id, stamp);
        const warning = expectedInitial ? "" : await sync(game);
        if (active) {
          report({ revision: history, status: "Saved" });
          fail(warning);
        }
      } catch (e) {
        if (active) {
          report({ revision: history, status: "Unsaved" });
          fail(
            e instanceof Error && e.message.startsWith("Another tab")
              ? e.message
              : "Local save failed. Export a backup before leaving.",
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
        return { game, past: [...current.past.slice(-59), current.game], future: [] };
      }),
    [],
  );
  function undo() {
    set((h) => {
      const previous = h?.past.at(-1);
      if (!h || !previous) return h;
      return { game: previous, past: h.past.slice(0, -1), future: [h.game, ...h.future] };
    });
  }
  function redo() {
    set((h) => {
      const next = h?.future[0];
      if (!h || !next) return h;
      return { game: next, past: [...h.past, h.game], future: h.future.slice(1) };
    });
  }
  return { history, edit, open, status, failure, undo, redo };
}
