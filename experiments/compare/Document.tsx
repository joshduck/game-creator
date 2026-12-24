import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { useMemo, useRef, useState } from "react";
import { Script } from "../python/Script";
import { issue, type Rule } from "../quest/rules";
import { documentText, heading, type Section, splitDocument, suggestions } from "./model";

export function Document({
  rows,
  edit,
  selected,
  select,
}: {
  rows: Section[];
  edit: (codes: string[]) => void;
  selected?: string;
  select: (r: Rule) => void;
}) {
  const selection = useRef(select);
  selection.current = select;
  const start = useRef(rows.find((r) => r.id === selected) ?? rows[0]!);
  const text = documentText(rows);
  const current = useRef(rows);
  current.current = rows;
  const [notice, warn] = useState(false);
  const extension = useMemo(
    () => [
      EditorState.changeFilter.of((tr) => {
        if (!tr.docChanged) return true;
        const ok = !!splitDocument(tr.newDoc.toString(), current.current);
        queueMicrotask(() => warn(!ok));
        return ok;
      }),
      EditorView.updateListener.of((update) => {
        if (!update.selectionSet && !update.docChanged) return;
        const before = update.state.sliceDoc(0, update.state.selection.main.head);
        const index = before.split(/\n\n(?=# \d+ · )/).length - 1;
        const r = current.current[index];
        if (r) selection.current(r);
      }),
      EditorView.contentAttributes.of({
        "aria-description": "Edit the functions. The numbered comments label each event.",
      }),
    ],
    [],
  );
  const invalid = rows.findIndex((r) => issue(r));
  return (
    <div className="continuous">
      {notice && (
        <p role="status">
          The numbered headings belong to the sheet. Edit the Python below a heading or use Cards to
          change an event.
        </p>
      )}
      {invalid >= 0 && (
        <p role="alert">
          Event {rows[invalid]?.number} · {issue(rows[invalid]!)}
        </p>
      )}
      <Script
        owner="Cat"
        sheet
        body
        tips={suggestions}
        source={text}
        initialCursor={text.indexOf(heading(start.current)) + heading(start.current).length + 1}
        extension={extension}
        change={(text) => {
          const codes = splitDocument(text, rows);
          if (codes) edit(codes);
        }}
      />
    </div>
  );
}
