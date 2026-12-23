import { openDB as connect } from "idb";
import { current } from "./design";

// The map experiments, the earlier labs and the editor must never share saves.
export const openDB: typeof connect = (name, ...args) => {
  if (!current) throw Error("Choose a map demo first.");
  return connect("map-lab-v1-" + current.id + "-" + name, ...args);
};
