import { CircleAlert, Info, X } from "lucide-react";
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";

// A fresh hint gets five seconds. Reopening it keeps it available while reading
// or using a suggested fix. CodeMirror still marks errors when this is folded.
export function CodeHint({ warning, children }: { warning: boolean; children: ReactNode }) {
  const [state, setState] = useState<"new" | "open" | "folded">("new");
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state !== "new") return;
    const timeout = window.setTimeout(() => setState("folded"), 5000);
    return () => window.clearTimeout(timeout);
  }, [state]);
  useLayoutEffect(() => {
    const node = box.current!;
    const sheet = node.parentElement!.querySelector<HTMLElement>(".sheetScroll")!;
    function place() {
      const bounds = sheet.getBoundingClientRect();
      const line = sheet.querySelector(".cm-activeLine")?.getBoundingClientRect();
      const bar = sheet.querySelector(".codeBar")?.getBoundingClientRect();
      const start = Math.max(bounds.top, bar?.bottom ?? bounds.top);
      const above = line && line.top > (start + bounds.bottom) / 2;
      const y = above ? start - bounds.top + 6 : sheet.clientHeight - node.offsetHeight - 6;
      node.style.top = sheet.offsetTop + y + "px";
    }
    const observer = new ResizeObserver(place);
    observer.observe(sheet);
    observer.observe(node);
    sheet.addEventListener("scroll", place);
    place();
    return () => {
      observer.disconnect();
      sheet.removeEventListener("scroll", place);
    };
  }, []);
  const folded = state === "folded";
  const Icon = folded ? (warning ? CircleAlert : Info) : X;
  return (
    <div ref={box} className="sheetFeedback" data-warning={warning} data-folded={folded}>
      <button
        className="plain square"
        type="button"
        aria-label={
          folded ? (warning ? "Show code problem" : "Show code hint") : "Minimise code hint"
        }
        aria-expanded={!folded}
        onPointerDown={(e) => e.preventDefault()}
        onClick={() => setState(folded ? "open" : "folded")}
      >
        <Icon size={20} />
      </button>
      <div
        hidden={folded}
        onFocusCapture={() => setState("open")}
        onPointerDownCapture={() => setState("open")}
      >
        {children}
      </div>
    </div>
  );
}
