import { ChevronRight, Layers, X } from "lucide-react";
import type { ReactNode } from "react";

// One scroll owner and one ordering for every selection. See docs/properties.md.
export function PropertyPanel({
  kind,
  title,
  picture,
  close,
  headerAction,
  editors,
  notice,
  actions,
  children,
}: {
  kind:
    | "Game"
    | "Level"
    | "Object type"
    | "Instance"
    | "Tile type"
    | "Tile instance"
    | "New tile"
    | "New object type";
  title: string;
  picture?: ReactNode;
  close?: () => void;
  headerAction?: ReactNode;
  editors?: ReactNode;
  notice?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const tile = kind === "Tile instance" || kind === "Tile type";
  return (
    <section
      className="propertiesPanel itemProperties"
      aria-label={tile ? "Selected tile properties" : "Selected item properties"}
      data-kind={kind}
    >
      <div
        className="scopeHead"
        data-scope={kind === "Instance" || kind === "Tile instance" ? "instance" : "type"}
      >
        <div className="lineRow">
          {picture}
          <span>
            {title && <small>{kind}</small>}
            <strong>{title || kind}</strong>
          </span>
          {headerAction}
          {close && (
            <button
              type="button"
              aria-label="Close properties"
              className="plain square"
              onClick={close}
            >
              <X />
            </button>
          )}
        </div>
      </div>
      {notice && (
        <small className="typeNotice">
          <Layers size={16} aria-hidden="true" />
          {notice}
        </small>
      )}
      {editors}
      <div className="objectScroll">
        {children}
        {actions && <footer className="fixedActions">{actions}</footer>}
      </div>
    </section>
  );
}

export function TypeLink({
  name,
  picture,
  open,
  children,
}: {
  name: string;
  picture: ReactNode;
  open: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="typeLinks">
      <button type="button" className="typeButton" onClick={open}>
        {picture}
        <span>Type: {name}</span>
        <ChevronRight size={18} />
      </button>
      {children}
    </div>
  );
}
