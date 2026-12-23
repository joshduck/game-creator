import { image } from "../editor/art";
import { driftLabels, type Role, settingsOf } from "../editor/behaviors";
import { type Definition, type Effect, edgeRules, type Item } from "../editor/model";
import { Field, Thumb } from "../editor/ui";
import { useStudio } from "./model";
export function Icon({ def, i }: { def: Definition; i?: Item }) {
  return <Thumb img={image(def, 0, i)} />;
}
type Part = Role | Effect;
export const short: Record<string, string> = {
  power: "Bounce height",
  range: "Patrol distance",
  speed: "Speed",
  jump_strength: "Jump strength",
  points: "Points",
  healing: "Shields",
  ...driftLabels,
};
export function Defaults({ part }: { part: Part }) {
  const { def: d, redefine } = useStudio();
  if (!d) return null;
  return (
    <>
      {part === "Drift" && (
        <label className="field">
          At the edge
          <select
            value={d.edgeRule ?? "Bounce"}
            onChange={(e) => redefine({ edgeRule: edgeRules[e.target.selectedIndex] })}
          >
            {edgeRules.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
      )}
      {settingsOf(d, part).map((k) => (
        <Field
          key={k}
          label={short[k] ?? k}
          value={d.props[k] as number}
          change={(v) => redefine({ props: { ...d.props, [k]: v } })}
        />
      ))}
    </>
  );
}
