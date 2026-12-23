import { openDB as connect } from "idb";

// Both menus operate on the same experiment project, independent of the editor and older labs.
export const openDB: typeof connect = (name, ...args) => connect("tool-shelf-v1-" + name, ...args);
