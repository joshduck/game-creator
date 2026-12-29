import { ChevronDown } from "lucide-react";
import { type PointerEvent, useRef, useState } from "react";
import { ControlFlyout } from "../editor/ControlFlyout";
import { Field } from "../editor/ui";

function dialAngle(e: PointerEvent<HTMLDivElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  const x = e.clientX - rect.left - rect.width / 2;
  const y = e.clientY - rect.top - rect.height / 2;
  if (Math.hypot(x, y) < 16) return null;
  const raw = (Math.atan2(x, -y) * 180) / Math.PI;
  const nearest = Math.round(raw / 90) * 90;
  const degrees = Math.abs(raw - nearest) <= 5 ? nearest : Math.round(raw);
  return (degrees + 360) % 360;
}

export function RotationField({
  value,
  change,
}: {
  value: number;
  change: (angle: number) => void;
}) {
  const [anchor, open] = useState<HTMLButtonElement | null>(null);
  const [preview, show] = useState<number | null>(null);
  const angle = preview ?? value;
  // A tap anywhere on a labelled button picks that angle. A drag starting
  // on the same button can still sweep freely around the dial.
  const shortcut = useRef<{ x: number; y: number; angle: number } | null>(null);
  function pointerAngle(e: PointerEvent<HTMLDivElement>) {
    const start = shortcut.current;
    if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 6) return start.angle;
    shortcut.current = null;
    return dialAngle(e);
  }
  function close() {
    open(null);
    show(null);
  }
  function pick(turn: number) {
    change(turn);
    close();
  }
  return (
    <div className="rotationField">
      <Field label="Rotation" unit="°" value={value} change={(v) => change(Number(v))} />
      <button
        type="button"
        className="plain square"
        aria-label="Rotation dial"
        aria-haspopup="dialog"
        aria-expanded={!!anchor}
        onClick={(e) => open(e.currentTarget)}
      >
        <ChevronDown size={18} />
      </button>
      {anchor && (
        <ControlFlyout title={"Rotation · " + angle + "°"} anchor={anchor} close={close}>
          <div
            className="rotationDial"
            onPointerDown={(e) => {
              if (!e.isPrimary || e.button !== 0) return;
              shortcut.current =
                e.target instanceof HTMLButtonElement
                  ? { x: e.clientX, y: e.clientY, angle: Number(e.target.value) }
                  : null;
              e.currentTarget.setPointerCapture(e.pointerId);
              show(pointerAngle(e));
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) show(pointerAngle(e));
            }}
            onPointerCancel={() => show(null)}
            onPointerUp={(e) => {
              if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
              const turn = pointerAngle(e);
              if (turn !== null) pick(turn);
              else show(null);
            }}
          >
            <span aria-hidden="true" style={{ transform: "rotate(" + angle + "deg)" }} />
            {[0, 90, 180, 270].map((turn) => (
              <button
                key={turn}
                value={turn}
                type="button"
                className="soft"
                aria-pressed={turn === angle}
                onClick={() => pick(turn)}
              >
                {turn}°
              </button>
            ))}
          </div>
        </ControlFlyout>
      )}
    </div>
  );
}
