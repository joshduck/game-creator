import { image } from "../editor/art";
import type { Game } from "../editor/model";
import { Thumb } from "../editor/ui";
import type { LogEntry } from "./session";

export function TraceRow({ entry, game }: { entry: LogEntry; game: Game }) {
  const def = entry.object && game.objects[entry.object];
  return (
    <li className="traceRow">
      <time>{entry.time}</time>
      <span aria-hidden="true" className="traceIcon">
        {def ? <Thumb img={image(def)} /> : "◆"}
      </span>
      <div>
        {entry.text}
        {entry.detail && <small>{entry.detail}</small>}
      </div>
    </li>
  );
}
