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
import { useEffect, useRef, useState } from "react";
import { fresh, type Game, NewerProject, parseProject } from "./model";
import {
  findCopies,
  type Recovery,
  recover,
  usePrivateFiles,
  useRecoveryFailure,
} from "./recovery";
import { starters } from "./starters";
import {
  bundle,
  canLink,
  canSaveToFiles,
  collection,
  copy,
  disconnect,
  download,
  importBackup,
  linkExisting,
  linked,
  linkNew,
  listProjects,
  type Revision,
  restoreCollection,
  resumeSync,
  saveToFiles,
  standalone,
  versions,
} from "./storage";
import { Field, Modal } from "./ui";
import "./files.css";
export function Files({
  game,
  unsaved,
  clearSyncWarning,
  rename,
  open,
  close,
}: {
  game: Game;
  rename?: (name: string) => void;
  unsaved: boolean;
  clearSyncWarning: () => void;
  open: (r: Revision) => void;
  close: () => void;
}) {
  const edition = /^\/(v[1-9]\d*)\/$/.exec(location.pathname)?.[1];
  const privateFiles = usePrivateFiles();
  const recoveryFailed = useRecoveryFailure(game.id);
  const [saved, setSaved] = useState<Revision[]>([]);
  const [past, setPast] = useState<Revision[]>([]);
  const [link, setLink] = useState<Awaited<ReturnType<typeof linked>>>();
  const handle = link?.handle.name;
  const [loaded, loadedList] = useState(false);
  const [recovery, setRecovery] = useState<Recovery[]>();
  const [downloadAll, setDownloadAll] = useState(false);
  const [offline, ready] = useState(false);
  const [error, setError] = useState("");
  const [sharing] = useState(canSaveToFiles);
  const [persistence, setPersistence] = useState<"ask" | "protected" | "backup">();
  const [busy, setBusy] = useState(false);
  const [preparing, prepare] = useState(false);
  const [notice, notify] = useState("");
  const feedback = useRef<HTMLDivElement>(null);
  const backupKey = "studio.last-backup." + game.id;
  const [lastBackup, setLastBackup] = useState(() => {
    try {
      return localStorage.getItem(backupKey);
    } catch {
      return null;
    }
  });
  function noteBackup() {
    const stamp = new Date().toISOString();
    setLastBackup(stamp);
    try {
      localStorage.setItem(backupKey, stamp);
    } catch {
      /* Storage may be unavailable. */
    }
  }
  const shareSection = useRef<HTMLHeadingElement>(null);
  const backupSection = useRef<HTMLHeadingElement>(null);
  const storageSection = useRef<HTMLHeadingElement>(null);
  const newSection = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (notice || error) feedback.current?.scrollIntoView({ block: "nearest" });
  }, [notice, error]);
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
        "Couldn’t prepare the game. Reconnect to the internet and try again. You can still use Back up project for a backup.",
      );
    } finally {
      prepare(false);
    }
  }
  async function backupAll() {
    notify("");
    setError("");
    const name = "Game Studio games " + new Date().toISOString().slice(0, 10);
    try {
      const data = collection(game, saved, unsaved);
      if (sharing && !downloadAll) await saveToFiles(data, name);
      else download(data, name + ".gamestudio.zip");
      noteBackup();
      notify(
        "Check that the ZIP is in Files. To move your games, choose Open project file on the new site.",
      );
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") return;
      if (e instanceof RangeError)
        setError("These games are too large for one ZIP. Export each game separately.");
      else {
        setDownloadAll(true);
        setError("Couldn’t share your games. Try Download all games instead.");
      }
    }
  }
  async function backup(useShare: boolean) {
    notify("");
    setError("");
    try {
      const data = bundle(game);
      if (useShare) {
        await saveToFiles(data, game.name);
        notify("Check for your copy in Files. Save again after making changes.");
      } else {
        download(data, game.name + ".gamestudio");
        notify("Keep the .gamestudio file somewhere safe. Use Open project file to edit a copy.");
      }
      noteBackup();
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") return;
      setError(
        e instanceof RangeError
          ? "This backup is over 32 MB. Keep the original and split a copy into smaller games."
          : useShare
            ? "Save to Files is unavailable. Choose Back up project to download a backup."
            : "Couldn’t export this project. Keep it open and choose Duplicate game.",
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
      .then(setLink)
      .catch(() => {});
    Promise.all([listProjects(), versions(game.id)])
      .then(([list, versions]) => {
        setSaved(list);
        loadedList(true);
        setPast(versions);
      })
      .catch(() =>
        setError("Couldn’t open your saved games. Back up project to keep a copy of this game."),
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
        {rename ? (
          <Field
            label="Game name"
            value={game.name}
            validate={(v) => (!v ? "Enter a game name." : undefined)}
            change={(name) => rename(String(name).trim())}
          />
        ) : (
          <h3 className="activeFile">{game.name}</h3>
        )}
        {unsaved && (
          <p role="alert">Your latest edits are unsaved. Export a project backup before leaving.</p>
        )}
        {recoveryFailed && (
          <p role="alert">
            Couldn’t make an extra recovery copy on this device. Keep a backup in Files.
          </p>
        )}
        <div ref={feedback} className="fileFeedback">
          <div role="status">{notice && <p className="fileNotice">{notice}</p>}</div>
          {error && <p role="alert">{error}</p>}
        </div>
        <nav className="fileJump" aria-label="Files sections">
          {(
            [
              ["New game", newSection],
              ["Keep a copy", backupSection],
              ["Share", shareSection],
              ["Storage", storageSection],
            ] as const
          ).map(([label, section]) => (
            <button
              key={label}
              type="button"
              className="soft"
              onClick={() => {
                section.current?.focus({ preventScroll: true });
                section.current?.scrollIntoView({ block: "start" });
              }}
            >
              {label}
            </button>
          ))}
        </nav>
        <div className="projectTools">
          <button type="button" className="soft" onClick={() => load(copy(game), 0, true)}>
            <Copy size={18} /> Duplicate game
          </button>
          <label className="file">
            <Upload size={18} />
            Open project file
            <input
              type="file"
              aria-label="Open project file"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                e.currentTarget.value = "";
                notify("");
                setError("");
                try {
                  const value = await importBackup(file);
                  if (!Array.isArray(value)) load(copy(value));
                  else {
                    if (
                      !confirm(
                        "Open " +
                          value.length +
                          " games as new copies? Your existing games will stay here.",
                      )
                    )
                      return;
                    if (
                      unsaved &&
                      !confirm("Your latest edits are unsaved. Leave this game anyway?")
                    )
                      return;
                    try {
                      const first = await restoreCollection(value);
                      open(first);
                      close();
                    } catch {
                      setError(
                        "Couldn’t store all the games. Check the space on this device and keep the original ZIP.",
                      );
                    }
                  }
                } catch (error) {
                  if (error instanceof NewerProject) {
                    setError(error.message);
                    return;
                  }
                  setError(
                    /-website\.zip$|\.html?$/i.test(file.name)
                      ? "That file is for playing. To edit your game, choose the backup from Back up project (.gamestudio) or Save to Files (.gamestudio.zip)."
                      : "Choose a .gamestudio or .gamestudio.zip backup. Your open game is safe.",
                  );
                }
              }}
            />
          </label>
        </div>
        <h3>My games</h3>
        <p>Saved in this browser. Back up your games before clearing data or switching devices.</p>
        {!loaded && !error && <p>Looking for your games…</p>}
        {loaded && saved.length === 0 && <p>Your games will appear here after your first edit.</p>}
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
        <div className="newGameRow">
          <h3 tabIndex={-1} ref={newSection}>
            Start a new game
          </h3>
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
        <h3 tabIndex={-1} ref={backupSection}>
          Keep a copy
        </h3>
        <p>
          {lastBackup
            ? "Last backup requested " +
              new Date(lastBackup).toLocaleString() +
              ". Check your copy in Files."
            : "No backup recorded for this game in this browser."}
        </p>
        {canLink && (
          <div className="linkBox">
            <h3>Sync to a file</h3>
            <p>
              {handle
                ? "Linked to " + handle + ". If file access stops, choose Resume sync."
                : "Link a new file to save edits there automatically. Open & sync also saves changes back to the file you open."}
            </p>
            <div className="options">
              {handle ? (
                <>
                  <button
                    type="button"
                    className="soft"
                    disabled={busy}
                    onClick={async () => {
                      if (!link) return;
                      setBusy(true);
                      setError("");
                      notify("");
                      try {
                        await resumeSync(game, link.handle);
                        setLink(await linked(game.id));
                        clearSyncWarning();
                        notify("File updated. New edits will save to " + handle + ".");
                      } catch (e) {
                        setError(
                          e instanceof Error ? e.message : "Couldn’t update the linked file.",
                        );
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    Resume sync
                  </button>
                  <button
                    type="button"
                    className="soft"
                    disabled={busy}
                    onClick={() =>
                      disconnect(game.id)
                        .then(() => {
                          setLink(undefined);
                          clearSyncWarning();
                          notify("");
                          setError("");
                        })
                        .catch(() => setError("Couldn’t unlink. Try again."))
                    }
                  >
                    <Unlink />
                    Unlink
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="soft"
                  onClick={() =>
                    linkNew(game)
                      .then(() => linked(game.id))
                      .then((v) => {
                        setLink(v);
                        setError("");
                        clearSyncWarning();
                      })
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
          </div>
        )}
        <div className="backupHelp">
          <strong>Keep an editable backup</strong>
          <p>
            {sharing
              ? "Choose Save to Files, then pick iCloud Drive or On My iPad. Save another copy after editing."
              : canLink
                ? "Link a file above for automatic saves. Back up project makes a separate backup."
                : "Choose Back up project, then move the download to a safe folder in Files."}
          </p>
          <p>
            To move your games, back up all games here. Choose Open project file on the new device.
          </p>
          <div className="backupChoices">
            {sharing && (
              <button type="button" onClick={() => backup(true)}>
                <Share size={18} />
                Save to Files
              </button>
            )}
            <button type="button" className="soft" disabled={!loaded} onClick={backupAll}>
              <Download size={18} />
              {downloadAll ? "Download all games" : "Back up all games"}
            </button>
          </div>
        </div>

        <div className="downloads">
          <button
            type="button"
            aria-label="Back up project"
            aria-describedby="projectPurpose"
            onClick={() => backup(false)}
          >
            <Download size={20} />
            <span>
              Back up project<small id="projectPurpose">Edit later · .gamestudio</small>
            </span>
          </button>
        </div>
        <h3 tabIndex={-1} ref={shareSection}>
          Share
        </h3>
        <p>These files play the game without the editor.</p>
        <div className="downloads">
          <button
            type="button"
            aria-label="Save playable game"
            aria-describedby="gamePurpose"
            disabled={preparing}
            onClick={() => playable("html")}
          >
            <Play size={20} />
            <span>
              Save playable game<small id="gamePurpose">Play offline · HTML</small>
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
        <p className="sharingNote">
          Downloads include your artwork and code. Check for private details before sharing.
        </p>
        <h3 tabIndex={-1} ref={storageSection}>
          Storage
        </h3>
        {edition && <p>Game Studio {edition} · This link keeps opening this version.</p>}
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
        {privateFiles === false && (
          <p>
            Extra recovery files are unavailable in this browser session. Choose Back up all games
            before leaving.
          </p>
        )}
        {privateFiles && (
          <>
            <h3>Device recovery</h3>
            <p>
              Look for recent copies in this site’s private storage. Clearing website data can
              remove these too. Keep a backup in Files.
            </p>
            <button
              type="button"
              className="soft wide"
              onClick={async () => {
                try {
                  setRecovery(await findCopies());
                } catch {
                  setError("This browser couldn’t check for recovery files.");
                }
              }}
            >
              Find recovery copies
            </button>
            {recovery?.length === 0 && <p>No readable recovery copies on this device yet.</p>}
            <div className="recoveryList">
              {recovery?.map((entry) => (
                <button
                  className="fileRow"
                  type="button"
                  key={entry.file.name}
                  onClick={async () => {
                    try {
                      load(copy(await recover(entry)));
                    } catch (error) {
                      setError(
                        error instanceof NewerProject
                          ? error.message
                          : "That copy could not be opened. Try another one.",
                      );
                    }
                  }}
                >
                  Recover {entry.name}
                  <small>{new Date(entry.stamp).toLocaleString()}</small>
                </button>
              ))}
            </div>
          </>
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
        {(location.pathname === "/" || edition) &&
          !unsaved &&
          (new URLSearchParams(location.search).get("classic") === "1" ? (
            <a href="./">Open the new editor</a>
          ) : (
            <a href="./?classic=1">Open the classic editor</a>
          ))}
        <a href="?lab">Performance lab and device check</a>
      </div>
    </Modal>
  );
}
