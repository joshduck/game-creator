import { RotateCcw, X } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef } from "react";
import type { Level, Props } from "./model";

export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog className="sheet" ref={ref} onCancel={close}>
      <div className="sheetTitle">
        <h2>{title}</h2>
        <button type="button" aria-label="Close" className="soft square" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Field({
  label,
  value,
  change,
}: {
  label: string;
  value: number | string | boolean;
  change: (v: number | string | boolean) => void;
}) {
  const id = useId();
  return (
    <label htmlFor={id} className="field">
      {label}
      {typeof value === "boolean" ? (
        <input id={id} type="checkbox" checked={value} onChange={(e) => change(e.target.checked)} />
      ) : (
        <input
          id={id}
          key={String(value)}
          type={typeof value === "number" ? "number" : "text"}
          maxLength={80}
          defaultValue={value}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
          onBlur={(e) => {
            const v = e.currentTarget.value;
            if (v !== String(value)) change(typeof value === "number" ? Number(v) : v);
          }}
        />
      )}
    </label>
  );
}

export function Properties({
  levels,
  defaults,
  omit,
  values,
  change,
}: {
  levels?: Level[];
  defaults: Props;
  omit?: string[];
  values?: Props;
  change: (props: Props) => void;
}) {
  return (
    <>
      {Object.entries(defaults)
        .filter(([key]) => !omit?.includes(key))
        .map(([name, value]) => (
          <div className="property" key={name}>
            {levels && name === "target" ? (
              <label className="field">
                Go to
                <select
                  value={String(values?.target ?? value)}
                  onChange={(e) => change({ ...(values ?? defaults), target: e.target.value })}
                >
                  <option value="Next">Next level</option>
                  {levels.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <Field
                label={name}
                value={values?.[name] ?? value}
                change={(v) => change({ ...(values ?? defaults), [name]: v })}
              />
            )}
            {values && name in values && (
              <button
                type="button"
                className="square soft"
                aria-label={"Reset " + name}
                onClick={() => {
                  const props = { ...values };
                  delete props[name];
                  change(props);
                }}
              >
                <RotateCcw size={15} />
              </button>
            )}
          </div>
        ))}
      {!values && (
        <form
          className="newprop"
          onSubmit={(e) => {
            e.preventDefault();
            const fields = new FormData(e.currentTarget),
              name = String(fields.get("name"));
            if (
              !/^[a-zA-Z][a-zA-Z0-9_]*$/.test(name) ||
              name in defaults ||
              [
                "send",
                "broadcast",
                "fly",
                "after",
                "has_behavior",
                "add_behavior",
                "remove_behavior",
                "run_behavior",
                "pause_patrol",
                "resume_patrol",
                "touching",
                "finish",
                "show_message",
                "jump",
                "destroy",
                "name",
                "id",
                "x",
                "y",
                "load_level",
                "play_sound",
                "restart",
                "spawn",
                "True",
                "False",
                "None",
                "class",
                "def",
                "if",
                "for",
                "while",
                "return",
                "in",
              ].includes(name)
            ) {
              alert("Use a new Python name, like hearts or has_key.");
              return;
            }
            const type = fields.get("type");
            change({ ...defaults, [name]: type === "number" ? 0 : type === "text" ? "" : false });
            e.currentTarget.reset();
          }}
        >
          <input
            name="name"
            required
            maxLength={32}
            placeholder="New property"
            aria-label="New property"
          />
          <select name="type" aria-label="Property type">
            <option value="number">Number</option>
            <option value="text">Text</option>
            <option value="bool">Yes/no</option>
          </select>
          <button type="submit" className="soft" aria-label="Add property">
            + Add
          </button>
        </form>
      )}
    </>
  );
}

export function Thumb({ img }: { img: HTMLCanvasElement }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current?.getContext("2d");
    g?.clearRect(0, 0, img.width, img.height);
    g?.drawImage(img, 0, 0);
  }, [img]);
  const scale = Math.max(1, Math.floor(58 / Math.max(img.width, img.height)));
  return (
    <canvas
      style={img.width > 128 ? undefined : { width: img.width * scale, height: img.height * scale }}
      className="thumb"
      ref={ref}
      width={img.width}
      height={img.height}
    />
  );
}
