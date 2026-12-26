import { useId, useState } from "react";
import { image } from "./art";
import {
  copyName,
  type Game,
  type Level,
  type PropertyOptions,
  type Props,
  type Scope,
} from "./model";
export type PropertyContext = { game: Game; level: Level };
type Kind = NonNullable<PropertyOptions["kind"]>;
export const kinds: Record<Kind, string> = {
  colour: "Colour",
  list: "List",
  dictionary: "Dictionary",
  reference: "Object reference",
  level: "Level name",
  instance: "Instance name",
  object: "Object type name",
};
function Collection({
  kind,
  value,
  change,
  id,
}: {
  kind: "list" | "dictionary";
  value?: string;
  change?: (v: string) => void;
  id?: string;
}) {
  const [error, explain] = useState("");
  const sample = kind === "list" ? '["key", "coin"]' : '{"keys": 2}';
  function validate(input: HTMLTextAreaElement) {
    let message = "";
    try {
      const data: unknown = JSON.parse(input.value);
      function valid(v: unknown, depth: number): boolean {
        if (depth > 5 || v === null) return false;
        if (typeof v === "object") return Object.values(v).every((x) => valid(x, depth + 1));
        return typeof v !== "number" || Number.isFinite(v);
      }
      if (
        !data ||
        typeof data !== "object" ||
        Array.isArray(data) !== (kind === "list") ||
        !valid(data, 0)
      )
        message = "Check the values. Try " + sample;
    } catch {
      message = "Check brackets, commas and double quotes. Try " + sample;
    }
    input.setCustomValidity(message);
    explain(message);
    return !message;
  }
  return (
    <span className="collectionField">
      <textarea
        key={value}
        id={id}
        name="value"
        required
        maxLength={4096}
        rows={2}
        autoCapitalize="off"
        spellCheck={false}
        placeholder={sample}
        defaultValue={value ?? (kind === "list" ? "[]" : "{}")}
        onInput={(e) => validate(e.currentTarget)}
        onBlur={(e) => {
          if (validate(e.currentTarget) && change && value !== e.currentTarget.value)
            change(JSON.stringify(JSON.parse(e.currentTarget.value)));
        }}
      />
      <small role={error ? "alert" : undefined}>{error || "Try " + sample}</small>
    </span>
  );
}

export function TypedValue({
  context,
  kind,
  value,
  change,
  id,
}: {
  context: PropertyContext;
  kind: Kind;
  value?: string;
  change?: (value: string) => void;
  id?: string;
}) {
  const list = useId();
  const [draft, choose] = useState(value);
  const { game, level } = context;
  if (kind === "list" || kind === "dictionary")
    return <Collection kind={kind} value={value} change={change} id={id} />;
  if (kind === "colour")
    return (
      <>
        <input
          type="color"
          list={list}
          id={id}
          name="value"
          key={value}
          defaultValue={value || "#6740da"}
          onChange={(e) => change?.(e.target.value)}
        />
        <datalist id={list}>
          {["#ffffff", "#202039", "#6740da", "#16ad8b", "#ef476f", "#f8ce49"].map((v) => (
            <option key={v} value={v} />
          ))}
        </datalist>
      </>
    );
  const refs =
    kind === "reference"
      ? new Map(
          level.items.flatMap((i) =>
            game.objects[i.object] ? [[i.id, copyName(i, game.objects[i.object]!)] as const] : [],
          ),
        )
      : undefined;
  const options = refs
    ? [...refs.keys()]
    : kind === "level"
      ? game.levels.map((l) => l.name)
      : kind === "object"
        ? Object.values(game.objects).map((d) => d.name)
        : level.items.flatMap((i) =>
            game.objects[i.object] ? [copyName(i, game.objects[i.object]!)] : [],
          );
  const missing = value && !options.includes(value);
  const name = (change ? value : draft) || options[0];
  const instance = refs
    ? level.items.find((i) => i.id === name)
    : kind === "instance"
      ? level.items.find(
          (i) => game.objects[i.object] && copyName(i, game.objects[i.object]!) === name,
        )
      : undefined;
  const def = instance
    ? game.objects[instance.object]
    : kind === "object"
      ? Object.values(game.objects).find((d) => d.name === name)
      : undefined;
  return (
    <span className="choiceField">
      {def && <img alt="" src={image(def, 0, instance).toDataURL()} />}
      <select
        name="value"
        id={id}
        required
        key={value}
        defaultValue={value || options[0] || ""}
        onChange={(e) => {
          choose(e.target.value);
          change?.(e.target.value);
        }}
      >
        {missing && (
          <option value={value}>Missing · {refs ? "Choose another object" : value}</option>
        )}
        {!options.length && <option value="">Place an object first</option>}
        {Array.from(new Set(options)).map((v) => (
          <option key={v} value={v}>
            {refs?.get(v) ?? v}
          </option>
        ))}
      </select>
    </span>
  );
}
// Update only fields whose declared type matches. Never rewrite arbitrary text.
// Shared defaults used elsewhere keep their value and get a local override.
export function renameChoice(
  game: Game,
  kind: Kind,
  oldName: string,
  newName: string,
  inLevel?: Level,
) {
  if (oldName === newName) return;
  function update(scope: Scope, props: Props, copy = false) {
    for (const [key, options] of Object.entries(scope.propertySettings ?? {})) {
      if (options.kind !== kind) continue;
      if ((props[key] ?? (copy ? scope.props[key] : undefined)) === oldName) props[key] = newName;
    }
  }
  if (
    !inLevel ||
    !game.levels.some(
      (l) =>
        l !== inLevel &&
        l.items.some(
          (i) => game.objects[i.object] && copyName(i, game.objects[i.object]!) === oldName,
        ),
    )
  )
    update(game, game.props);
  for (const d of Object.values(game.objects)) {
    if (
      !inLevel ||
      !game.levels.some((l) => l !== inLevel && l.items.some((i) => i.object === d.id))
    )
      update(d, d.props);
    if (kind === "object" && d.helpers?.Shoot?.projectile === oldName)
      d.helpers.Shoot.projectile = newName;
  }
  for (const l of game.levels) {
    if (inLevel && l !== inLevel) continue;
    update(l, l.props);
    for (const item of l.items) {
      const d = game.objects[item.object];
      if (d) update(d, item.props, true);
    }
  }
}
