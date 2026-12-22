import { useLayoutEffect, useRef } from "react";
import {
  actionsAt,
  cameraAt,
  positionAt,
  type Track,
  type Visit,
  valuesAt,
  visible,
} from "../runtime/replay";
import { dimensions, paintItem, scenery, terrain } from "./art";
import { followsPlayer } from "./behaviors";
import type { Game } from "./model";

type Hit = { id: string; x: number; y: number; w: number; h: number };
export function ReplayScreen({
  game,
  visit,
  tick,
  active,
  follow,
  pick,
  children,
  eventId,
}: {
  game: Game;
  visit: Visit;
  tick: number;
  active: Track;
  follow: boolean;
  children: React.ReactNode;
  eventId?: number;
  pick: (id: string) => void;
}) {
  const selected = active.id;
  const { x, y } = positionAt(active, tick);
  const camera = cameraAt(visit, tick);
  const focus = follow && active.item && tick >= active.from && !active.item.screen;
  const cam = focus
    ? Math.round(Math.max(0, Math.min(x - 192, visit.level.width - 384)))
    : camera.x;
  const top = focus
    ? Math.round(Math.max(0, Math.min(y - 120, visit.level.height - 216)))
    : camera.y;
  const px = x - (active.item?.screen ? 0 : cam);
  const py = y - (active.item?.screen ? 0 : top);
  const actions = actionsAt(active, tick, eventId);
  const event = actions.find((a) => a.id === eventId) ?? actions.at(-1);
  const progress = event ? (tick - event.tick) / 60 : 0;
  const def = active.item && game.objects[active.item.object];
  const h = def && active.item ? dimensions(def, active.item).h : 0;
  const ref = useRef<HTMLCanvasElement>(null);
  const hits = useRef<Hit[]>([]);
  useLayoutEffect(() => {
    const g = ref.current?.getContext("2d");
    if (!g) return;
    const { level, tracks } = visit;
    const { flags } = cameraAt(visit, tick);
    g.imageSmoothingEnabled = false;
    scenery(g, level.theme, cam, level.backdrop, game.objects);
    terrain(g, game, level, cam, top);
    hits.current = [];
    const hero = visit.player ? tracks.get(visit.player) : undefined;
    const playerX = hero && positionAt(hero, tick).x;
    function paint(track: Track) {
      const base = track.item;
      if (!g || !base || !visible(track, tick)) return;
      const def = game.objects[base.object];
      if (!def) return;
      const player = track === hero;
      const pos = positionAt(track, tick);
      const x = pos.x - (base.screen ? 0 : cam);
      const y = pos.y - (base.screen ? 0 : top);
      if (x < -192 || x > 576 || y < 0 || y > 432) return;
      const item = { ...base, ...pos, props: valuesAt(track, tick) };
      if (player && flags & 2) item.y--;
      const { w, h } = dimensions(def, item);
      hits.current.push({ id: track.id, x, y, w, h });
      if (player && flags & 4 && track.id !== selected) return;
      const flip = player
        ? !!(flags & 1)
        : followsPlayer(def.behavior) && playerX !== undefined && pos.x > playerX;
      paintItem(g, item, def, cam, track.id === selected, tick - visit.from, flip, top);
    }
    for (const track of tracks.values())
      if (track !== hero && track.item && !track.item.screen) paint(track);
    if (hero) paint(hero);
    for (const track of tracks.values()) if (track.item?.screen) paint(track);
  }, [game, visit, tick, selected, cam, top]);
  const message = visit.messages.findLast((m) => m.at <= tick && tick - m.at < 180);
  return (
    <div
      className="replayStage"
      data-camera-x={cam}
      data-camera-y={top}
      data-low={!!active.item && py < 98}
    >
      <canvas
        width="384"
        height="216"
        ref={ref}
        aria-label="Replay screen"
        onClick={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          const x = ((e.clientX - box.left) * 384) / box.width,
            y = ((e.clientY - box.top) * 216) / box.height;
          const pad = (22 * 384) / box.width;
          // Prefer a direct hit to the expanded touch target of a nearby sprite.
          for (const extra of [0, pad]) {
            const hit = hits.current.findLast(
              (h) =>
                Math.abs(x - h.x) <= Math.max(h.w / 2, extra) &&
                Math.abs(y - h.y + h.h / 2) <= Math.max(h.h / 2, extra),
            );
            if (hit) {
              pick(hit.id);
              break;
            }
          }
        }}
      />
      {message?.text && <span className="replayMessage">{message.text}</span>}
      {event && active.item && px >= 0 && px <= 384 && py >= 0 && py <= 216 && (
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
