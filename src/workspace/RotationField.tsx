import { ChevronDown } from "lucide-react";
import { type PointerEvent, useState } from "react";
import { ControlFlyout } from "../editor/ControlFlyout";
import { Field } from "../editor/ui";

function quarterTurn(e: PointerEvent<HTMLDivElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  const x = e.clientX - rect.left - rect.width / 2;
  const y = e.clientY - rect.top - rect.height / 2;
  if (Math.hypot(x, y) < 16) return null;
  return (Math.round((Math.atan2(x, -y) * 2) / Math.PI) * 90 + 360) % 360;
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
              e.currentTarget.setPointerCapture(e.pointerId);
              show(quarterTurn(e));
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) show(quarterTurn(e));
            }}
            onPointerCancel={() => show(null)}
            onPointerUp={(e) => {
              if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
              const turn = quarterTurn(e);
              if (turn !== null) pick(turn);
              else show(null);
            }}
          >
            <span aria-hidden="true" style={{ transform: "rotate(" + angle + "deg)" }} />
            {[0, 90, 180, 270].map((turn) => (
              <button
                key={turn}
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
