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
import { dimensions, paintItem, scenery, terrain } from "./art";
import { followsPlayer } from "./behaviors";
import type { Game, Item } from "./model";
import { cameraFor, iso, project, viewItem } from "./projection";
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
  const focus = active?.item && tick >= active.from && !active.item.screen;
  const projected = focus ? project(visit.level, x, y) : { x, y };
  const cam =
    focus && iso(visit.level)
      ? cameraFor(visit.level, { x, y }).x
      : focus
        ? Math.round(Math.max(0, Math.min(x - 192, visit.level.width - 384)))
        : camera.x;
  const top =
    focus && iso(visit.level)
      ? cameraFor(visit.level, { x, y }).y
      : focus
        ? Math.round(Math.max(0, Math.min(y - 120, visit.level.height - 216)))
        : camera.y;
  const px = projected.x - (active?.item?.screen ? 0 : cam);
  const py =
    projected.y -
    (focus && iso(visit.level) ? Number(valuesAt(active, tick).z) || 0 : 0) -
    (active?.item?.screen ? 0 : top);
  const actions = active ? actionsAt(active, tick, eventId) : [];
  const event = actions.find((a) => a.id === eventId) ?? actions.at(-1);
  const progress = event ? (tick - event.tick) / 60 : 0;
  const def = active?.item && game.objects[active.item.object];
  const h = def && active?.item ? dimensions(def, active.item).h : 0;
  const ref = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => {
    const g = ref.current?.getContext("2d");
    if (!g) return;
    const { level, tracks } = visit;
    const { flags } = cameraAt(visit, tick);
    g.imageSmoothingEnabled = false;
    scenery(g, level.theme, cam, level.backdrop, game.objects, top);
    terrain(g, game, level, cam, top);

    const hero = visit.player ? tracks.get(visit.player) : undefined;
    const playerX = hero && positionAt(hero, tick).x;
    function paint(track: Track, base: Item) {
      if (!g) return;
      const def = game.objects[base.object];
      if (!def) return;
      const player = track === hero;
      const pos = viewItem(level, base);
      const x = pos.x - (base.screen ? 0 : cam);
      const y = pos.y - (base.screen ? 0 : top);
      if (x < -192 || x > 576 || y < 0 || y > 432) return;
      const item = pos;
      if (!iso(level) && player && flags & 2) item.y--;
      const chosen = track.id === selected || track.id === other?.id;
      const flash = track.flashes?.findLast((f) => f.at <= tick);
      if (!chosen && ((player && flags & 4) || (flash && (flash.until - tick) % 8 >= 5))) return;
      const flip = player
        ? !!(flags & 1)
        : followsPlayer(def.behavior) && playerX !== undefined && pos.x > playerX;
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
      visit.player,
      level,
      game,
    ))
      paint(tracks.get(i.id)!, i);
  }, [game, visit, tick, selected, other, cam, top]);
  const message = visit.messages.findLast((m) => m.at <= tick && tick - m.at < 180);
  return (
    <div
      className="replayStage"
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
