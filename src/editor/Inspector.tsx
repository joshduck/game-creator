import { ChevronRight, CodeXml, type LucideIcon, X } from "lucide-react";
import type { ReactNode } from "react";
import type { inspect } from "../python/inspect";
import { type Trigger, triggers } from "../python/triggers";

export type ScriptInfo = ReturnType<typeof inspect>;
export type OpenScript = (line?: number) => void;

export function Inspector({
  title,
  kind,
  picture,
  close,
  children,
}: {
  title: string;
  kind?: string;
  picture: ReactNode;
  close?: () => void;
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
        {close && (
          <button
            type="button"
            className="plain square"
            aria-label="Close inspector"
            onClick={close}
          >
            <X size={18} />
          </button>
        )}
      </header>
      {children}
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

export function CodeSection({ scan, open }: { scan: ScriptInfo; open: OpenScript }) {
  return (
    <Section title="Code" icon={CodeXml} tone="teal">
      <button type="button" className="wide soft openScript" onClick={() => open()}>
        Open Python <ChevronRight size={16} />
      </button>
      {scan.handlers.map(({ from, line, name }) => {
        const label = Object.hasOwn(triggers, name) ? triggers[name as Trigger][0] : "on_" + name;
        return (
          <button type="button" key={from} className="plain eventLink" onClick={() => open(line)}>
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
