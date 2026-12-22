import {
  Activity,
  ArrowBigLeft,
  ArrowBigRight,
  ArrowBigUp,
  ChevronsDownUp,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Star,
  Trees,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { type Key, loadEngine, play, type Stats } from "./engine";
import "./playtest.css";

const sizes = [100, 1000, 10000, 100000];
const blank: Stats = { fps: 0, p95: 0, stars: 0, visible: 0, position: 0 };
export function Playtest() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const runtime = useRef<ReturnType<typeof play> | null>(null);
  const [error, setError] = useState(false);
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [size, setSize] = useState(10000);
  const [crowded, setCrowded] = useState(false);
  const [stats, setStats] = useState(blank);
  const [history, setHistory] = useState<number[]>([]);
  useEffect(() => {
    let active = true;
    loadEngine()
      .then((engine) => {
        if (!active || !canvas.current) return;
        runtime.current = play(engine, canvas.current, (next) => {
          setStats(next);
          if (next.fps) setHistory((prev) => [...prev.slice(-39), next.fps]);
        });
        setReady(true);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
      runtime.current?.dispose();
      runtime.current = null;
    };
  }, []);

  const reset = useCallback((count: number, dense: boolean) => {
    setHistory([]);
    runtime.current?.reset(count, dense);
    setPaused(false);
  }, []);
  useEffect(() => {
    if (ready) reset(size, crowded);
  }, [size, crowded, ready, reset]);

  function toggle() {
    runtime.current?.pause(!paused);
    setPaused(!paused);
  }
  function control(key: Key, label: string, Icon: typeof ArrowBigLeft) {
    return (
      <button
        type="button"
        className={`pad ${key}`}
        aria-label={label}
        disabled={!ready || paused}
        onPointerDown={(e) => {
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          runtime.current?.input(key, true);
        }}
        onPointerUp={() => runtime.current?.input(key, false)}
        onPointerCancel={() => runtime.current?.input(key, false)}
        onLostPointerCapture={() => runtime.current?.input(key, false)}
        onKeyDown={(e) => {
          if (e.key === " " || e.key === "Enter") runtime.current?.input(key, true);
        }}
        onKeyUp={() => runtime.current?.input(key, false)}
        onBlur={() => runtime.current?.input(key, false)}
        onContextMenu={(e) => e.preventDefault()}
      >
        <Icon size={28} fill="currentColor" />
        {key === "jump" && "Jump"}
      </button>
    );
  }
  const points = history
    .map((f, i) => `${(i + 40 - history.length) * 6},${Math.max(4, 60 - f * 0.8)}`)
    .join(" ");
  return (
    <main className={expanded ? "workbench expanded" : "workbench"}>
      <section className="stage card">
        <div className="bar">
          <div className="level">
            <span className="forest">
              <Trees size={22} />
            </span>
            <div>
              <h1>Sunny Meadow</h1>
              <small>Cozy Cats</small>
            </div>
          </div>
          <div className="actions">
            <button
              type="button"
              className="icon"
              disabled={!ready}
              onClick={() => reset(size, crowded)}
              aria-label="Restart level"
              title="Restart level"
            >
              <RotateCcw />
            </button>
            <button
              type="button"
              className="icon"
              onClick={toggle}
              disabled={!ready}
              aria-label={paused ? "Resume" : "Pause"}
              title={paused ? "Resume" : "Pause"}
            >
              {paused ? <Play fill="currentColor" /> : <Pause fill="currentColor" />}
            </button>
            <button
              type="button"
              className="icon"
              onClick={() => setExpanded(!expanded)}
              aria-label={expanded ? "Exit full view" : "Expand game"}
              title={expanded ? "Exit full view" : "Expand game"}
            >
              {expanded ? <ChevronsDownUp /> : <Maximize2 />}
            </button>
          </div>
        </div>
        <div className="screen">
          <canvas
            ref={canvas}
            width="384"
            height="216"
            aria-label="Cat platformer. Use the arrows to move and Space to jump."
          >
            Play Sunny Meadow
          </canvas>
          <span className="score">
            <Star size={21} fill="#ffdc39" color="#94551e" />
            {stats.stars}
          </span>
          {paused && (
            <div className="overlay">
              <button type="button" onClick={toggle}>
                <Play size={20} fill="currentColor" />
                Continue
              </button>
            </div>
          )}
          {!ready && (
            <div className="overlay" role="status">
              {error ? "Could not load the game. Check your device and reload." : "Loading meadow…"}
            </div>
          )}
        </div>
        <div className="controls">
          {control("left", "Move left", ArrowBigLeft)}
          {control("right", "Move right", ArrowBigRight)}
          <span>
            Use <kbd>←</kbd> <kbd>→</kbd> and <kbd>Space</kbd>
          </span>
          {control("jump", "Jump", ArrowBigUp)}
        </div>
      </section>
      <aside className="card settings">
        <h2>Playtest</h2>
        <fieldset disabled={!ready}>
          <legend>Objects in level</legend>
          <div className="sizes">
            {sizes.map((n) => (
              <button type="button" key={n} aria-pressed={n === size} onClick={() => setSize(n)}>
                {n < 1000 ? n : `${n / 1000}k`}
              </button>
            ))}
          </div>
          <label className="switch">
            400 butterflies
            <input
              type="checkbox"
              checked={crowded}
              onChange={(e) => setCrowded(e.target.checked)}
            />
          </label>
          <label className="position">
            Level position <span>{Math.round(stats.position * 100)}%</span>
            <input
              type="range"
              min={0}
              max={1000}
              value={Math.round(stats.position * 1000)}
              onChange={(e) => runtime.current?.seek(Number(e.target.value) / 1000)}
            />
          </label>
        </fieldset>
        <section className="metrics">
          <h3>
            <Activity size={19} />
            Performance
          </h3>
          <div className="reading">
            {paused ? "Paused" : stats.fps || "–"} {!paused && <span>FPS</span>}
          </div>
          <svg viewBox="0 0 234 62" aria-hidden="true">
            <defs>
              <linearGradient id="wash" x1="0" x2="0" y1="0" y2="1">
                <stop stopColor="#a38af8" stopOpacity=".4" />
                <stop offset="1" stopColor="#bda6fc" stopOpacity=".03" />
              </linearGradient>
            </defs>
            <path d="M0,12H234 M0,36H234 M0,60H234" stroke="#dbd5ee" strokeDasharray="3 4" />
            {history.length > 1 && (
              <>
                <polygon
                  points={`${(40 - history.length) * 6},62 ${points} 234,62`}
                  fill="url(#wash)"
                />
                <polyline
                  points={points}
                  fill="none"
                  stroke="#7447dd"
                  strokeLinejoin="round"
                  strokeWidth="2.5"
                />
              </>
            )}
          </svg>
          <div>
            Frame time · p95 <strong>{stats.p95.toFixed(1)} ms</strong>
          </div>
          <div>
            Objects drawn <strong>{stats.visible}</strong>
          </div>
        </section>
      </aside>
    </main>
  );
}
