import { ArrowLeft, ArrowRight, ChevronRight, Grid2X2, Heart } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "../../src/studio.css";
import "../../src/playtest.css";
import "../../src/editor/editor.css";
import "../../src/editor/views.css";
import "../../src/editor/inspector.css";
import { listProjects, save } from "../../src/editor/storage";
import { useProject } from "../../src/editor/useProject";
import { active, type Demo, demos, groups, home, island, query, read, url, write } from "./design";
import { HeartButton, theme, Workshop } from "./workshop";
import "../../src/workspace/panels.css";
import "../../src/workspace/stack.css";

const seed = island();
const noop = () => {};
function Preview({ d }: { d: Demo }) {
  const shell = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const observer = new ResizeObserver((entries) =>
      shell.current?.style.setProperty("--size", String(entries[0]!.contentRect.width / 1024)),
    );
    observer.observe(shell.current!);
    return () => observer.disconnect();
  }, []);
  return (
    <div className="cardShot">
      <div ref={shell} className="miniFrame" inert>
        <div>
          <Workshop
            demo={d}
            mini
            project={{
              history: { game: seed, past: [], future: [] },
              status: "Saved",
              failure: "",
              clearSyncWarning: noop,
              undo: noop,
              redo: noop,
              edit: noop,
              open: noop,
            }}
          />
        </div>
      </div>
      <a href={url(d.id)}>
        <span>Open preview of {d.name}</span>
      </a>
    </div>
  );
}
function Gallery() {
  const [tick, set] = useState(0);
  const compare = query.has("compare");
  const n = demos.find((d) => d.pair === Number(query.get("pair")))?.pair ?? 1;
  const pair = demos.filter((d) => d.pair === n);
  const group = pair[0]!.group;
  const tried = demos.filter((d) => read(d.id).visited).length;
  const refresh = () => set(tick + 1);
  useEffect(() => {
    window.addEventListener("pageshow", refresh);
    return () => window.removeEventListener("pageshow", refresh);
  });
  function rank(d: Demo) {
    const v = read(d.id);
    return (v.liked ? 10 : 0) + (v.rating || 0);
  }
  return (
    <div className="labGallery" style={theme(pair[0]!)}>
      <div className="siteHeader">
        <div className="center lineRow">
          <a href={home(1)} className="labBrand">
            <svg viewBox="0 0 36 36" aria-hidden="true">
              <rect width="36" height="36" rx="10" fill="#603edf" />
              <path
                fill="#efff86"
                d="M9 8h3v3H9zm15 0h3v3h-3zm-12 3h12v3h4v3h3v9h-3v-5h-3v4H11v-4H8v5H5v-9h3v-3h4zM8 26h6v3H8zm14 0h6v3h-6z"
              />
              <path fill="#4520aa" d="M12 16h4v4h-4zm8 0h4v4h-4z" />
            </svg>
            Studio Lab <small>Round 2</small>
          </a>
          <div className="duet">
            <a href={home(n)} aria-current={compare ? undefined : "page"}>
              <Grid2X2 />
              Demos
            </a>
            <a href={`${home(n)}&compare`} aria-current={compare ? "page" : undefined}>
              <Heart />
              Compare
            </a>
          </div>
        </div>
      </div>
      {compare ? (
        <div className="center ratings">
          <h1>Compare the editors</h1>
          <p>Favourites come first. Your ratings and notes stay in this browser.</p>
          {[...demos]
            .sort((a, b) => rank(b) - rank(a))
            .map((d) => {
              const v = read(d.id);
              return (
                <div className="comparison" key={d.id} style={theme(d)}>
                  <HeartButton id={d.id} changed={refresh} />
                  <a href={url(d.id)}>
                    <b>{d.id}</b>
                    {d.name}
                  </a>
                  <strong>{v.rating ? `★ ${v.rating} / 5` : v.visited ? "Tried" : "New"}</strong>
                  <span>{v.note}</span>
                  <a href={url(d.id)} aria-label={`Open ${d.name}`}>
                    <ArrowRight />
                  </a>
                </div>
              );
            })}
        </div>
      ) : (
        <div className="center">
          <div className="galleryHeading lineRow">
            <div>
              <h1>Object tree & properties</h1>
              <p>
                Try ten full editors with the same three-level game. Each demo saves separately.
              </p>
            </div>
            <div className="tried">
              <b>{tried} of 10 tried</b>
              <div>
                {demos.map((d) => (
                  <i key={d.id} data-done={!!read(d.id).visited} />
                ))}
              </div>
            </div>
          </div>
          <div className="boardIndex">
            <div className="patternList">
              {groups.map((g, i) => (
                <a key={g.title} href={home(i + 1)} aria-current={i === n - 1 ? "page" : undefined}>
                  <g.icon />
                  {g.title}
                  <ChevronRight />
                </a>
              ))}
              <a href="/ux/" className="oldLab">
                <ArrowLeft />
                Round 1
              </a>
            </div>
            <div className="pickPair">
              <div className="lineRow">
                <h2>{group.question}</h2>
                <a href={n === 5 ? "?compare" : home(n + 1)}>
                  {n === 5 ? "Compare" : "Next pair"}
                  <ArrowRight />
                </a>
              </div>
              <div className="demoPair">
                {pair.map((d) => (
                  <article key={d.id}>
                    <Preview d={d} />
                    <div className="cardCopy">
                      <div className="lineRow">
                        <h2>
                          <b>{d.id}</b>
                          {d.name}
                        </h2>
                        <HeartButton id={d.id} changed={refresh} />
                      </div>
                      <p>{d.detail}</p>
                      <div className="lineRow">
                        <a className="launch" aria-label={`Open ${d.name}`} href={url(d.id)}>
                          {read(d.id).visited ? "Return to demo" : "Open demo"}
                          <ArrowRight />
                        </a>
                        {!!read(d.id).rating && <b>★ {read(d.id).rating} / 5</b>}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
              <div className="challenge">
                <group.icon />
                <div>
                  <b>Try this in both editors</b>
                  <p>{group.goal}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
function App({ demo }: { demo: Demo }) {
  const project = useProject();
  return project.history ? (
    <Workshop demo={demo} project={project} />
  ) : (
    <div className="loading">Opening your project…</div>
  );
}
async function start() {
  if (!import.meta.env.PANEL_LAB) throw Error("Run npm run panels to open this lab.");
  const root = createRoot(document.getElementById("root")!);
  if (!active) {
    root.render(<Gallery />);
    return;
  }
  document.title = `${active.id} · ${active.name} · Studio Lab`;
  write(active.id, { ...read(active.id), visited: true });
  try {
    if (!(await listProjects()).length) await save(seed, 0);
  } catch {
    root.render(
      <div className="loading">
        This demo needs browser storage. Enable it and reload to continue.
      </div>,
    );
    return;
  }
  root.render(<App demo={active} />);
}
void start();
