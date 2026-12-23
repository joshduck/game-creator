import { createContext, useContext, useState } from "react";
import { setParts, togglePart } from "../../src/editor/behaviors";
import type { Art, Definition, Game, Item } from "../../src/editor/model";
import {
  add,
  type Data,
  type Demo,
  type Focus,
  island,
  type Part,
  progress,
  selection,
} from "./design";

export type Dialog = "add" | "look" | "python" | "reset" | "rating" | "goal" | "play" | "object";
export type Placement = { moving: true } | { art: Art };
type Snapshot = Pick<Data, "game" | "selected">;
export function useEditor(demo: Demo, data: Data, save: (next: Data) => void, mini: boolean) {
  const [back, history] = useState<Snapshot[]>([]);
  const [forward, future] = useState<Snapshot[]>([]);
  const [dialog, open] = useState<Dialog>();
  const [placement, place] = useState<Placement>();
  const [focus, tool] = useState<Focus>("move");
  const [expanded, expand] = useState(false);
  const [step, go] = useState(0);
  const [freeze, frozen] = useState(false);
  const { game, selected, feedback } = data;
  const def = selection(data);
  const level = game.levels[0]!;
  const item = level.items.find((i) => i.id === def.id)!;
  function update(next: Partial<Data>) {
    if (mini) return;
    save({ ...data, ...next });
  }
  function record(
    next: Snapshot,
    options: { reset?: boolean; tested?: boolean; drag?: boolean } = {},
  ) {
    if (!options.drag) history([...back.slice(-39), { game, selected }]);
    future([]);
    const tested = options.reset ? false : options.tested || feedback.tested;
    update({ ...next, feedback: { ...feedback, tested } });
  }
  function change(
    fn: (d: Definition, g: Game, i: Item) => void | string,
    options?: { tested?: boolean; drag?: boolean },
  ) {
    const g = structuredClone(game);
    const i = g.levels[0]!.items.find((x) => x.id === def.id)!;
    const key = fn(g.objects[def.id]!, g, i);
    record({ game: g, selected: key || def.id }, options);
  }
  function restore(undo: boolean) {
    const from = undo ? back : forward;
    const next = from.at(-1);
    if (!next) return;
    const current = { game, selected };
    history(undo ? back.slice(0, -1) : [...back, current]);
    future(undo ? [...forward, current] : forward.slice(0, -1));
    update(next);
    place(undefined);
    expand(false);
  }
  function choose(id: string) {
    place(undefined);
    expand(false);
    update({ selected: id });
    if (demo.id === "4B") frozen(true);
  }
  function position(x: number, y: number) {
    if (placement && "art" in placement) {
      change((_, g) => add(g, placement.art, x, y));
    } else
      change((_d, _g, i) => {
        i.x = x;
        i.y = y;
      });
    place(undefined);
  }
  function startPlacement(p: Placement) {
    place(p);
    expand(false);
    open(undefined);
    if (demo.id === "4B") frozen(true);
  }
  function modify(part: Part) {
    change((d) => {
      if (part === "Still") setParts(d, "Still", d.effects ?? []);
      else if (d.behavior !== part) togglePart(d, part, !d.effects?.some((p) => p === part));
    });
  }
  function play() {
    if (progress(data).slice(0, 2).every(Boolean))
      update({ feedback: { ...feedback, tested: true } });
    open("play");
  }
  function reset() {
    record({ game: island(), selected: "Slime1" }, { reset: true });
    place(undefined);
    expand(false);
    tool("move");
    go(0);
    open(undefined);
    frozen(false);
  }
  function duplicate() {
    change((d, g, i) => add(g, d.art, i.x > 330 ? i.x - 36 : i.x + 36, i.y, i));
    open(undefined);
  }
  function remove() {
    if (def.id === "Cat") return;
    change((d, g) => {
      delete g.objects[d.id];
      const l = g.levels[0]!;
      l.items = l.items.filter((x) => x.id !== d.id);
      return g.objects.Slime1 ? "Slime1" : "Cat";
    });
    open(undefined);
    expand(false);
  }
  return {
    demo,
    mini,
    game,
    data,
    level,
    def,
    item,
    focus,
    tool,
    expanded,
    expand,
    step,
    go,
    dialog,
    open,
    placement,
    place,
    startPlacement,
    position,
    choose,
    update,
    change,
    canUndo: !!back.length,
    canRedo: !!forward.length,
    restore,
    modify,
    play,
    reset,
    duplicate,
    remove,
    freeze,
    frozen,
  };
}

export type Editor = ReturnType<typeof useEditor>;
export const Context = createContext<Editor | null>(null);
export function useLab() {
  const ctx = useContext(Context);
  if (!ctx) throw Error("Open an editor before editing");
  return ctx;
}
