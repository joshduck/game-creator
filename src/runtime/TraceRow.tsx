import { CornerDownRight } from "lucide-react";
import { memo } from "react";
import { image } from "../editor/art";
import type { Game } from "../editor/model";
import { Thumb } from "../editor/ui";
import type { LogEntry } from "./session";

export const TraceRow = memo(function TraceRow({
  entry,
  game,
  first,
}: {
  entry: LogEntry;
  game: Game;
  first: boolean;
}) {
  const def = entry.object && game.objects[entry.object];
  return (
    <div className="traceRow">
      {first ? <time>{entry.time}</time> : <CornerDownRight aria-hidden="true" size={16} />}
      <span aria-hidden="true" className="traceIcon">
        {def ? <Thumb img={image(def)} /> : "◆"}
      </span>
      <span>
        {entry.text}
        {entry.repeats && <strong> · {entry.repeats} times</strong>}
        {entry.detail && <small>{entry.detail}</small>}
      </span>
    </div>
  );
});
