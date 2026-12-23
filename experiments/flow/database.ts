import { openDB as connect } from "idb";

export const openDB: typeof connect = (name, ...args) =>
  connect("game-properties-v1-" + name, ...args);
