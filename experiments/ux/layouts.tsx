import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  Hand,
  Play,
  Route,
  Settings2,
  Sparkles,
  X,
} from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import { setParts } from "../../src/editor/behaviors";
import { described, type Focus, labels, type Part, presets, tools } from "./design";
import { useLab } from "./editor";
import {
  Choice,
  Choices,
  focuses,
  Heading,
  Inspector,
  icons,
  ObjectTools,
  Panel,
  PlayerHint,
  Roster,
  Tabs,
  Tune,
} from "./parts";
import { Board, Simulator, Sprite } from "./scene";

function SidePanels() {
  return (
    <div className="layout sides">
      <section className="paper">
        <h3>Objects</h3>
        <Roster />
      </section>
      <div className="column middle">
        <Board />
        <p className="caption">Tap an object to edit it or drag it to move.</p>
      </div>
      <Inspector />
    </div>
  );
}
function Dock() {
  const { focus } = useLab();
  return (
    <div className="layout dock">
      <Board />
      <Roster strip />
      <div className="paper drawer">
        <div className="row">
          <Heading details={false} />
          <Tabs />
        </div>
        <Panel focus={focus} />
      </div>
    </div>
  );
}

function Floating({ wheel = false }: { wheel?: boolean }) {
  const { def, item, tool, focus, expand, expanded, placement } = useLab();
  const high = item.y < 115;
  const cat = def.id === "Cat";
  function show(f: Focus) {
    tool(f);
    expand(true);
  }
  return (
    <div className="layout floating">
      <Board hideTag>
        {!expanded && (
          <div className={(wheel ? "orbit" : "quick") + (high ? " high" : "")}>
            {wheel ? (
              focuses.map((f) => {
                const Icon = icons[f];
                return (
                  <button type="button" key={f} onClick={() => show(f)}>
                    <Icon />
                    {tools[f]}
                  </button>
                );
              })
            ) : (
              <>
                {!cat && (
                  <>
                    <Choice short part="Patrol" />
                    <Choice short part="Bounce" />
                    <Choice short part="Hazard" />
                  </>
                )}
                <button type="button" onClick={() => show(cat ? "tune" : "move")}>
                  <Settings2 />
                  More
                </button>
              </>
            )}
          </div>
        )}
      </Board>
      <Roster strip />
      {expanded && !placement && (
        <div className={`paper pop ${item.x > 210 ? "toLeft" : ""}`}>
          <div className="row">
            <Heading />
            <button type="button" aria-label="Close tools" onClick={() => expand(false)}>
              <X />
            </button>
          </div>
          <Tabs />
          <Panel focus={focus} />
        </div>
      )}
    </div>
  );
}

