import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { strToU8, zipSync } from "fflate";
import { assemble, editionNumber, packEditor } from "./editions.mjs";

test("publishing a newer edition retains the old files, links and offline workers", (t) => {
  const root = mkdtempSync(join(tmpdir(), "editions-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  function pack(version) {
    const site = join(root, version);
    for (const dir of ["assets", "bin", "ux6"]) mkdirSync(join(site, dir), { recursive: true });
    for (const path of [
      "index.html",
      "sw.js",
      "assets/app.js",
      "bin/player.txt",
      "manifest.webmanifest",
      "ux6/index.html",
    ])
      writeFileSync(join(site, path), version);
    return { version, bytes: packEditor(site) };
  }
  const first = pack("v1");
  const second = pack("v2");
  assert.deepEqual(first, pack("v1"));
  const old = assemble(join(root, "first"), "v1", [first]);
  const site = join(root, "second");
  const next = assemble(site, "v2", [first, second], old);
  assert.deepEqual(next[0], old[0]);
  for (const path of ["index.html", "sw.js", "bin/player.txt", "assets/app.js"]) {
    assert.equal(readFileSync(join(site, path), "utf8"), "v1");
    assert.equal(readFileSync(join(site, "v1", path), "utf8"), "v1");
    assert.equal(readFileSync(join(site, "v2", path), "utf8"), "v2");
  }
  assert.equal(existsSync(join(site, "v1", "ux6")), false);
  assert.throws(() => assemble(join(root, "missing"), "v1", [first], next), /remove/);
  assert.throws(() => assemble(join(root, "gap"), "v2", [second, first]), /out-of-order/);
  assert.throws(
    () => assemble(join(root, "swap"), "v1", [{ ...first, bytes: second.bytes }], old),
    /replace/,
  );
});
test("reject unsafe version names, paths, workers and incomplete archives", () => {
  for (const name of ["v0", "v01", "v1/../v2", "v2.x", "dev", "latest", ""])
    assert.throws(() => editionNumber(name));
  for (const path of ["../index.html", "_worker.js", "functions/test.js", "index.html"]) {
    const bytes = zipSync({ [path]: strToU8("x") });
    assert.throws(
      () => assemble("unused", "v1", [{ version: "v1", bytes }]),
      /Unexpected archive entry|Missing/,
    );
  }
});
