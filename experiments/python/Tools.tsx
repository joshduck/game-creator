import { Braces, Check, ChevronDown, Plus } from "lucide-react";
import { useState } from "react";
import { definition, type Helper, literal, scaffold } from "./paths";
import type { Draft, Owner } from "./rules";

export function Tools({
  tools,
  starter,
  owner,
  text,
  patch,
  companions,
}: {
  tools: Helper[];
  starter: boolean;
  owner: Owner;
  text: string;
  patch: (d: Draft, include?: boolean) => void;
  companions: Owner[];
}) {
  const [include, toggle] = useState(true);
  const [more, setMore] = useState(false);
  const [shown, show] = useState("");
  return (
    <div className="classTools">
      {tools.map((helper, i) => {
        if (i && !more && !helper.enabled) return null;
        const { enabled, title } = helper;
        const changes = scaffold(text, helper.events);
        const used = helper.actions.some((a) =>
          text.includes("self." + a.signature.split("(")[0] + "("),
        );
        const addOthers = starter && !i && companions.length > 0;
        return (
          <section className="toolCard" key={title}>
            <div className="native">
              <Braces size={20} />
              <strong>{title} helper</strong>
              <button
                type="button"
                role="switch"
                aria-checked={enabled}
                aria-label={title + " helper"}
                onClick={() =>
                  patch(
                    i === 0
                      ? { disabled: enabled }
                      : i === 1
                        ? { greeting: !enabled }
                        : { counter: !enabled },
                  )
                }
              >
                {enabled ? (
                  <>
                    <Check />
                    On
                  </>
                ) : (
                  "Off"
                )}
              </button>
            </div>
            <div className="members">
              {enabled &&
                helper.actions.map(({ signature }) => (
                  <button
                    type="button"
                    aria-expanded={signature === shown}
                    key={signature}
                    onClick={() => show(shown === signature ? "" : signature)}
                  >
                    <code>self.{signature}</code>
                    <ChevronDown />
                  </button>
                ))}
              {enabled &&
                Object.entries(helper.props).map(([key, value]) => (
                  <code key={key}>
                    self.{key} = {literal(value)}
                  </code>
                ))}
              {enabled &&
                helper.actions
                  .filter((a) => a.signature === shown)
                  .map(({ signature, code }) => (
                    <div className="insideMethod" key={signature}>
                      <small>When you call self.{signature}</small>
                      <pre>{definition(signature, code)}</pre>
                    </div>
                  ))}
              {!enabled && (
                <small>
                  {used
                    ? "Your code still calls this helper. Turn it on or remove the call."
                    : "Turn this on to use its properties and methods."}
                </small>
              )}
            </div>
            {enabled && starter && (
              <div className="scaffold">
                {addOthers && (
                  <label>
                    <input type="checkbox" checked={include} onChange={() => toggle(!include)} />{" "}
                    Also set up {companions.join(", ")}
                  </label>
                )}
                {changes.merges.map((merge) => (
                  <div className="insideMethod" key={merge.name}>
                    <small>Keep your code and add these lines at the end of {merge.name}</small>
                    <pre>{merge.body}</pre>
                    <button
                      type="button"
                      className="accent"
                      onClick={() => patch({ text: merge.text })}
                    >
                      Add to {merge.name}
                    </button>
                  </div>
                ))}
                {changes.skipped.length > 0 && changes.merges.length === 0 && !used && (
                  <small>Keeping your {changes.skipped.join(", ")} code.</small>
                )}
                {changes.additions.length > 0 || (addOthers && include) ? (
                  <button
                    className="accent"
                    type="button"
                    onClick={() => patch({ text: changes.text }, !!(addOthers && include))}
                  >
                    <Plus />
                    {changes.additions.length === 0
                      ? "Set up other objects"
                      : i
                        ? "Add " + title + " code"
                        : "Add starter code"}
                  </button>
                ) : !used && !changes.merges.length ? (
                  <small>Add the call yourself with + Line.</small>
                ) : null}
              </div>
            )}
          </section>
        );
      })}
      <button
        type="button"
        className="moreTools"
        aria-expanded={more}
        onClick={() => setMore(!more)}
      >
        {more ? "Fewer helpers" : "More helpers for " + owner}
        <ChevronDown />
      </button>
    </div>
  );
}
