import { dimensions, image, paintItem, scenery, terrain } from "../../src/editor/art";
import { cell, type Game, type Level } from "../../src/editor/model";
import type { Session } from "../../src/runtime/session";

type G = CanvasRenderingContext2D;

export function senseFloor(game: Session) {
  const item = game.player ?? game.level.items.find((i) => i.object === "Guard");
  if (!item) return;
  item.props._grounded =
    item.y % 16 === 0 &&
    game.vy === 0 &&
    [-5, 0, 5].some((dx) => !!game.level.ground[cell(item.x + dx, item.y)]);
}

// Sensors look at the actual front foot and the wall across the guard's height.
// Probe far enough to cover the largest selectable stride.
export function sense(game: Session) {
  const guard = game.level.items.find((i) => i.object === "Guard");
  if (!guard) return;
  const { w, h } = dimensions(game.game.objects.Guard!);
  const x = guard.x + Number(guard.props.direction) * (w / 2 + 4);
  const tile = (y: number) => game.level.ground[cell(x, y)];
  const blocked = guard.props.wall_ahead || guard.props.edge_ahead;
  guard.props.wall_ahead = tile(guard.y - 1) === "Rock" || tile(guard.y - h) === "Rock";
  guard.props.edge_ahead = !tile(guard.y + 1);
  if (!blocked && (guard.props.wall_ahead || guard.props.edge_ahead)) {
    game.log(guard.props.wall_ahead ? "Guard spotted a wall" : "Guard spotted an edge", guard);
  }
}

function door(g: G, x: number, y: number, open: number) {
  g.save();
  g.translate(x - 17, y - 44);
  function rect(color: string, x: number, y: number, w: number, h: number) {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  }
  rect("#493352", 0, 7, 34, 37);
  rect("#493352", 4, 3, 26, 6);
  rect("#493352", 9, 0, 16, 4);
  rect("#f9c477", 2, 8, 30, 36);
  rect("#f9c477", 6, 5, 22, 6);
  rect("#ffd892", 11, 2, 12, 4);
  rect("#352644", 5, 9, 24, 35);
  rect("#352644", 8, 7, 18, 2);
  for (const side of [0, 1]) {
    g.save();
    if (side) {
      g.translate(34, 0);
      g.scale(-1, 1);
    }
    const w = Math.round(11 * (1 - open));
    if (w > 0) {
      rect("#a94e37", 6, 10, w, 34);
      rect("#ce703f", 6, 10, Math.ceil(w / 2), 34);
      rect("#703547", 6, 16, w, 3);
      rect("#703547", 6, 36, w, 3);
      rect("#ffd477", 5 + w, 26, 2, 3);
    }
    for (let row = 0; row < 4; row++) rect("#b76f55", 2, 12 + row * 9, 3, 2);
    g.restore();
  }
  g.restore();
}

export class SceneArt {
  private opening?: number;
  private entering?: number;
  private startX = 0;
  private duration = 1;
  draw(g: G, game: Game, l: Level, session?: Session) {
    const frame = session?.time ?? 0;
    const player =
      session?.player ?? l.items.find((i) => i.object === "Cat" || i.object === "Hero");
    const gate = l.items.find((i) => i.object === "Door");
    if (game.props.opening && gate) this.opening ??= frame;
    else this.opening = undefined;
    if (player?.props.entering && gate) {
      if (this.entering === undefined) {
        this.entering = frame;
        this.startX = player.x;
      }
    } else this.entering = undefined;
    const open = this.opening === undefined ? 0 : Math.min(1, (frame - this.opening) / 34);
    scenery(g, l.theme, 0);
    terrain(g, game, l, 0);
    for (const item of l.items) {
      if (item === player || session?.hidden.has(item.id)) continue;
      if (item === gate) {
        door(g, item.x, item.y, open);
        continue;
      }
      if (item.props.lit) {
        g.fillStyle = "#ffe08b42";
        g.fillRect(item.x - 21, item.y - 58, 42, 52);
        g.fillStyle = "#fff4a3";
        g.fillRect(item.x - 6, item.y - 49, 12, 10);
        g.fillRect(item.x - 1, item.y - 58, 2, 6);
      }
      paintItem(g, item, game.objects[item.object]!, 0, false, frame);
      if (item.object === "Target") {
        g.fillStyle = "#211938";
        g.fillRect(item.x - 19, item.y - 42, 38, 6);
        g.fillStyle = "#ff7989";
        g.fillRect(
          item.x - 18,
          item.y - 41,
          Math.min(36, Math.max(0, Number(item.props.health ?? 3) * 12)),
          4,
        );
      }
    }
    if (player) {
      const entering = this.entering === undefined ? 0 : Math.min(1, (frame - this.entering) / 39);
      const x =
        gate && this.entering !== undefined
          ? Math.round(this.startX + (gate.x - this.startX) * Math.min(1, entering * 1.5))
          : player.x;
      g.save();
      if (entering) {
        g.beginPath();
        g.rect(0, 0, 384, 176 - Math.floor(entering * 26));
        g.clip();
      }
      const walking = entering || session?.input.has("right") || session?.input.has("left");
      paintItem(
        g,
        { ...player, x, y: player.y - (walking ? Math.floor(frame / 5) % 2 : 0) },
        game.objects[player.object]!,
        0,
        false,
        frame,
        session?.face === -1,
      );
      g.restore();
      if (player.object === "Hero") {
        const swing = Number(player.props.swing ?? 0);
        this.duration = swing ? Math.max(this.duration, swing) : 1;
        const angle = swing ? -1 + 3 * (1 - swing / this.duration) : 0;
        g.save();
        g.translate(Math.round(x + 6), Math.round(player.y - 9));
        g.rotate(angle);
        g.drawImage(image(game.objects.FrostBlade!), -3, -25, 29, 29);
        g.restore();
      }
    }
  }
}
