import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { loadMicroPython } from "@micropython/micropython-webassembly-pyscript";
import { catalogue } from "../src/python/catalogue.ts";

test("sheet methods have a unique owner, a working signature and a compilable example", async () => {
  const mp = await loadMicroPython({ heapsize: 4194304 });
  mp.runPython(readFileSync("src/python/events.py", "utf8"));
  const keys = new Set();
  for (const entry of catalogue) {
    const key = entry.owner + "." + entry.name;
    assert.ok(!keys.has(key), key);
    keys.add(key);
    assert.ok(entry.tip && entry.example.startsWith(entry.name + "("), key);
    const root =
      entry.owner === "global" ? "" : entry.owner === "controls" ? "Controls." : "Receiver.";
    if (entry.name !== "broadcast_message") mp.runPython(root + entry.name);
    mp.runPython(
      "compile(" + JSON.stringify((root ? "self." : "") + entry.example) + ', "example", "exec")',
    );
  }
});

test("every library suggestion runs in the shipped MicroPython", async () => {
  const { builtins, library, values } = await import("../src/python/modules.ts");
  const mp = await loadMicroPython({ heapsize: 4194304 });
  mp.runPython("import math, random");
  for (const [root, entries] of Object.entries({ ...values, ...library, builtins })) {
    for (const [name, , args] of entries) {
      const prefix =
        { list: '["key", "star"].', dictionary: '{"keys": 3}.', text: '"ab".', builtins: "" }[
          root
        ] ?? root + ".";
      const source = prefix + name + (["tau", "pi"].includes(name) ? "" : "(" + args + ")");
      assert.doesNotThrow(() => mp.runPython(source), source);
    }
  }
});
