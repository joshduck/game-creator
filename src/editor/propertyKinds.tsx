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
  level: "Level name",
  instance: "Instance name",
  object: "Object type name",
};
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
  const options =
    kind === "level"
      ? game.levels.map((l) => l.name)
      : kind === "object"
        ? Object.values(game.objects).map((d) => d.name)
        : level.items.flatMap((i) =>
            game.objects[i.object] ? [copyName(i, game.objects[i.object]!)] : [],
          );
  const missing = value && !options.includes(value);
  const name = (change ? value : draft) || options[0];
  const instance =
    kind === "instance"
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
        {missing && <option value={value}>Missing · {value}</option>}
        {!options.length && <option value="">Place an object first</option>}
        {Array.from(new Set(options)).map((v) => (
          <option key={v} value={v}>
            {v}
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
