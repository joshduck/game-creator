import { openDB as connect } from "idb";
import { current } from "./design";
export const openDB: typeof connect = (name, ...args) => {
  if (!current) throw Error("Choose a Quick add demo first.");
  return connect("quick-add-v1-" + current.id + "-" + name, ...args);
};
