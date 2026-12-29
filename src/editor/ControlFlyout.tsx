import { X } from "lucide-react";
import { type ReactNode, useLayoutEffect, useRef } from "react";
import "./controlFlyout.css";

// Place above or below the trigger, even when an inspector scrolls or the keyboard opens.
export function ControlFlyout({
  anchor,
  title,
  close,
  children,
}: {
  anchor: HTMLButtonElement;
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const panel = ref.current;
    if (!panel) return;
    panel.showModal();
    const viewport = window.visualViewport;
    function place() {
      if (!panel) return;
      const box = anchor.getBoundingClientRect();
      const top = viewport?.offsetTop ?? 0;
      const left = viewport?.offsetLeft ?? 0;
      const bottom = top + (viewport?.height ?? innerHeight);
      const right = left + (viewport?.width ?? innerWidth);
      panel.style.maxHeight = bottom - top - 16 + "px";
      const y =
        box.bottom + panel.offsetHeight + 12 <= bottom
          ? box.bottom + 4
          : box.top - panel.offsetHeight - 4;
      panel.style.top = Math.max(top + 8, Math.min(y, bottom - panel.offsetHeight - 8)) + "px";
      panel.style.left =
        Math.max(left + 8, Math.min(box.right - panel.offsetWidth, right - panel.offsetWidth - 8)) +
        "px";
    }
    place();
    const observer = new ResizeObserver(place);
    observer.observe(panel);
    window.addEventListener("resize", place);
    viewport?.addEventListener("resize", place);
    viewport?.addEventListener("scroll", place);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", place);
      viewport?.removeEventListener("resize", place);
      viewport?.removeEventListener("scroll", place);
      panel.close();
      anchor.focus({ preventScroll: true });
    };
  }, [anchor]);
  return (
    <dialog
      className="controlFlyout"
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onPointerUp={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div>
        <div className="lineRow">
          <strong>{title}</strong>
          <button type="button" className="plain square" aria-label="Close" onClick={close}>
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
