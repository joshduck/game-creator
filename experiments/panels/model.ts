import {
  type Panel,
  type Project,
  useWorkspace as usePanelWorkspace,
  useStudio,
} from "../../src/workspace/model";
import { type Demo, island } from "./design";

export {
  type Batch,
  blank,
  Context,
  type Mode,
  type Panel,
  type Project,
  panels,
  player,
  type Shape,
  type Workspace,
} from "../../src/workspace/model";
export function useWorkspace(demo: Demo, project: Project, initialPanel?: Panel) {
  return usePanelWorkspace(project, initialPanel, demo);
}
export function useLab() {
  const c = useStudio();
  return {
    ...c,
    demo: c.layout as Demo,
    resetProject() {
      c.project.open({ game: island(), stamp: 0 });
      c.opened();
    },
  };
}
