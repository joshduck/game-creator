import { CodeXml, Play } from "lucide-react";
import { useState } from "react";
import { image } from "./art";
import { type Contact, contactChoices, type Definition, type Game, type Level } from "./model";
import { Field, Thumb } from "./ui";
import type { Edit } from "./useProject";

const automatic = {
  Player: "Move and jump",
  Explorer: "Move in four directions",
  Patrol: "Stomp it or lose a heart",
  Hazard: "Lose one heart",
  Collect: "Pick it up",
  Exit: "Go to the next scene",
  Bounce: "Bounce up",
  Checkpoint: "Save a checkpoint",
  Still: "Pass through",
  Decoration: "Scenery",
  Button: "Tap to travel",
  Label: "Read the label",
};
const names: Record<Contact, string> = {
  Auto: "Use behavior",
  Reward: "Add points",
  Bounce: "Bounce up",
  Hurt: "Lose a heart",
  Ignore: "Do nothing",
  Script: "Python only",
};
export const hasContact = (def: Definition) => /^\s*def\s+on_collision\s*\(/m.test(def.code);
export const canTouch = (def: Definition) =>
  !["Label", "Button", "Decoration"].includes(def.behavior);
export const isPlayer = (def: Definition) =>
  def.behavior === "Explorer" || def.behavior === "Player";
export function Events({
  level,
  game,
  edit,
  initial,
  code,
  play,
}: {
  level: Level;
  game: Game;
  edit: Edit;
  initial: string;
  code: (target: string) => void;
  play: () => void;
}) {
  const options = Array.from(
    new Set(level.items.filter((i) => !i.screen).map((i) => i.object)),
  ).flatMap((id) => {
    const def = game.objects[id];
    return def && canTouch(def) ? [def] : [];
  });
  const player = options.find(isPlayer);
  const [chosen, select] = useState(initial);
  const target =
    options.find((d) => d.id === chosen) ??
    options.find(hasContact) ??
    options.find((d) => !isPlayer(d)) ??
    player;
  if (!target)
    return (
      <p>Place a player and another object in this level. Their touch events will appear here.</p>
    );
  const current = target.contact ?? "Auto";
  const hero = isPlayer(target);
  const count = game.levels.reduce(
    (n, l) => n + l.items.filter((i) => i.object === target.id).length,
    0,
  );
  function patch(changes: Partial<Definition>) {
    edit((g) => {
      const def = g.objects[target?.id ?? ""];
      if (def) Object.assign(def, changes);
    });
  }
  function addPython() {
    if (!target) return;
    if (!hasContact(target)) {
      const lines = hero
        ? ['    if other.name == "Star":', "        game.score += 2"]
        : [
            "    if other is player:",
            "        game.score += 5",
            '        play_sound("win")',
            "        self.destroy()",
          ];
      patch({
        code: [target.code.trimEnd(), "def on_collision(other):\n" + lines.join("\n")]
          .filter(Boolean)
          .join("\n\n"),
        contact: hero ? "Auto" : "Script",
      });
    }
    if (hasContact(target) && current !== "Script" && current !== "Auto")
      patch({ contact: "Script" });
    code(target.id);
  }
  return (
    <div className="events">
      <p>Tap an object in the level or pick one below.</p>
      <div className="portrait">
        <Thumb img={image(target)} />
      </div>
      <label>
        Object
        <select
          aria-label="Event object"
          value={target.id}
          onChange={(e) => select(e.target.value)}
        >
          {options.map((d) => (
            <option value={d.id} key={d.id}>
              {d.name}
              {hasContact(d) ? " · Python" : ""}
            </option>
          ))}
        </select>
      </label>
      <h4>
        {hero ? "When I touch an object" : "When " + (player?.name ?? "the player") + " touches me"}
      </h4>
      {!hero && (
        <select
          aria-label="On contact"
          value={current}
          onChange={(e) => patch({ contact: e.target.value as Contact })}
        >
          {contactChoices.map((a) => (
            <option key={a} value={a}>
              {a === "Auto" ? automatic[target.behavior] : names[a]}
            </option>
          ))}
        </select>
      )}
      {current === "Reward" && (
        <Field
          label="Points"
          value={target.reward ?? 5}
          change={(v) => patch({ reward: Number(v) })}
        />
      )}
      {current === "Auto" && target.behavior === "Collect" && (
        <Field
          label={target.props.healing !== undefined ? "Hearts" : "Points"}
          value={Number(target.props.healing ?? target.props.points ?? 0)}
          change={(v) =>
            patch({
              props: {
                ...target.props,
                [target.props.healing !== undefined ? "healing" : "points"]: Number(v),
              },
            })
          }
        />
      )}
      {hero && <p>Choose the other object above to change its built-in rule.</p>}
      <p>
        {current === "Script"
          ? "Only my Python runs. Edit the code below to change it."
          : current === "Auto"
            ? hasContact(target)
              ? "My Python also runs once when we meet."
              : "I use my built-in behavior."
            : "This replaces my usual reaction. It happens once per touch."}
      </p>
      <button type="button" className="wide soft" onClick={addPython}>
        <CodeXml size={18} />
        {hasContact(target)
          ? current === "Auto" || current === "Script"
            ? "Edit collision"
            : "Edit & use code"
          : "Add collision code"}
      </button>
      {hasContact(target) && current !== "Script" && current !== "Auto" && (
        <button className="wide soft" type="button" onClick={() => patch({ contact: "Script" })}>
          Use my Python
        </button>
      )}
      {hasContact(target) && (
        <p>
          <b>self</b> is {target.name}. <b>other</b> is the object that touched it.
        </p>
      )}
      <button className="wide" type="button" onClick={play}>
        <Play size={16} />
        Test events
      </button>
      {!player && <p>Add a Player or Explorer to try this rule.</p>}
      <p>
        Shared by {count} {count === 1 ? "copy" : "copies"}. Use Make unique for just one.
      </p>
    </div>
  );
}
