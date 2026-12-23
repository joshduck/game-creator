import { openDB as connect } from "idb";
import { active } from "./design";

// Each demo has a separate projects list, history, recent selection and file links.
// Switching demo navigates to a new document so a pending write keeps its original database.
export const openDB: typeof connect = (name, ...args) => {
  if (!active) throw Error("Choose a demo first.");
  return connect(`panel-lab-v1-${active.id}-${name}`, ...args);
};
