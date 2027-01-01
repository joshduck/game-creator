import {
  type Art,
  type Behavior,
  createItem,
  type Definition,
  fresh,
  type Props,
  type Theme,
} from "./model";

export function build(name: string, theme: Theme) {
  const game = fresh(false);
  const scene = game.levels[0];
  if (!scene) throw Error("Missing starting level");
  const level = scene;
  game.name = name;
  level.name = name + " · 1";
  level.theme = theme;
  function actor(art: Art, behavior: Behavior, props: Props = {}, code = "", id: string = art) {
    const def: Definition = {
      id,
      name: id.replace(/([a-z])([A-Z])/g, "$1 $2"),
      art,
      behavior,
      props,
      code,
    };
    game.objects[id] = def;
    return def;
  }
  function put(id: string, x: number, y: number, props: Props = {}, screen = false) {
    const item = createItem(id, x, y, screen);
    item.props = props;
    level.items.push(item);
    return item;
  }
  function label(
    id: string,
    text: string,
    x: number,
    y: number,
    width: number,
    size = 12,
    fill = "",
    code = "",
  ) {
    actor(
      "Text",
      "Label",
      { text, width, height: size + 12, size, fill, color: "#ffffff" },
      code,
      id,
    );
    put(id, x, y, {}, true);
  }
  return { game, level, actor, put, label };
}
