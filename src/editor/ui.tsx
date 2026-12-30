import { Pencil, Plus, X } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import {
  applyPropertyConventions,
  type Definition,
  type Game,
  type Level,
  linkedProperty,
  type Props,
} from "./model";
import { kinds, type PropertyContext, TypedValue } from "./propertyKinds";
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
export function ButtonField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="field">
      <span>{label}</span>
      <fieldset className="fieldButtons" aria-label={label}>
        {children}
      </fieldset>
    </div>
  );
}

export function Field({
  label,
  value,
  change,
  validate,
  unit,
}: {
  unit?: string;
  validate?: (value: string) => string | undefined;
  label: string;
  value: number | string | boolean;
  change: (v: number | string | boolean) => void;
}) {
  const id = useId();
  const [error, explain] = useState("");
  const [draft, setDraft] = useState<string>();
  return (
    <>
      <label htmlFor={id} className="field" data-unit={unit}>
        <span>{label}</span>
        {typeof value === "boolean" ? (
          <input
            id={id}
            type="checkbox"
            checked={value}
            onChange={(e) => change(e.target.checked)}
          />
        ) : (
          <input
            id={id}
            type={typeof value === "number" ? "number" : "text"}
            step={typeof value === "number" ? "any" : undefined}
            maxLength={80}
            aria-describedby={error ? id + "-error" : undefined}
            value={draft ?? value}
            onChange={(e) => {
              explain("");
              setDraft(e.currentTarget.value);
            }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                e.currentTarget.value = String(value);
                explain("");
                e.currentTarget.blur();
              }
              if (e.key === "Enter") e.currentTarget.blur();
            }}
            onBlur={(e) => {
              const v = e.currentTarget.value;
              setDraft(undefined);
              if (v === String(value)) return;
              const message =
                typeof value === "number" && (!v || !Number.isFinite(Number(v)))
                  ? "Enter a number. Kept the previous value."
                  : validate?.(v.trim());
              if (message) {
                explain(message);
                return;
              }
              change(typeof value === "number" ? Number(v) : v);
            }}
          />
        )}
      </label>
      {error && (
        <small className="fieldError" role="alert" id={id + "-error"}>
          {error}
        </small>
      )}
    </>
  );
}

export function PercentageField({
  label,
  value,
  change,
}: {
  label: string;
  value: number;
  change: (factor: number) => void;
}) {
  return (
    <Field
      label={label}
      unit="%"
      value={Number((value * 100).toFixed(6))}
      validate={(text) =>
        Number(text) < 10 || Number(text) > 800 ? "Choose a size from 10% to 800%." : undefined
      }
      change={(v) => change(Number(v) / 100)}
    />
  );
}

