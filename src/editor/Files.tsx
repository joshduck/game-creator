import {
  Copy,
  Download,
  FilePlus2,
  Globe,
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
import "./files.css";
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
  const [preparing, prepare] = useState(false);
  const [notice, notify] = useState("");
  async function playable(format: "html" | "website") {
    setError("");
    prepare(true);
    notify(format === "website" ? "Packing the website…" : "Preparing the game…");
    try {
      const filename = await standalone(game, format);
      notify(
        format === "website"
          ? "Upload “" +
              filename +
              "” to your website host. If it asks for a folder, unzip the file and choose the folder with index.html."
          : "Open “" +
              filename +
              "” in a browser to play. If you only see a preview, try Export website.",
      );
    } catch {
      notify("");
      setError(
        "Couldn’t prepare the game. Reconnect to the internet and try again. You can still use Export project for a backup.",
      );
    } finally {
      prepare(false);
    }
  }
  async function backup(useShare: boolean) {
    notify("");
    setError("");
    try {
      const data = bundle(game);
      if (useShare) await saveToFiles(data, game.name);
      else {
        download(data, game.name + ".gamestudio");
        notify("Keep the .gamestudio file somewhere safe. Use Import project to edit a copy.");
      }
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") return;
      setError(
        e instanceof RangeError
          ? "This backup is over 32 MB. Keep the original and split a copy into smaller games."
          : useShare
            ? "Save to Files is unavailable. Choose Export project to download a backup."
            : "Couldn’t export this project. Keep it open and choose Save a copy.",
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
      .catch(() =>
        setError("Couldn’t open your saved games. Export project to keep a copy of this game."),
      );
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
    <Modal title="Files" close={close}>
      <div className="files">
        <h3 className="activeFile">{game.name}</h3>
        {unsaved && (
          <p role="alert">Your latest edits are unsaved. Export a project backup before leaving.</p>
        )}
        <div className="downloads">
          <button
            type="button"
            aria-label="Export project"
            aria-describedby="projectPurpose"
            onClick={() => backup(false)}
          >
            <Download size={20} />
            <span>
              Export project<small id="projectPurpose">Edit later · .gamestudio</small>
            </span>
          </button>
          <button
            type="button"
            aria-label="Export game"
            aria-describedby="gamePurpose"
            disabled={preparing}
            onClick={() => playable("html")}
          >
            <Play size={20} />
            <span>
              Export game<small id="gamePurpose">Play offline · HTML</small>
            </span>
          </button>
          <button
            type="button"
            aria-label="Export website"
            aria-describedby="websitePurpose"
            disabled={preparing}
            onClick={() => playable("website")}
          >
            <Globe size={20} />
            <span>
              Export website<small id="websitePurpose">Upload to a site · ZIP</small>
            </span>
          </button>
        </div>
        <div role="status">{notice && <p className="fileNotice">{notice}</p>}</div>
        {error && <p role="alert">{error}</p>}
        <p className="sharingNote">
          Downloads include your artwork and code. Check for private details before sharing.
        </p>
        <div className="projectTools">
          <button type="button" className="soft" onClick={() => load(copy(game), 0, true)}>
            <Copy size={18} /> Save a copy
          </button>
          {sharing && (
            <button type="button" className="soft" onClick={() => backup(true)}>
              <Share size={18} /> Save to Files
            </button>
          )}
          <label className="file">
            <Upload size={18} />
            Import project
            <input
              type="file"
              aria-label="Import project"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                e.currentTarget.value = "";
                notify("");
                try {
                  load(copy(await readBundle(file)));
                } catch {
                  setError(
                    /-website\.zip$|\.html?$/i.test(file.name)
                      ? "That file is for playing. To edit your game, choose the backup from Export project (.gamestudio) or Save to Files (.gamestudio.zip)."
                      : "Choose a .gamestudio or .gamestudio.zip backup. Your open game is safe.",
                  );
                }
              }}
            />
          </label>
        </div>
        <div className="newGameRow">
          <h3>Start a new game</h3>
          <button type="button" onClick={() => load(fresh(false))}>
            <FilePlus2 size={18} /> Blank game
          </button>
        </div>
        <div className="options starterGrid">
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
        </div>
        <h3>Saved in this browser</h3>
        <p>Clearing browser data deletes these saves. Keep a separate backup.</p>
        {saved.length === 0 && <p>Your games will appear here after your first edit.</p>}
        <div className="savedList">
          {saved.map((r) => (
            <button
              type="button"
              className="fileRow"
              aria-current={r.game.id === game.id ? "true" : undefined}
              key={r.game.id}
              onClick={() => load(r.game, r.stamp)}
            >
              {r.game.name}
              <small>
                {r.game.id === game.id ? "Open now" : new Date(r.stamp).toLocaleString()}
              </small>
            </button>
          ))}
        </div>
        <div className="backupHelp">
          <strong>Back up to a folder</strong>
          <p>
            {sharing
              ? "Tap Save to Files, then choose iCloud Drive or another folder. Use Import project to open a copy from the .gamestudio.zip file."
              : "Choose Export project. On iPad, move the download to iCloud Drive in Files. Use Import project to open a copy."}
          </p>
        </div>
        {canLink && (
          <>
            <h3>Sync to a file</h3>
            <p>
              {handle
                ? "Linked to " + handle + ". Edits also save here until you unlink."
                : "Link a new file to save edits there automatically. Open & sync also saves changes back to the file you open."}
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
        <h3>Storage</h3>
        <p>
          {offline
            ? "You can use Game Studio offline on this device."
            : "Stay online to finish setting up offline use."}
        </p>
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
        {persistence === "protected" && (
          <p>This browser will keep your saves when it needs more space.</p>
        )}
        {persistence === "backup" && (
          <p>This browser may remove data to free up space. Export backups often.</p>
        )}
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
        {location.pathname === "/" &&
          !unsaved &&
          (new URLSearchParams(location.search).get("classic") === "1" ? (
            <a href="/">Open the new editor</a>
          ) : (
            <a href="/?classic=1">Open the classic editor</a>
          ))}
        <a href="?lab">Performance lab and device check</a>
      </div>
    </Modal>
  );
}
