import { useLayoutEffect, useRef } from "react";
import {
  actionsAt,
  cameraAt,
  imageTime,
  positionAt,
  type Track,
  type Visit,
  valuesAt,
  visible,
} from "../runtime/replay";
import { paintItem, scaledDimensions, scenery, terrain } from "./art";
import { followsPlayer } from "./behaviors";
import { cameraFor } from "./grid";
import type { Game, Item } from "./model";
import { paintTile } from "./paint";
import { ordered } from "./stack";

export function ReplayScreen({
  game,
  visit,
  tick,
  active,
  other,
  clear,
  children,
  eventId,
}: {
  game: Game;
  visit: Visit;
  tick: number;
  active?: Track;
  other?: Track;
  children: React.ReactNode;
  eventId?: number;
  clear: () => void;
}) {
  const selected = active?.id;
  const { x, y } = active ? positionAt(active, tick) : { x: 0, y: 0 };
  const camera = cameraAt(visit, tick);
  const playerId = visit.players?.findLast((change) => change.at <= tick)?.id;
  const focus = active?.item && tick >= active.from && !active.item.screen;
  const { x: cam, y: top } = focus ? cameraFor(visit.level, { x, y }) : camera;
  const px = x - (active?.item?.screen ? 0 : cam);
  const py = y - (active?.item?.screen ? 0 : top);
  const actions = active ? actionsAt(active, tick, eventId) : [];
  const event = actions.find((a) => a.id === eventId) ?? actions.at(-1);
  const progress = event ? (tick - event.tick) / 60 : 0;
  const def = active?.item && game.objects[active.item.object];
  const h = def && active?.item ? scaledDimensions(def, active.item).h : 0;
  const painted = useRef<{ visit: Visit; map: Visit["level"]; next: number } | null>(null);
  const ref = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => {
    const g = ref.current?.getContext("2d");
    if (!g) return;
    const { level, tracks } = visit;
    const { flags } = cameraAt(visit, tick);
    g.imageSmoothingEnabled = false;
    scenery(g, level.theme, cam, level.backdrop, game.objects, top);
    if (visit.tiles) {
      const previous = painted.current;
      if (
        !previous ||
        previous.visit !== visit ||
        (previous.next && visit.tiles[previous.next - 1]!.at > tick)
      ) {
        painted.current = {
          visit,
          next: 0,
          map: {
            ...level,
            ground: { ...level.ground },
            paintOrder: { ...level.paintOrder },
            freeTiles: { ...level.freeTiles },
          },
        };
      }
      const state = painted.current!;
      while (state.next < visit.tiles.length && visit.tiles[state.next]!.at <= tick) {
        const tile = visit.tiles[state.next++]!;
        paintTile(game, state.map, tile.id, tile.target);
      }
      terrain(g, game, state.map, cam, top);
    } else terrain(g, game, level, cam, top);

    const hero = playerId ? tracks.get(playerId) : undefined;
    const playerX = hero && positionAt(hero, tick).x;
    function paint(track: Track, item: Item) {
      if (!g) return;
      const def = game.objects[item.object];
      if (!def) return;
      const player = track === hero;
      const x = item.x - (item.screen ? 0 : cam);
      const y = item.y - (item.screen ? 0 : top);
      if (x < -192 || x > 576 || y < 0 || y > 432) return;
      if (player && flags & 2) item.y--;
      const chosen = track.id === selected || track.id === other?.id;
      const flash = track.flashes?.findLast((f) => f.at <= tick);
      if (!chosen && ((player && flags & 4) || (flash && (flash.until - tick) % 8 >= 5))) return;
      const flip = player
        ? !!(flags & 1)
        : followsPlayer(def.behavior) && playerX !== undefined && item.x > playerX;
      const time = tick - visit.from;
      const clock = track.animation?.findLast((event) => event.at <= tick);
      paintItem(
        g,
        item,
        def,
        cam,
        chosen,
        time,
        !clock?.paused && flip,
        top,
        imageTime(clock, time),
      );
    }
    for (const i of ordered(
      Array.from(tracks.values()).flatMap((t) =>
        t.item && visible(t, tick)
          ? [{ ...t.item, props: valuesAt(t, tick), ...positionAt(t, tick) }]
          : [],
      ),
      playerId,
      level,
      game,
    ))
      paint(tracks.get(i.id)!, i);
  }, [game, visit, tick, selected, other, cam, top, playerId]);
  const message = visit.messages.findLast((m) => m.at <= tick && tick - m.at < 180);
  return (
    <div
      className="replayStage"
      data-player={playerId}
      data-camera-x={cam}
      data-camera-y={top}
      data-low={!!active?.item && py < 98}
    >
      <button
        type="button"
        className="screenClear"
        aria-label="Clear selection"
        onClick={clear}
        disabled={!active}
      >
        <canvas width="384" height="216" ref={ref} aria-label="Replay screen" />
      </button>
      {message?.text && <span className="replayMessage">{message.text}</span>}
      {event && active?.item && px >= 0 && px <= 384 && py >= 0 && py <= 216 && (
        <>
          <div
            className="eventPulse"
            style={{
              left: px / 3.84 + "%",
              top: (py - h / 2) / 2.16 + "%",
              opacity: 1 - progress,
              transform: "translate(-50%,-50%) scale(" + (0.75 + progress * 1.3) + ")",
            }}
          />
          <div
            className="eventFlag"
            style={{
              left: Math.min(75, Math.max(25, px / 3.84)) + "%",
              top: Math.min(86, Math.max(12, (py < 98 ? py + 24 : py - h - 17) / 2.16)) + "%",
              opacity: Math.min(1, (1 - progress) * 4),
              transform: "translate(-50%,-50%) translateY(" + -progress * 9 + "px)",
            }}
          >
            {event.action}
          </div>
        </>
      )}
      {children}
    </div>
  );
}
