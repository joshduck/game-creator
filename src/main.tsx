import "@fontsource-variable/dm-sans";
import "@fontsource-variable/nunito";
import "./studio.css";
import { CheckCircle2, CircleAlert, Gamepad2, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { checks } from "./device";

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
  return (
    <main className="welcome">
      <div className="brand">
        <Gamepad2 size={32} />
        Game Studio
      </div>
      <DeviceCheck />
    </main>
  );
}

const root = document.getElementById("root");
if (root) createRoot(root).render(<Studio />);
