import {
  Copy,
  Download,
  FilePlus2,
  History,
  LibraryBig,
  Link,
  Play,
  Share,
  Unlink,
  Upload,
} from "lucide-react";
import { useEffect, useState } from "react";
import { fresh, type Game, parseProject } from "./model";
import { starters } from "./starters";
import {
  bundle,
  canLink,
  canSaveToFiles,
  copy,
  disconnect,
  download,
  linkExisting,
  linked,
  linkNew,
  listProjects,
  type Revision,
  readBundle,
  saveToFiles,
  standalone,
  versions,
} from "./storage";
import { Modal } from "./ui";
export function Files({
  game,
  unsaved,
  open,
  close,
}: {
  game: Game;
  unsaved: boolean;
  open: (r: Revision) => void;
  close: () => void;
}) {
  const [saved, setSaved] = useState<Revision[]>([]);
  const [past, setPast] = useState<Revision[]>([]);
  const [handle, setHandle] = useState("");
  const [offline, ready] = useState(false);
  const [error, setError] = useState("");
  const [sharing] = useState(canSaveToFiles);
  const [persistence, setPersistence] = useState<"ask" | "protected" | "backup">();
  const [busy, setBusy] = useState(false);
  async function backup(useShare: boolean) {
    setError("");
    try {
      const data = bundle(game);
      if (useShare) await saveToFiles(data, game.name);
      else download(data, game.name + ".gamestudio");
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") return;
      setError(
        e instanceof RangeError
          ? "This backup exceeds 32 MiB. Keep the original and split a copy into smaller projects."
          : useShare
            ? "Save to Files is unavailable. Choose Export project to download a backup."
            : "Unable to export this project. Keep it open and save a copy.",
      );
    }
  }
  useEffect(() => {
    if (
      typeof navigator.storage?.persist === "function" &&
      typeof navigator.storage.persisted === "function"
    )
      navigator.storage
        .persisted()
        .then((ok) => setPersistence(ok ? "protected" : "ask"))
        .catch(() => {});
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
  function load(game: Game, stamp = 0, preserve = false) {
    if (
      unsaved &&
      !preserve &&
      !confirm(
        "Your latest edits are unsaved. Leave this project anyway? Cancel to export a backup first.",
      )
    )
      return;
    try {
      open({ game: parseProject(game), stamp });
      close();
    } catch {
      setError("Unable to read this project. Your current game is safe.");
    }
  }
  return (
    <Modal title="My projects" close={close}>
      <div className="options starterGrid">
        <button type="button" onClick={() => load(fresh(false))}>
          <FilePlus2 />
          Blank game
        </button>
        {Object.values(starters).map((starter) => (
          <button
            type="button"
            className="soft startCard"
            key={starter.title}
            aria-label={starter.title}
            onClick={() => load(starter.make())}
          >
            <LibraryBig size={19} />
            <span>
              {starter.title}
              <small>{starter.type}</small>
            </span>
          </button>
        ))}
        <button type="button" className="soft" onClick={() => load(copy(game), 0, true)}>
          <Copy />
          Save a copy
        </button>
        <button type="button" className="soft" onClick={() => backup(false)}>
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
        {sharing && (
          <button type="button" className="soft" onClick={() => backup(true)}>
            <Share /> Save to Files
          </button>
        )}
        <label className="file">
          <Upload />
          Import project
          <input
            type="file"
            aria-label="Import project"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              e.currentTarget.value = "";
              try {
                load(copy(await readBundle(file)));
              } catch {
                setError("Use a Game Studio project bundle. Your current game is safe.");
              }
            }}
          />
        </label>
      </div>
      <div className="backupHelp">
        <strong>Keep a backup</strong>
        <p>
          {sharing
            ? "Tap Save to Files. In the share sheet choose Save to Files, then iCloud Drive or another folder. Import the ZIP here to edit a copy."
            : "Export project downloads an editable copy. On iPad, move it from Downloads to iCloud Drive in Files. Use Import project to open it again."}
        </p>
      </div>
      {unsaved && <p role="alert">Local edits are unsaved. Export a backup before leaving.</p>}
      {error && <p role="alert">{error}</p>}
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
      <h3>On this device</h3>
      <p>Projects live in this browser. Clearing browser data deletes local projects.</p>
      {persistence === "ask" && (
        <button
          type="button"
          className="soft wide"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              setPersistence((await navigator.storage.persist()) ? "protected" : "backup");
            } catch {
              setPersistence("backup");
            } finally {
              setBusy(false);
            }
          }}
        >
          Ask browser to keep saves
        </button>
      )}
      {persistence === "protected" && <p>Persistent storage is on. Keep a separate backup too.</p>}
      {persistence === "backup" && (
        <p>This browser may remove data to free up space. Export backups often.</p>
      )}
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
