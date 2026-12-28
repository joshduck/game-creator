import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import { paintItem, scenery, terrain } from "../editor/art";
import { levelPlayer } from "../editor/behaviors";
import { cameraFor } from "../editor/grid";
import type { Game, Level } from "../editor/model";
import { ordered } from "../editor/stack";
import { useStudio } from "./model";
export function Scene({ game, level }: { game: Game; level: Level }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    scenery(ctx, level.theme, 0, level.backdrop, game.objects);
    const hero = levelPlayer(game, level);
    const v = cameraFor(level, hero);
    terrain(ctx, game, level, v.x, v.y);
    for (const i of ordered(level.items, hero?.id, level, game)) {
      const d = game.objects[i.object];
      if (d) paintItem(ctx, i, d, v.x, false, 0, false, v.y);
    }
  }, [game, level]);
  return <canvas className="scene" ref={ref} width="384" height="216" />;
}
export function ManageLevels() {
  const c = useStudio();
  function move(index: number, offset: number) {
    c.edit((g) => {
      const [scene] = g.levels.splice(index, 1);
      if (scene) g.levels.splice(index + offset, 0, scene);
    });
  }
  return (
    <>
      <p>Play game starts with the first level. Tap a level to edit it.</p>
      <div className="flyList">
        {c.game.levels.map((l, n) => (
          <div key={l.id} className="flyRow">
            <button
              type="button"
              className="levelKey"
              aria-label={"Open level " + l.name}
              aria-pressed={c.level === l}
              onClick={() => c.go(l.id)}
            >
              <Scene level={l} game={c.game} />
              <span>
                <b>
                  {n + 1} · {l.name}
                </b>
                <small>
                  {n === 0
                    ? "Starts here"
                    : l.items.length === 1
                      ? "1 instance"
                      : l.items.length + " instances"}
                </small>
              </span>
            </button>
            {c.game.levels.length > 1 && (
              <>
                <button
                  type="button"
                  className="plain stepOrder"
                  disabled={n === 0}
                  aria-label={"Move " + l.name + " up"}
                  onClick={() => move(n, -1)}
                >
                  <ArrowUp />
                </button>
                <button
                  type="button"
                  className="plain stepOrder"
                  disabled={n === c.game.levels.length - 1}
                  aria-label={"Move " + l.name + " down"}
                  onClick={() => move(n, 1)}
                >
                  <ArrowDown />
                </button>
              </>
            )}
          </div>
        ))}
      </div>
      <div className="flyFoot">
        <button type="button" className="wide" onClick={c.newLevel}>
          <Plus />
          New level
        </button>
      </div>
    </>
  );
}
