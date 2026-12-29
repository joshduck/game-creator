import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { strToU8, zipSync } from "fflate";
import { archiveTag, assemble, editionNumber, packEditor } from "./editions.mjs";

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
test("candidates stay pinned separately from the final editions", (t) => {
  const root = mkdtempSync(join(tmpdir(), "candidates-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const pack = (version) => ({
    version,
    bytes: zipSync(
      Object.fromEntries(
        ["index.html", "sw.js", "manifest.webmanifest", "bin/player.txt"].map((path) => [
          path,
          strToU8(version),
        ]),
      ),
    ),
  });
  const first = pack("rc1");
  const second = pack("rc2");
  const old = assemble(join(root, "old"), "rc1", [first]);
  const site = join(root, "new");
  assemble(site, "rc2", [first, second], old);
  assert.equal(readFileSync(join(site, "rc1/sw.js"), "utf8"), "rc1");
  assert.equal(readFileSync(join(site, "rc2/sw.js"), "utf8"), "rc2");
  const live = JSON.parse(readFileSync(join(site, "editions.json"), "utf8"));
  const updated = { version: "rc2", bytes: pack("updated").bytes };
  const builds = [first, updated];
  const refresh = (digest) => assemble(join(root, "refresh" + digest), "rc2", builds, live, digest);
  assert.throws(() => refresh(""), /replace/);
  assert.throws(() => refresh(live[0].sha256), /matching/);
  assert.throws(
    () =>
      assemble(
        join(root, "bad"),
        "rc2",
        [{ ...updated, version: "rc1" }, updated],
        live,
        live[1].sha256,
      ),
    /replace/,
  );
  assert.throws(
    () =>
      assemble(
        join(root, "final"),
        "v1",
        [pack("v1")],
        [{ ...live[0], version: "v1" }],
        live[0].sha256,
      ),
    /matching/,
  );
  const revised = refresh(live[1].sha256);
  assert.deepEqual(revised[0], live[0]);
  assert.notEqual(revised[1].sha256, live[1].sha256);
  const tag = "studio-rc2-" + revised[1].sha256;
  assert.equal(archiveTag("rc2", revised[1].sha256, new Set([tag])), tag);
  assert.equal(archiveTag("rc2", live[1].sha256, new Set([tag])), "studio-rc2");
  const future = assemble(join(root, "future"), "rc3", [...builds, pack("rc3")], revised);
  assert.deepEqual(future.slice(0, 2), revised);
  assert.throws(() => assemble(join(root, "mixed"), "rc2", [pack("v1"), second]), /out-of-order/);
  assert.throws(() => assemble(join(root, "final"), "v1", [first]), /out-of-order/);
  assert.throws(
    () => assemble(join(root, "changed"), "rc1", [{ ...first, bytes: second.bytes }], old),
    /replace/,
  );
});

test("reject unsafe version names, paths, workers and incomplete archives", () => {
  for (const name of [
    "rc0",
    "rc01",
    "rc1x",
    "rc1/../v1",
    "v0",
    "v01",
    "v1/../v2",
    "v2.x",
    "dev",
    "latest",
    "",
  ])
    assert.throws(() => editionNumber(name));
  for (const path of ["../index.html", "_worker.js", "functions/test.js", "index.html"]) {
    const bytes = zipSync({ [path]: strToU8("x") });
    assert.throws(
      () => assemble("unused", "v1", [{ version: "v1", bytes }]),
      /Unexpected archive entry|Missing/,
    );
  }
});
