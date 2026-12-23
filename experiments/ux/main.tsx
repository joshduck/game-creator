import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  ClipboardCheck,
  CodeXml,
  Grid2X2,
  Heart,
  Image,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  Star,
  Undo2,
  X,
} from "lucide-react";
import {
  type CSSProperties,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createRoot } from "react-dom/client";
import { type Data, type Demo, demos, first, island, pairs, progress } from "./design";
import { Dialogs, HeartButton, Task } from "./dialogs";
import { Context, useEditor, useLab } from "./editor";
import { Layout } from "./layouts";
import { Sprite } from "./scene";
import "./lab.css";

const initial: Data = { game: island(), selected: "Slime1", feedback: {} };
const prefix = "studio-lab-v1-";
const theme = (demo: Demo) =>
  ({ "--accent": demo.family.color, "--tint": demo.family.background }) as CSSProperties;
const familyLink = (i: number) => `#pair-${i + 1}`;
function Nav() {
  const { demo, data, update, open } = useLab();
  const { feedback } = data;
  const idx = demos.indexOf(demo);
  return (
    <header className="editorNav">
      <a href={familyLink(demo.group)} aria-label="All demos">
        <ArrowLeft />
        <span>All demos</span>
      </a>
      <nav>
        {demos.slice(idx - (idx % 2), idx - (idx % 2) + 2).map((d) => (
          <a key={d.id} href={`#${d.id}`} aria-current={d === demo ? "page" : undefined}>
            <b>{d.id}</b>
            {d.name}
          </a>
        ))}
      </nav>
      <div className="cluster">
        <button type="button" aria-label="Test task" onClick={() => open("goal")}>
          <ClipboardCheck />
          <span>Task</span>
          {progress(data).every(Boolean) && <Check />}
        </button>
        <button type="button" aria-label="Rate" onClick={() => open("rating")}>
          <Star fill={feedback.score ? "#ffce56" : "none"} />
          <span>{feedback.score || "Rate"}</span>
        </button>
        <HeartButton
          name={demo.name}
          liked={feedback.liked}
          click={() => update({ feedback: { ...feedback, liked: !feedback.liked } })}
        />
      </div>
    </header>
  );
}
function Toolbar() {
  const { open, play, def, canUndo, canRedo, restore } = useLab();
  return (
    <div className="toolbar">
      <button
        type="button"
        title="Change backdrop"
        aria-label="Change backdrop"
        onClick={() => open("look")}
      >
        <Image />
        <span>Island Run</span>
      </button>
      <button type="button" className="add" aria-label="Add object" onClick={() => open("add")}>
        <Plus />
        Object
      </button>
      <button
        type="button"
        title="Undo"
        aria-label="Undo"
        disabled={!canUndo}
        onClick={() => restore(true)}
      >
        <Undo2 />
      </button>
      <button
        type="button"
        title="Redo"
        aria-label="Redo"
        disabled={!canRedo}
        onClick={() => restore(false)}
      >
        <Redo2 />
      </button>
      <button type="button" title="Reset demo" aria-label="Reset" onClick={() => open("reset")}>
        <RotateCcw />
      </button>
      <div className="grow" />
      <button
        type="button"
        onClick={() => open("object")}
        className="selected"
        aria-label={`Object tools for ${def.name}`}
      >
        <Sprite def={def} />
        <span>{def.name}</span>
      </button>
      <button type="button" aria-label="Edit Python" onClick={() => open("python")}>
        <CodeXml />
        <span>Python</span>
      </button>
      <button type="button" className="play" onClick={play}>
        <Play fill="currentColor" />
        Play
      </button>
    </div>
  );
}
type Props = { demo: Demo; data: Data; save: (d: Data) => void; mini?: boolean };
function Workshop({ demo, data, save, mini = false }: Props) {
  const ctx = useEditor(demo, data, save, mini);
  return (
    <Context.Provider value={ctx}>
      <div className="workshop" style={theme(demo)}>
        <Nav />
        <Toolbar />
        <Layout />
        {!mini && <Dialogs />}
      </div>
    </Context.Provider>
  );
}
function Mini({ demo }: { demo: Demo }) {
  const el = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const size = new ResizeObserver((entries) => {
      el.current?.style.setProperty("--scale", String(entries[0]!.contentRect.width / 1024));
    });
    size.observe(el.current!);
    return () => size.disconnect();
  }, []);
  return (
    <div className="mini" ref={el} inert>
      <div>
        <Workshop data={initial} demo={demo} mini save={() => {}} />
      </div>
    </div>
  );
}
function Card({ demo, data, save }: Props) {
  const feedback = data.feedback;
  return (
    <article className="card" style={theme(demo)}>
      <div className="preview">
        <Mini demo={demo} />
        <a href={`#${demo.id}`}>
          <span className="srOnly">Preview {demo.name}</span>
        </a>
      </div>
      <div className="cardBody">
        <div className="row">
          <h2>
            <b>{demo.id}</b>
            {demo.name}
          </h2>
          <HeartButton
            name={demo.name}
            liked={feedback.liked}
            click={() => save({ ...data, feedback: { ...feedback, liked: !feedback.liked } })}
          />
        </div>
        <p>{demo.blurb}</p>
        <div className="row">
          <a className="primary" href={`#${demo.id}`} aria-label={`Open ${demo.name}`}>
            {feedback.tried ? "Return to demo" : "Open demo"}
            <ArrowRight />
          </a>
          {!!feedback.score && <strong>★ {feedback.score} / 5</strong>}
        </div>
      </div>
    </article>
  );
}
function Brand() {
  return (
    <a className="brand" href="#pair-1">
      <svg viewBox="0 0 36 36" aria-hidden="true">
        <rect width="36" height="36" rx="10" fill="#603edf" />
        <path
          fill="#efff86"
          d="M9 8h3v3H9zm15 0h3v3h-3zm-12 3h12v3h4v3h3v9h-3v-5h-3v4H11v-4H8v5H5v-9h3v-3h4zM8 26h6v3H8zm14 0h6v3h-6z"
        />
        <path fill="#4520aa" d="M12 16h4v4h-4zm8 0h4v4h-4z" />
      </svg>
      Studio Lab
    </a>
  );
}
function load(id: string) {
  try {
    const raw = localStorage.getItem(prefix + id);
    if (raw) return JSON.parse(raw) as Data;
  } catch {}
  return initial;
}
function App() {
  const [hash, navigate] = useState(location.hash);
  const [copies, store] = useState<Record<string, Data>>(() =>
    Object.fromEntries(demos.map((d) => [d.id, load(d.id)])),
  );
  const [warning, warn] = useState(false);
  const demo = demos.find((d) => d.id === hash.slice(1));
  const idx = pairs.findIndex((_, i) => hash === familyLink(i));
  const group = idx === -1 ? 0 : idx;
  const pair = pairs[group]!;
  const compare = hash === "#compare";
  const favourite = demos.filter((d) => copies[d.id]!.feedback.liked);
  const tried = demos.filter((d) => copies[d.id]!.feedback.tried);
  const cardProps = useCallback(
    (d: Demo) => ({
      demo: d,
      data: copies[d.id]!,
      save: (next: Data) => {
        store((prev) => ({ ...prev, [d.id]: next }));
        try {
          localStorage.setItem(prefix + d.id, JSON.stringify(next));
        } catch {
          warn(true);
        }
      },
    }),
    [copies],
  );
  useEffect(() => {
    const handle = () => {
      navigate(location.hash);
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", handle);
    return () => window.removeEventListener("hashchange", handle);
  }, []);
  useEffect(() => {
    document.title = `${demo?.name ?? (compare ? "Compare" : "Editor playground")} · Studio Lab`;
    if (demo && !copies[demo.id]!.feedback.tried) {
      const { data, save } = cardProps(demo);
      save({ ...data, feedback: { ...data.feedback, tried: true } });
    }
  }, [demo, compare, copies, cardProps]);
  return (
    <>
      {warning && (
        <button type="button" className="warning" onClick={() => warn(false)}>
          Storage unavailable. Keep this tab open to keep your work.
          <X />
        </button>
      )}
      {demo ? (
        <Workshop key={demo.id} {...cardProps(demo)} />
      ) : (
        <>
          <header className="site">
            <div className="wrap row">
              <Brand />
              <nav>
                <a href={familyLink(group)} aria-current={compare ? undefined : "page"}>
                  <Grid2X2 />
                  Demos
                </a>
                <a href="#compare" aria-current={compare ? "page" : undefined}>
                  <Heart />
                  Compare <b>{favourite.length}</b>
                </a>
              </nav>
            </div>
          </header>
          <main className="wrap">
            {compare ? (
              <section className="compare">
                <h1>Compare editors</h1>
                <p>Tap a heart to shortlist a demo. Your ratings and notes stay in this browser.</p>
                {[...demos]
                  .sort((a, b) => {
                    const rank = (d: Demo) =>
                      Number(!!copies[d.id]!.feedback.liked) * 10 +
                      (copies[d.id]!.feedback.score || 0);
                    return rank(b) - rank(a);
                  })
                  .map((d) => {
                    const { data, save } = cardProps(d);
                    const f = data.feedback;
                    return (
                      <div className="compareRow" key={d.id} style={theme(d)}>
                        <HeartButton
                          name={d.name}
                          liked={f.liked}
                          click={() => save({ ...data, feedback: { ...f, liked: !f.liked } })}
                        />
                        <a href={`#${d.id}`}>
                          <b>{d.id}</b>
                          {d.name}
                        </a>
                        <strong>{f.score ? `★ ${f.score} / 5` : f.tried ? "Tried" : "New"}</strong>
                        <span>{f.note}</span>
                        <a href={`#${d.id}`} aria-label={`Open ${d.name}`}>
                          <ArrowRight />
                        </a>
                      </div>
                    );
                  })}
              </section>
            ) : (
              <>
                <div className="headline">
                  <div>
                    <h1>Editor playground</h1>
                    <p>One tiny platformer. Five design ideas. Ten ways to build.</p>
                  </div>
                  <div className="meter">
                    <small>{tried.length} of 10 tried</small>
                    <div>
                      {demos.map((d) => (
                        <i key={d.id} className={copies[d.id]!.feedback.tried ? "done" : ""} />
                      ))}
                    </div>
                  </div>
                </div>
                <div className="gallery" style={theme(demos[group * 2] ?? first)}>
                  <aside>
                    <h3>Designs</h3>
                    <nav>
                      {pairs.map((p, i) => (
                        <a
                          key={p.name}
                          href={familyLink(i)}
                          aria-current={i === group ? "page" : undefined}
                        >
                          <p.icon />
                          <span>{p.name}</span>
                          <ChevronRight />
                        </a>
                      ))}
                    </nav>
                  </aside>
                  <div className="set">
                    <div className="row">
                      <h2>{pair.question}</h2>
                      <a className="next" href={group === 4 ? "#compare" : familyLink(group + 1)}>
                        {group === 4 ? "Compare" : "Next pair"}
                        <ArrowRight />
                      </a>
                    </div>
                    <div className="duo">
                      {demos
                        .filter((d) => d.group === group)
                        .map((d) => (
                          <Card key={d.id} {...cardProps(d)} />
                        ))}
                    </div>
                    <Task />
                  </div>
                </div>
              </>
            )}
          </main>
        </>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
