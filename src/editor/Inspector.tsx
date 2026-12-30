import { CodeXml, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { inspect } from "../python/inspect";
import { type Trigger, triggers } from "../python/triggers";

export type ScriptInfo = ReturnType<typeof inspect>;
export type OpenScript = (line?: number) => void;

export function Inspector({
  title,
  kind,
  picture,
  actions,
  children,
}: {
  title: string;
  kind?: string;
  picture: ReactNode;
  actions: ReactNode;
  children: ReactNode;
}) {
  return (
    <aside className="inspector" aria-label={kind ? kind + " settings" : title}>
      <header className="inspectTitle">
        <span className="inspectIcon">{picture}</span>
        <div>
          {kind && <small>{kind}</small>}
          <h2>{title}</h2>
        </div>
      </header>
      <div className="inspectBody">{children}</div>
      <footer className="inspectorActions">{actions}</footer>
    </aside>
  );
}

export function Section({
  title,
  icon: Icon,
  children,
  tone = "purple",
}: {
  title: string;
  icon: LucideIcon;
  children: ReactNode;
  tone?: "teal" | "purple" | "blue" | "amber";
}) {
  return (
    <section className="settingGroup" data-tone={tone}>
      <h3>
        <Icon size={17} aria-hidden="true" />
        {title}
      </h3>
      {children}
    </section>
  );
}

export function PythonButton({ open }: { open: OpenScript }) {
  return (
    <button type="button" className="soft openScript" onClick={() => open()}>
      <CodeXml size={17} /> Open Python
    </button>
  );
}
export function CodeSection({
  scan,
  open,
  children,
}: {
  scan: ScriptInfo;
  open: OpenScript;
  children?: ReactNode;
}) {
  return (
    <Section title="Code" icon={CodeXml} tone="teal">
      {children}
      {!scan.handlers.length && !children && (
        <p>Choose Add Python event to tell your game when to run code.</p>
      )}
      {scan.handlers.map(({ from, line, name, params }) => {
        const label = Object.hasOwn(triggers, name) ? triggers[name as Trigger][0] : "on_" + name;
        return (
          <button type="button" key={from} className="plain eventLink" onClick={() => open(line)}>
            <code title={"on_" + name + params}>
              on_{name}
              {params}
            </code>
            <span>{label}</span>
            <small>Line {line}</small>
          </button>
        );
      })}
    </Section>
  );
}

export function TypeSummary({ uses }: { uses: number }) {
  return (
    <small className="typeCount">
      {uses === 0
        ? "No copies yet"
        : uses === 1
          ? "Used by 1 copy"
          : "Shared by " + uses + " copies"}
    </small>
  );
}
