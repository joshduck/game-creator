import { Plus, X } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import {
  type Definition,
  type Game,
  type Level,
  linkedProperty,
  type PropertyOptions,
  type Props,
} from "./model";
import type { Edit } from "./useProject";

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
    <dialog aria-label={title} className="sheet" ref={ref} onCancel={close}>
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
  labels,
  levels,
  defaults,
  scope,
  edit,
  omit,
  values,
  change,
}: {
  levels?: Level[];
  scope?: Game | Level | Definition;
  edit?: Edit;
  defaults: Props;
  omit?: string[];
  values?: Props;
  labels?: Record<string, string>;
  change: (props: Props) => void;
}) {
  const [editing, open] = useState<string>();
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
                label={labels?.[name] ?? name}
                value={values?.[name] ?? value}
                change={(v) => change({ ...(values ?? defaults), [name]: v })}
              />
            )}
            {scope && (canShow(scope) || scope.propertySettings?.[name]) && name !== "target" && (
              <button
                type="button"
                className="soft propertyEdit"
                aria-label={"Edit property " + name}
                onClick={() => open(name)}
              >
                Edit
              </button>
            )}
            {values && name in values && (
              <button
                type="button"
                className="soft"
                aria-label={"Reset " + name}
                onClick={() => {
                  const props = { ...values };
                  delete props[name];
                  change(props);
                }}
              >
                Reset
              </button>
            )}
          </div>
        ))}
      {scope && edit && (
        <>
          <button type="button" className="soft wide addProperty" onClick={() => open("")}>
            <Plus size={17} />
            Add property
          </button>
          {editing !== undefined && (
            <PropertyDialog
              scope={scope}
              edit={edit}
              current={editing}
              close={() => open(undefined)}
            />
          )}
        </>
      )}
    </>
  );
}

type Owner = Game | Level | Definition;
const canShow = (scope: Owner) =>
  !("behavior" in scope) || scope.behavior === "Player" || scope.behavior === "Explorer";
const reserved = new Set(
  "send broadcast fly after has_behavior add_behavior remove_behavior run_behavior pause_patrol resume_patrol touching finish show_message jump destroy name id x y load_level play_sound restart spawn True False None class def if for while return in and as assert async await break continue del elif else except finally from global import is lambda nonlocal not or pass raise try with yield".split(
    " ",
  ),
);

function PropertyDialog({
  scope,
  edit,
  current,
  close,
}: {
  scope: Owner;
  edit: Edit;
  current: string;
  close: () => void;
}) {
  const valueId = useId();
  const start = scope.props[current];
  const old = scope.propertySettings?.[current];
  const [name, rename] = useState(current);
  const [type, chooseType] = useState<string>(current ? typeof start : "number");
  const [show, setShow] = useState(old?.label !== undefined);
  const [error, explain] = useState("");
  const root = "levels" in scope ? "game" : "items" in scope ? "level" : "self";
  const link =
    root === "game" ? "reward" : root === "self" && canShow(scope) ? "damage" : undefined;
  const linked = link && linkedProperty(scope, link);
  const demo = type === "number" ? "gems" : type === "string" ? "pet_name" : "has_key";
  function submit(form: HTMLFormElement) {
    if (!current) {
      if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(name))
        return explain(
          "Start with a letter. Use letters, numbers or underscores, like " + demo + ".",
        );
      if (name in scope.props) return explain("That name is already in use. Choose another name.");
      if (reserved.has(name))
        return explain("Python already uses this word. Try a different name.");
    }
    const fields = new FormData(form);
    const initial = fields.get("value");
    const value =
      type === "number" ? Number(initial) : type === "string" ? String(initial) : initial === "yes";
    if (typeof value === "number" && !Number.isFinite(value)) return explain("Enter a number.");
    const option: PropertyOptions = {};
    if (show) option.label = String(fields.get("label") ?? "").trim() || name;
    if (type === "number" && link && fields.has("link")) option.change = link;
    edit((g) => {
      const owner =
        g.id === scope.id ? g : (g.objects[scope.id] ?? g.levels.find((l) => l.id === scope.id));
      if (!owner) return;
      owner.props[name] = value;
      owner.propertySettings ??= {};
      const settings = owner.propertySettings;
      if (option.change && linked && settings[linked]) delete settings[linked].change;
      if (option.label !== undefined || option.change) settings[name] = option;
      else delete settings[name];
    });
    close();
  }
  return (
    <Modal title={current ? "Edit property" : "Add property"} close={close}>
      <form
        className="propertyForm"
        onSubmit={(e) => {
          e.preventDefault();
          submit(e.currentTarget);
        }}
      >
        <p>
          Give <strong>{scope.name}</strong> a value to remember. Use{" "}
          <code>
            {root}.{name || demo}
          </code>{" "}
          in Python.
        </p>
        <label>
          Property name
          <input
            required
            readOnly={!!current}
            placeholder={demo}
            maxLength={32}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={name}
            onChange={(e) => {
              rename(e.target.value);
              explain("");
            }}
          />
        </label>
        <div className="fieldPair">
          <label>
            Type
            <select
              aria-label="Property type"
              disabled={!!current}
              value={type}
              onChange={(e) => chooseType(e.target.value)}
            >
              <option value="number">Number</option>
              <option value="string">Text</option>
              <option value="boolean">Yes or no</option>
            </select>
          </label>
          <label htmlFor={valueId}>
            Starting value
            {type === "boolean" ? (
              <select id={valueId} name="value" defaultValue={start ? "yes" : "no"}>
                <option value="no">No</option>
                <option value="yes">Yes</option>
              </select>
            ) : (
              <input
                key={type}
                id={valueId}
                required={type === "number"}
                name="value"
                type={type === "number" ? "number" : "text"}
                step="any"
                maxLength={500}
                defaultValue={String(start ?? (type === "number" ? 0 : ""))}
              />
            )}
          </label>
        </div>
        {canShow(scope) && (
          <>
            <label className="checkRow">
              <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />
              Show during play
            </label>
            {show && (
              <label>
                Label or symbol
                <input
                  name="label"
                  maxLength={32}
                  defaultValue={old?.label}
                  placeholder={name || demo}
                />
              </label>
            )}
            {link && type === "number" && (
              <>
                <label className="checkRow">
                  <input name="link" type="checkbox" defaultChecked={old?.change === link} />
                  {link === "damage"
                    ? "Lose 1 on a hazard and end the game at 0"
                    : "Add points from objects with Collect"}
                </label>
                {linked && linked !== current && (
                  <small>
                    If you turn this on, {name || demo} will change instead of {linked}.
                  </small>
                )}
              </>
            )}
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="formActions">
          <button className="soft" type="button" onClick={close}>
            Cancel
          </button>
          <button type="submit">{current ? "Save property" : "Create property"}</button>
        </div>
      </form>
    </Modal>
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
