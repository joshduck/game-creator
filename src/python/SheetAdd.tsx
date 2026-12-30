import { CodeXml, Plus, Zap } from "lucide-react";
import { useState } from "react";
import { flushSync } from "react-dom";
import { ControlFlyout } from "../editor/ControlFlyout";
import { titles } from "./sheets";
import { type Trigger, triggers } from "./triggers";

type Choice<T> = { value: T; label: string; detail: string };
export type Group<T = string> = { title: string; choices: Choice<T>[] };

export function SheetAdd<T extends string>({
  behaviour = false,
  groups,
  choose,
}: {
  behaviour?: boolean;
  groups: Group<T>[];
  choose: (value: T) => void;
}) {
  const [anchor, setAnchor] = useState<HTMLButtonElement>();
  const title = behaviour ? "Add behaviour" : "Add Python event";
  const Icon = behaviour ? Zap : CodeXml;
  return (
    <>
      <button
        type="button"
        className={"sheetAdd " + (behaviour ? "addPreset" : "addPython")}
        aria-label={title}
        aria-haspopup="dialog"
        aria-expanded={!!anchor}
        onClick={(e) => setAnchor(e.currentTarget)}
      >
        <Icon size={21} />
        <span>
          {title}
          <small>{behaviour ? "Start with a ready-made rule" : "Decide what happens next"}</small>
        </span>
      </button>
      {anchor && (
        <ControlFlyout anchor={anchor} title={title} close={() => setAnchor(undefined)}>
          <div
            className="sheetChoices"
            data-behaviour={behaviour}
            onKeyDownCapture={(event) => {
              if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
              event.preventDefault();
              const buttons = Array.from(event.currentTarget.querySelectorAll("button"));
              const i = buttons.indexOf(event.target as HTMLButtonElement);
              const next =
                event.key === "Home"
                  ? 0
                  : event.key === "End"
                    ? buttons.length - 1
                    : (i + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length;
              buttons[next]?.focus();
            }}
          >
            {groups.map(
              ({ title, choices }) =>
                choices.length > 0 && (
                  <section key={title} aria-label={title}>
                    <h4>{title}</h4>
                    {choices.map(({ value, label, detail }) => (
                      <button
                        key={value}
                        data-choice={value}
                        type="button"
                        className="plain"
                        aria-label={label}
                        aria-description={detail}
                        onClick={() => {
                          // Restore focus before the new event claims it or a confirmation opens.
                          flushSync(() => setAnchor(undefined));
                          choose(value);
                        }}
                      >
                        <span>
                          <strong>{label}</strong>
                          <small>{detail}</small>
                        </span>
                        <Plus size={17} />
                      </button>
                    ))}
                  </section>
                ),
            )}
          </div>
        </ControlFlyout>
      )}
    </>
  );
}

export function EventPicker({
  events,
  choose,
}: {
  events: Trigger[];
  choose: (event: Trigger) => void;
}) {
  const groups = new Map<string, Choice<Trigger>[]>();
  for (const name of events) {
    const title =
      name.startsWith("key_") || name.includes("tap")
        ? "Controls"
        : ["jump", "land", "touch", "touch_wall"].includes(name)
          ? "Movement and touch"
          : ["timer", "every", "message"].includes(name)
            ? "Timers and messages"
            : "Game";
    if (!groups.has(title)) groups.set(title, []);
    groups.get(title)!.push({ value: name, label: titles[name], detail: triggers[name][1] });
  }
  return (
    <SheetAdd
      groups={Array.from(groups, ([title, choices]) => ({ title, choices }))}
      choose={choose}
    />
  );
}