export function Properties({
  context,
  definition,
  labels,
  levels,
  defaults,
  scope,
  edit,
  omit,
  values,
  change,
}: {
  context?: PropertyContext;
  definition?: Definition;
  levels?: Level[];
  scope?: Game | Level | Definition;
  edit?: Edit;
  defaults: Props;
  omit?: string[];
  values?: Props;
  labels?: Record<string, string>;
  change: (props: Props) => void;
}) {
  const propertyId = useId();
  const [editing, open] = useState<string>();
  return (
    <>
      {Object.entries(defaults)
        .filter(([key]) => !omit?.includes(key))
        .map(([name, value]) => {
          const kind = (definition ?? scope)?.propertySettings?.[name]?.kind;
          const label =
            labels?.[name] ??
            (context ? name[0]?.toUpperCase() + name.slice(1).replaceAll("_", " ") : name);
          const owner = definition ?? scope;
          const navigation =
            levels &&
            name === "target" &&
            !kind &&
            (!context ||
              (owner &&
                "behavior" in owner &&
                (owner.helpers?.Navigate ||
                  owner.code.includes("self.target") ||
                  owner.behavior === "Exit" ||
                  (owner.behavior === "Button" && !owner.scriptedRole))));
          return (
            <div className="property" key={name}>
              {context && scope && "behavior" in scope ? (
                <div className="propertySchema">
                  <span>{navigation ? "Go to" : label}</span>
                  <small>
                    {navigation
                      ? "Level name"
                      : kind
                        ? kinds[kind]
                        : typeof value === "number"
                          ? "Number"
                          : typeof value === "boolean"
                            ? "Yes or no"
                            : "Text"}
                  </small>
                </div>
              ) : kind && context ? (
                <label className="field" htmlFor={propertyId + name}>
                  {label}
                  <TypedValue
                    id={propertyId + name}
                    kind={kind}
                    context={context}
                    value={String(values?.[name] ?? value)}
                    change={(v) => change({ ...(values ?? defaults), [name]: v })}
                  />
                </label>
              ) : navigation ? (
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
                  label={label}
                  value={values?.[name] ?? value}
                  change={(v) => change({ ...(values ?? defaults), [name]: v })}
                />
              )}
              {scope && !navigation && (
                <button
                  type="button"
                  className="soft propertyEdit"
                  aria-label={"Edit property " + name}
                  onClick={() => open(name)}
                >
                  <Pencil size={17} /> <span>Edit</span>
                </button>
              )}
              {values && name in values && definition?.behavior !== "Button" && (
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
          );
        })}
      {scope && edit && (
        <>
          <button type="button" className="soft wide addProperty" onClick={() => open("")}>
            <Plus size={17} />
            Add property
          </button>
          {editing !== undefined && (
            <PropertyDialog
              context={context}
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
const reserved = new Set(
  "frame frame_count safe_until opacity scale set_speed angle_to is_touching_point stop type_name next_level get_object get_objects left right top bottom is_falling flash pause_animation go_to_frame play_animation start_timer stop_timer broadcast_message can_move_by is_at_wall is_at_edge move_to distance_to rotate_by rotate_to flip flipped is_touching is_on_ground can_move_forward move_by turn_around move_forward move move_towards instance_name send broadcast fly after every cancel_timer set_velocity has_behavior add_behavior remove_behavior run_behavior pause_patrol resume_patrol touching finish show_message jump destroy name id x y load_level play_sound restart create rotate rotation spawn True False None class def if for while return in and as assert async await break continue del elif else except finally from global import is lambda nonlocal not or pass raise try with yield".split(
    " ",
  ),
);

function PropertyDialog({
  context,
  scope,
  edit,
  current,
  close,
}: {
  context?: PropertyContext;
  scope: Owner;
  edit: Edit;
  current: string;
  close: () => void;
}) {
  const valueId = useId();
  const start = scope.props[current];
  const [deleting, confirmDelete] = useState(false);
  function remove() {
    edit((g) => {
      const owner =
        "levels" in scope
          ? g
          : "items" in scope
            ? g.levels.find((l) => l.id === scope.id)
            : g.objects[scope.id];
      if (!owner) return;
      delete owner.props[current];
      delete owner.propertySettings?.[current];
      if ("behavior" in owner) {
        for (const level of g.levels)
          for (const item of level.items) {
            if (item.object === owner.id) delete item.props[current];
          }
      }
    });
    close();
  }
  const [name, rename] = useState(current);
  const [type, chooseType] = useState<string>(
    scope.propertySettings?.[current]?.kind ?? (current ? typeof start : "number"),
  );
  const [error, explain] = useState("");
  const root = "levels" in scope ? "game" : "items" in scope ? "level" : "self";
  const reward = linkedProperty(scope, "reward") ?? "stars";
  const demo =
    type === "number"
      ? root === "game"
        ? reward
        : "speed_boost"
      : type === "string"
        ? "pet_name"
        : ((
            {
              list: "bag",
              dictionary: "scores",
              reference: "door",
              instance: "door_name",
              level: "next_room",
              object: "prize_type",
              colour: "tint",
            } as Record<string, string>
          )[type] ?? "has_key");
  function submit(form: HTMLFormElement) {
    if (!current) {
      if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(name))
        return explain(
          "Start with a letter. Use letters, numbers or underscores, like " + demo + ".",
        );
      if (name in scope.props) return explain("That name is already in use. Choose another name.");
      if (
        "behavior" in scope &&
        [
          "speed_x",
          "speed_y",
          "vx",
          "vy",
          "visible",
          "gravity",
          "start_x",
          "instance_name",
        ].includes(name)
      )
        return explain(
          name === "gravity"
            ? "Use Gravity in Physics."
            : "Every object already has this property. Use it in Edit Code.",
        );
      if (
        "items" in scope &&
        [
          "player",
          "draw_tile",
          "time",
          "top_down",
          "width",
          "height",
          "respawn_x",
          "respawn_y",
        ].includes(name)
      )
        return explain("The level already uses " + name + ". Choose a different name.");
      if (reserved.has(name))
        return explain("Python already uses this word. Try a different name.");
    }
    const fields = new FormData(form);
    const initial = fields.get("value");
    const value =
      type === "number"
        ? Number(initial)
        : type === "boolean"
          ? initial === "yes"
          : String(initial);
    if (typeof value === "number" && !Number.isFinite(value)) return explain("Enter a number.");
    edit((g) => {
      const owner =
        g.id === scope.id ? g : (g.objects[scope.id] ?? g.levels.find((l) => l.id === scope.id));
      if (!owner) return;
      owner.props[name] = value;
      if (Object.hasOwn(kinds, type)) {
        owner.propertySettings ??= {};
        owner.propertySettings[name] = {
          ...owner.propertySettings[name],
          kind: type as keyof typeof kinds,
        };
      }
      if (!current && owner === g && (g.scriptVersion ?? 1) < 5) applyPropertyConventions(g, name);
    });
    close();
  }
  if (deleting)
    return (
      <Modal title="Delete property?" close={close}>
        <div className="propertyForm">
          <p>
            Delete <strong>{current}</strong> from <strong>{scope.name}</strong>
            {"behavior" in scope ? " and all its instances in every level" : ""}?
          </p>
          <p>
            Python code stays the same. If it uses{" "}
            <code>
              {root}.{current}
            </code>
            , you may need to change it. You can undo this.
          </p>
          <div className="formActions">
            <button type="button" className="soft" onClick={() => confirmDelete(false)}>
              Cancel
            </button>
            <button type="button" className="soft danger" onClick={remove}>
              Delete property
            </button>
          </div>
        </div>
      </Modal>
    );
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
              {context &&
                Object.entries(kinds).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
            </select>
          </label>
          <label htmlFor={valueId}>
            Starting value
            {context && Object.hasOwn(kinds, type) ? (
              <TypedValue
                key={type}
                context={context}
                kind={type as keyof typeof kinds}
                value={start === undefined ? undefined : String(start)}
                id={valueId}
              />
            ) : type === "boolean" ? (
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
        {type === "list" && (
          <small>
            Keep items in order. Try{" "}
            <code>
              {root}.{name || demo}.append("gem")
            </code>{" "}
            in Python.
          </small>
        )}
        {type === "dictionary" && (
          <small>
            Give each value a name. Try{" "}
            <code>
              {root}.{name || demo}["coins"] = 5
            </code>{" "}
            in Python.
          </small>
        )}
        {type === "reference" && (
          <small>
            Use this object directly. If it leaves the level, the value becomes <code>None</code>.
          </small>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="formActions">
          {current &&
            !(
              current === "text" &&
              "behavior" in scope &&
              (scope.behavior === "Button" || scope.behavior === "Label")
            ) && (
              <button className="soft danger" type="button" onClick={() => confirmDelete(true)}>
                Delete
              </button>
            )}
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
