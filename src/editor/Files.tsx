import { Copy, Download, FilePlus2, History, LibraryBig, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import { fresh, type Game, parseProject } from "./model";
import {
  bundle,
  copy,
  download,
  listProjects,
  type Revision,
  readBundle,
  versions,
} from "./storage";
import { Modal } from "./ui";
export function Files({
  game,
  open,
  close,
}: {
  game: Game;
  open: (r: Revision) => void;
  close: () => void;
}) {
  const [saved, setSaved] = useState<Revision[]>([]);
  const [past, setPast] = useState<Revision[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    Promise.all([listProjects(), versions(game.id)])
      .then(([list, versions]) => {
        setSaved(list);
        setPast(versions);
      })
      .catch(() => setError("Local projects are unavailable."));
  }, [game.id]);
  function load(game: Game, stamp = 0) {
    try {
      open({ game: parseProject(game), stamp });
      close();
    } catch {
      setError("Unable to read this project. Your current game is safe.");
    }
  }
  return (
    <Modal title="My projects" close={close}>
      <div className="options">
        <button type="button" onClick={() => load(fresh(false))}>
          <FilePlus2 />
          Blank game
        </button>
        <button type="button" className="soft" onClick={() => load(fresh(true))}>
          <LibraryBig />
          Cozy Cats
        </button>
        <button type="button" className="soft" onClick={() => load(copy(game))}>
          <Copy />
          Save a copy
        </button>
        <button
          type="button"
          className="soft"
          onClick={() => download(bundle(game), game.name + ".gamestudio")}
        >
          <Download />
          Export project
        </button>
        <label className="file">
          <Upload />
          Import project
          <input
            type="file"
            aria-label="Import project"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              try {
                load(copy(await readBundle(file)));
              } catch {
                setError("Use a Game Studio project bundle. Your current game is safe.");
              }
            }}
          />
        </label>
      </div>
      <p>
        Saved in this browser. Export a backup to Files before switching devices or clearing browser
        data.
      </p>
      {error && <p role="alert">{error}</p>}
      <h3>Saved games</h3>
      {saved.map((r) => (
        <button
          type="button"
          className="fileRow"
          key={r.game.id}
          onClick={() => load(r.game, r.stamp)}
        >
          {r.game.name}
          <small>{new Date(r.stamp).toLocaleString()}</small>
        </button>
      ))}
      {past.length > 0 && (
        <>
          <h3>
            <History size={18} />
            Recover a previous version
          </h3>
          {past.map((r) => (
            <button
              type="button"
              key={r.stamp}
              className="fileRow"
              onClick={() => load(copy(r.game))}
            >
              Restore copy<small>{new Date(r.stamp).toLocaleString()}</small>
            </button>
          ))}
        </>
      )}
      <a href="?lab">Performance lab and device check</a>
    </Modal>
  );
}
