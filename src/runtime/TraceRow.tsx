import { memo } from "react";
import { image } from "../editor/art";
import type { Game } from "../editor/model";
import { Thumb } from "../editor/ui";
import type { LogEntry } from "./session";

export const TraceRow = memo(function TraceRow({
  entry,
  game,
  current,
  choose,
}: {
  entry: LogEntry;
  game: Game;
  current?: boolean;
  choose?: (entry: LogEntry) => void;
}) {
  const def = entry.object && game.objects[entry.object];
  const row = (
    <>
      <time>{entry.time}</time>
      <span aria-hidden="true" className="traceIcon">
        {def ? <Thumb img={image(def)} /> : "◆"}
      </span>
      <span>
        {entry.text}
        {entry.detail && <small>{entry.detail}</small>}
      </span>
    </>
  );
  return (
    <li className="traceRow">
      {choose ? (
        <button
          type="button"
          className="plain"
          data-event={entry.id}
          aria-current={current ? "time" : undefined}
          onClick={() => choose(entry)}
        >
          {row}
        </button>
      ) : (
        row
      )}
    </li>
  );
});
