import "@fontsource-variable/dm-sans";
import "@fontsource-variable/nunito";
import "./studio.css";
import { CheckCircle2, CircleAlert, Gamepad2, MonitorCheck, RefreshCw, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { checks } from "./device";
import { Playtest } from "./Playtest";

export function DeviceCheck() {
  const [results, setResults] = useState<boolean[]>([]);
  function probe() {
    setResults([]);
    Promise.all(
      checks.map(async ({ test }) => {
        try {
          return await test();
        } catch {
          return false;
        }
      }),
    ).then((values) => {
      setResults(values);
    });
  }
  useEffect(probe, []);
  return (
    <section className="device">
      <h1>Device check</h1>
      <p>See which tools this browser supports.</p>
      <ul aria-live="polite">
        {checks.map(({ name }, i) => (
          <li key={name}>
            {name}
            {results.length === 0 ? (
              "Checking…"
            ) : results[i] ? (
              <span>
                <CheckCircle2 size={18} />
                Ready
              </span>
            ) : (
              <span className="warn">
                <CircleAlert size={18} />
                Unavailable
              </span>
            )}
          </li>
        ))}
      </ul>
      <button type="button" disabled={!results.length} onClick={probe}>
        <RefreshCw size={18} />
        Check again
      </button>
    </section>
  );
}

function Studio() {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <header>
        <div className="brand">
          <span>
            <Gamepad2 size={28} strokeWidth={2.5} />
          </span>
          Game Studio
        </div>
        <button type="button" className="diagnostics" onClick={() => dialog.current?.showModal()}>
          <MonitorCheck size={20} />
          Device check
        </button>
      </header>
      <Playtest />
      <dialog ref={dialog} aria-label="Device check">
        <button
          type="button"
          className="close icon"
          onClick={() => dialog.current?.close()}
          aria-label="Close"
        >
          <X />
        </button>
        <DeviceCheck />
      </dialog>
    </>
  );
}

const root = document.getElementById("root");
const query = new URLSearchParams(location.search);
// Keep the HTML retry control until both the entry script and editor have loaded.
// Never refresh automatically. An open editor may have unsaved work.
async function start(container: HTMLElement) {
  if (query.has("lab")) {
    createRoot(container).render(<Studio />);
    return;
  }
  const Editor =
    query.get("classic") === "1"
      ? (await import("./editor/Editor")).Editor
      : (await import("./workspace/Workspace")).default;
  createRoot(container).render(<Editor />);
}
if (root) start(root).catch((error) => console.error("Could not load Game Studio", error));

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(() => console.warn("Offline mode unavailable"));
}
