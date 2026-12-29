import { Files } from "../editor/Files";
import { ObjectLibrary } from "../editor/ObjectLibrary";
import { Player } from "../runtime/Player";
import { useStudio } from "./model";
export function ProjectDialogs() {
  const c = useStudio(),
    { modal, open } = c;
  const close = () => {
    c.nextBatch("single");
    open(undefined);
  };
  if (c.playing)
    return (
      <Player
        game={c.game}
        start={c.playing}
        close={(result, log) => {
          c.play("");
          c.record(result);
          if (log) c.view("Log");
        }}
        fix={c.code}
      />
    );
  if (!modal) return null;
  if (modal === "files")
    return (
      <Files
        rename={(name) =>
          c.edit((g) => {
            g.name = name;
          })
        }
        clearSyncWarning={c.project.clearSyncWarning}
        game={c.game}
        unsaved={c.dirty || c.project.status === "Unsaved"}
        close={close}
        open={(r) => {
          c.project.open(r);
          c.opened();
        }}
      />
    );
  if (modal === "library")
    return (
      <ObjectLibrary
        perspective={c.diamondTiles ? "Isometric" : undefined}
        objects={Object.values(c.game.objects)}
        inGame={c.inGame}
        choose={c.addToLibrary}
        close={close}
      />
    );
  return null;
}