function ExpandedRule({ focus }: { focus: Focus }) {
  const cell = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    cell.current?.scrollIntoView({ block: "nearest" });
  }, []);
  return (
    <div ref={cell} className="inset">
      <Panel focus={focus} />
    </div>
  );
}
function Sheet() {
  const { level, game, def, focus, tool, choose, expand, expanded } = useLab();
  function cell(id: string, f: Focus) {
    const same = def.id === id && focus === f;
    choose(id);
    tool(f);
    expand(!(same && expanded));
  }
  return (
    <div className="layout logic sheet">
      <div className="column">
        <Board />
        <section className="paper">
          <Heading />
          <Tune />
          <ObjectTools />
        </section>
      </div>
      <section className="paper gridPaper">
        <h2>Level rules</h2>
        <div className="rule header">
          <span>Object</span>
          <span>
            <Route />
            Always
          </span>
          <span>
            <Hand />
            Cat touches
          </span>
        </div>
        {level.items.map((i) => {
          const d = game.objects[i.object]!;
          const picked = d === def;
          const effects = d.effects?.join(" + ");
          const cat = d.id === "Cat";
          return (
            <div key={i.id} className={`ruleGroup${picked ? " picked" : ""}`}>
              <div className="rule">
                <button type="button" aria-label={d.name} onClick={() => choose(d.id)}>
                  <Sprite def={d} />
                  {d.name}
                </button>
                {cat ? (
                  <button className="merged" type="button" onClick={() => cell(d.id, "tune")}>
                    Player controls <ChevronDown />
                  </button>
                ) : (
                  (["move", "touch"] as const).map((f) => (
                    <button
                      type="button"
                      key={f}
                      aria-label={`${d.name} ${tools[f]}`}
                      aria-expanded={picked && expanded && focus === f}
                      onClick={() => cell(d.id, f)}
                    >
                      {f === "move" ? labels[d.behavior as Part] : effects || "+ Action"}
                      <ChevronDown />
                    </button>
                  ))
                )}
              </div>
              {picked && expanded && <ExpandedRule key={focus} focus={focus} />}
            </div>
          );
        })}
      </section>
    </div>
  );
}
function Triggers() {
  const { def, focus, tool } = useLab();
  return (
    <div className="layout logic cards">
      <div className="column">
        <Board />
        <Roster strip />
      </div>
      <section className="paper" key={def.id}>
        <Heading />
        {def.id === "Cat" ? (
          <PlayerHint />
        ) : (
          (["move", "touch"] as const).map((f) => {
            const Icon = icons[f];
            const text =
              f === "move"
                ? labels[def.behavior as Part]
                : def.effects?.join(" + ") || "Choose an action";
            return (
              <div key={f} className="trigger">
                <button
                  type="button"
                  aria-label={f === "move" ? "When the game runs" : "When the cat touches me"}
                  aria-expanded={focus === f}
                  onClick={() => tool(focus === f ? "tune" : f)}
                >
                  <Icon />
                  <span>
                    <small>When {f === "move" ? "the game runs" : "the cat touches me"}</small>
                    <ArrowRight />
                    {text}
                  </span>
                  <ChevronDown />
                </button>
                {focus === f && <Choices touch={f === "touch"} />}
              </div>
            );
          })
        )}
        <h3>Settings</h3>
        <Tune />
        <ObjectTools />
      </section>
    </div>
  );
}
function Live() {
  return (
    <div className="layout live">
      <div className="column">
        <Simulator />
        <Roster strip />
      </div>
      <Inspector />
    </div>
  );
}
function Freeze() {
  const { freeze, frozen, focus, placement } = useLab();
  return (
    <div className="layout freeze">
      <Simulator freezeMode />
      {freeze && !placement ? (
        <section className="paper">
          <Heading />
          <Tabs />
          <Panel focus={focus} />
          <button type="button" className="primary" onClick={() => frozen(false)}>
            <Play />
            Run again
          </button>
        </section>
      ) : (
        <p className="caption">Tap a moving object to freeze the game and edit it.</p>
      )}
      <Roster strip />
    </div>
  );
}
const steps = ["Object", "Movement", "On touch", "Settings", "Play"];
function Guide() {
  const { step, go, def, play, open } = useLab();
  const who = def.name;
  const prompts = [
    "Pick an object to edit",
    `How should ${who} move?`,
    `What happens when the cat touches ${who}?`,
    "Make it feel right",
    "Try your game",
  ];
  return (
    <div className="layout guide">
      <div className="steps">
        {steps.map((label, i) => (
          <button
            type="button"
            key={label}
            aria-current={step === i ? "step" : undefined}
            onClick={() => go(i)}
          >
            <b>{i < step ? <Check /> : i + 1}</b>
            {label}
          </button>
        ))}
      </div>
      <div className="column">
        <Board />
        <Heading />
      </div>
      <section className="paper">
        <small>Step {step + 1} of 5</small>
        <h2>{prompts[step]}</h2>
        <div className="lesson" key={step}>
          {step === 0 ? (
            <Roster />
          ) : step === 1 ? (
            <Panel focus="move" />
          ) : step === 2 ? (
            <Panel focus="touch" />
          ) : step === 3 ? (
            <Tune />
          ) : (
            <>
              <p className="hint">
                {who} · {described(def)}
              </p>
              <p>Run to the right. Try touching {def.id === "Cat" ? "a star" : who}.</p>
              <button type="button" onClick={() => go(0)}>
                Edit another object
              </button>
              <button type="button" onClick={() => open("python")}>
                Add Python
              </button>
            </>
          )}
        </div>
        <div className="row">
          {step > 0 && (
            <button type="button" onClick={() => go(step - 1)}>
              Back
            </button>
          )}
          {step < 4 ? (
            <button type="button" className="primary" onClick={() => go(step + 1)}>
              Next
              <ArrowRight />
            </button>
          ) : (
            <button type="button" className="primary" onClick={play}>
              <Play />
              Play game
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
function Recipes() {
  const { def, change, expand, expanded, focus } = useLab();
  return (
    <div className="layout recipes">
      <div className="column">
        <Board />
        <Roster strip />
      </div>
      <section className="paper">
        <Heading />
        {def.id === "Cat" ? (
          <>
            <PlayerHint />
            <Tune />
          </>
        ) : (
          <>
            <h3>Pick a recipe for {def.name}</h3>
            <div className="presets">
              {presets.map((p) => {
                const picked = def.behavior === p.move && def.effects?.join() === p.touch.join();
                return (
                  <button
                    type="button"
                    key={p.name}
                    aria-label={p.name}
                    aria-pressed={picked}
                    onClick={() =>
                      change((d) => {
                        setParts(d, p.move, p.touch);
                      })
                    }
                  >
                    {picked ? <Check /> : <Sparkles />}
                    <span>
                      {p.name}
                      <small>{p.text}</small>
                    </span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              className="adjust"
              aria-expanded={expanded}
              onClick={() => expand(!expanded)}
            >
              <Settings2 />
              Adjust recipe {expanded ? <ChevronDown /> : <ChevronRight />}
            </button>
            {expanded ? (
              <>
                <Tabs />
                <Panel focus={focus} />
              </>
            ) : (
              <Tune />
            )}
          </>
        )}
      </section>
    </div>
  );
}
export function Layout() {
  const { demo } = useLab();
  switch (demo.id) {
    case "1A":
      return <SidePanels />;
    case "1B":
      return <Dock />;
    case "2A":
      return <Floating wheel />;
    case "2B":
      return <Floating />;
    case "3A":
      return <Sheet />;
    case "3B":
      return <Triggers />;
    case "4A":
      return <Live />;
    case "4B":
      return <Freeze />;
    case "5A":
      return <Guide />;
    default:
      return <Recipes />;
  }
}
