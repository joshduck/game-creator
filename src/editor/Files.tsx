import {
  Copy,
  Download,
  FilePlus2,
  History,
  LibraryBig,
  Link,
  Play,
  Unlink,
  Upload,
} from "lucide-react";
import { useEffect, useState } from "react";
import { fresh, type Game, garden, parseProject } from "./model";
import {
  bundle,
  canLink,
  copy,
  disconnect,
  download,
  linkExisting,
  linked,
  linkNew,
  listProjects,
  type Revision,
  readBundle,
  standalone,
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
  const [handle, setHandle] = useState("");
  const [offline, ready] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (navigator.serviceWorker) navigator.serviceWorker.ready.then(() => ready(true));
    linked(game.id)
      .then((link) => setHandle(link?.handle.name ?? ""))
      .catch(() => {});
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
        <button type="button" className="soft" onClick={() => load(garden())}>
          <LibraryBig />
          Garden Trail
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
        <button
          type="button"
          className="soft"
          onClick={() =>
            standalone(game).catch(() => setError("Player could not be loaded. Try again online."))
          }
        >
          <Play />
          Export game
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
      <p>
        {offline ? "Available offline on this device." : "Open online to finish offline setup."}{" "}
        Export game creates a self-contained HTML file.
      </p>
      {canLink && (
        <>
          <h3>Sync to a file</h3>
          <p>
            {handle
              ? "Linked to " + handle + ". Edits also save here."
              : "Choose a file in a local or synced folder. Edits also save there."}
          </p>
          <div className="options">
            {handle ? (
              <button
                type="button"
                className="soft"
                onClick={() => disconnect(game.id).then(() => setHandle(""))}
              >
                <Unlink />
                Unlink
              </button>
            ) : (
              <button
                type="button"
                className="soft"
                onClick={() =>
                  linkNew(game)
                    .then(() => linked(game.id))
                    .then((v) => setHandle(v?.handle.name ?? ""))
                    .catch((e) => {
                      if (e.name !== "AbortError") setError("Could not link this file.");
                    })
                }
              >
                <Link />
                Link new file
              </button>
            )}
            <button
              type="button"
              className="soft"
              onClick={() =>
                linkExisting()
                  .then((project) => load(project))
                  .catch((e) => {
                    if (e.name !== "AbortError")
                      setError("Choose a valid .gamestudio file and allow editing.");
                  })
              }
            >
              Open &amp; sync
            </button>
          </div>
        </>
      )}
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
