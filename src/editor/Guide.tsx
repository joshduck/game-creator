import { Check, CodeXml, Play } from "lucide-react";
import { effectsOf } from "./behaviors";
import type { Behavior, Game, Level } from "./model";

export function Guide({
  game,
  level,
  floor,
  choose,
  code,
  play,
  brush,
  counters,
}: {
  game: Game;
  level: Level;
  floor: () => void;
  choose: (id: string) => void;
  code: (id: string) => void;
  play: () => void;
  brush: string;
  counters: () => void;
}) {
  const placed = (behavior: Behavior) =>
    level.items.find((i) => game.objects[i.object]?.behavior === behavior);
  const hero = placed("Player") ?? placed("Explorer");
  const explorer = hero && game.objects[hero.object]?.behavior === "Explorer";
  const collect = level.items.some((i) => {
    const d = game.objects[i.object];
    return d && effectsOf(d).includes("Collect");
  });
  const hasFloor = Object.keys(level.ground).length > 0;
  const player = Object.values(game.objects).find(
    (d) => d.behavior === "Player" || d.behavior === "Explorer",
  );
  const pickup = Object.values(game.objects).find((d) => effectsOf(d).includes("Collect"));
  function step(label: string, done: boolean) {
    return (
      <h4 className="step">
        {done && <Check aria-label="Done" size={18} />}
        {label}
      </h4>
    );
  }
  function tool(obj: typeof player) {
    if (!obj) return <p>Pick an object in Objects and choose Add behavior.</p>;
    return (
      <button
        className="wide soft"
        type="button"
        aria-pressed={brush === obj.id}
        onClick={() => choose(obj.id)}
      >
        {brush === obj.id ? "Tap the level" : "Place " + obj.name}
      </button>
    );
  }
  return (
    <>
      <p>Build a level from scratch or try these ideas in a starter.</p>
      {!explorer && (
        <>
          {step("Make a floor", hasFloor)}
          {hasFloor ? (
            <p>Use Terrain to paint more platforms.</p>
          ) : (
            <>
              <p>Give your player a place to land.</p>
              <button type="button" className="wide soft" onClick={floor}>
                Add grass floor
              </button>
            </>
          )}
        </>
      )}
      {step("Add a player", Boolean(hero))}
      {hero ? <p>Tap your player to change speed.</p> : tool(player)}
      {!game.rules.reward && (
        <button type="button" className="wide soft" onClick={counters}>
          Add hearts and score
        </button>
      )}
      {step("Add a prize", Boolean(collect))}
      {collect ? <p>Can you reach it?</p> : tool(pickup)}
      <button type="button" className="wide" onClick={play}>
        <Play size={16} />
        Test level
      </button>
      {hero && (
        <>
          {step("Try Python", Boolean(game.objects[hero.object]?.code.trim()))}
          <p>
            {explorer
              ? "Choose Collect a surprise in Recipe. Try doubling the bonus."
              : "Choose A jump bonus in Recipe. Can you make three jumps worth 15 points?"}
          </p>
          <button className="wide soft" type="button" onClick={() => code(hero.object)}>
            <CodeXml size={18} />
            Player script
          </button>
        </>
      )}
      {step(
        "Link two levels",
        game.levels.length > 1 &&
          level.items.some((i) => {
            const d = game.objects[i.object];
            return d && effectsOf(d).includes("Exit");
          }),
      )}
      <p>
        Make another level in Levels. Add a door to this one, then choose its destination in Go to.
      </p>
      <p>
        For a title screen, place Text and a Button in an empty level. Pick that level in Game →
        Start.
      </p>
    </>
  );
}
