import { CodeXml, Play } from "lucide-react";
import { contactCode, eventCode } from "../python/help";
import { inspect } from "../python/inspect";
import { image } from "./art";
import { effectsOf, info } from "./behaviors";
import { type Contact, contactChoices, type Definition, type Game, type Level } from "./model";
import { Field, Thumb } from "./ui";
import type { Edit } from "./useProject";

const names: Record<Contact, string> = {
  Auto: "Use behavior",
  Reward: "Add points",
  Bounce: "Bounce up",
  Hurt: "Hurt the player",
  Ignore: "Do nothing",
  Script: "Python only",
};
export const hasContact = (def: Definition) =>
  def.code.includes("on_collision") &&
  inspect(def.code).handlers.some((h) => h.name === "collision");
export const isPlayer = (def: Definition) =>
  def.behavior === "Explorer" || def.behavior === "Player";
export function eventOwner(game: Game, level: Level, initial: string) {
  const options = Array.from(new Set([...level.items.map((i) => i.object), initial])).flatMap(
    (id) => {
      const def = game.objects[id];
      return def ? [def] : [];
    },
  );
  const player = options.find(isPlayer);

  const target =
    options.find((d) => d.id === initial) ??
    options.find(hasContact) ??
    options.find((d) => d.code.includes("on_tap")) ??
    options.find((d) => !isPlayer(d)) ??
    player;
  return { target, options, player };
}
export function Events({
  level,
  game,
  edit,
  initial,
  choose,
  code,
  play,
}: {
  level: Level;
  game: Game;
  edit: Edit;
  initial: string;
  choose: (v: string) => void;
  code: (target: string) => void;
  play: () => void;
}) {
  const { target, options, player } = eventOwner(game, level, initial);
  if (!target)
    return (
      <div className="events">
        <p>
          Choose an object in Objects, or add a key, timer or tap event to the whole game or level.
        </p>
        <button className="wide soft" type="button" onClick={() => code(game.id)}>
          Game events
        </button>
        <button className="wide soft" type="button" onClick={() => code(level.id)}>
          Level events
        </button>
      </div>
    );
  const current = target.contact ?? "Auto";
  const hero = isPlayer(target);
  const touch =
    level.items.some((i) => i.object === target.id && !i.screen) ||
    (!level.items.some((i) => i.object === target.id) &&
      !["Button", "Label"].includes(target.behavior));
  const parts = effectsOf(target);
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
      patch({
        code: [target.code.trimEnd(), contactCode(target, game)].filter(Boolean).join("\n\n"),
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
          onChange={(e) => choose(e.target.value)}
        >
          {options.map((d) => (
            <option value={d.id} key={d.id}>
              {d.name}
              {hasContact(d) ? " · Python" : ""}
            </option>
          ))}
        </select>
      </label>
      <button
        className="wide soft"
        type="button"
        onClick={() => {
          if (!inspect(target.code).handlers.some((h) => h.name === "key_press"))
            patch({
              code: [target.code.trimEnd(), eventCode("key_press")].filter(Boolean).join("\n\n"),
            });
          code(target.id);
        }}
      >
        When a key is pressed
      </button>
      <button className="wide soft" type="button" onClick={() => code(target.id)}>
        See all events
      </button>
      {!touch && (
        <>
          <p>This object is on the screen. Try a tap event.</p>
          <button
            className="wide soft"
            type="button"
            onClick={() => {
              if (!inspect(target.code).handlers.some((h) => h.name === "tap"))
                patch({
                  code: (target.code.trimEnd() + '\n\ndef on_tap():\n    play_sound("win")').trim(),
                });
              code(target.id);
            }}
          >
            Edit tap code
          </button>
        </>
      )}
      {touch && (
        <>
          <h4>
            {hero
              ? "When I touch an object"
              : "When " + (player?.name ?? "the player") + " touches me"}
          </h4>
          {!hero && (
            <select
              aria-label="On contact"
              value={current}
              onChange={(e) => patch({ contact: e.target.value as Contact })}
            >
              {contactChoices.map((a) => (
                <option key={a} value={a}>
                  {a === "Auto" ? (parts.length ? parts.join(" + ") : "Use behavior") : names[a]}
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
          {current === "Auto" && parts.includes("Collect") && (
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
                  : parts.length
                    ? parts.map((p) => info[p] + ".").join(" ")
                    : info[target.behavior] + "."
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
            <button
              className="wide soft"
              type="button"
              onClick={() => patch({ contact: "Script" })}
            >
              Use my Python
            </button>
          )}
          {hasContact(target) && (
            <p>
              <b>self</b> is {target.name}. <b>other</b> is the object that touched it.
            </p>
          )}
        </>
      )}
      {!level.items.some((i) => i.object === target.id) ? (
        <p>Place {target.name} in this level to test it.</p>
      ) : (
        <button className="wide" type="button" onClick={play}>
          <Play size={16} />
          Test events
        </button>
      )}
      {!player && touch && (
        <p>
          Use a Player or Explorer for player touch rules. Tap and key events work on their own.
        </p>
      )}
      <h4>More events</h4>
      <div className="pair">
        <button className="soft" type="button" onClick={() => code(game.id)}>
          Game code
        </button>
        <button className="soft" type="button" onClick={() => code(level.id)}>
          Level code
        </button>
      </div>
      {count > 1 && (
        <p>
          Shared by {count} {count === 1 ? "copy" : "copies"}. Use Make unique for just one.
        </p>
      )}
    </div>
  );
}
