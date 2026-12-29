import { readFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { writeScript } from "./code";

function manifest(files: Record<string, Uint8Array>, key = "game.json") {
  const entry = files[key];
  if (!entry) throw Error("Missing manifest");
  return JSON.parse(strFromU8(entry));
}

function studio(page: Page) {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const press = (name: string) => button(name).click();
  const saved = () => expect(page.locator(".gameTitle small")).toHaveText("Saved in this browser");
  const read = async (name: string) => {
    const pending = page.waitForEvent("download");
    await press(name);
    return unzipSync(await readFile(await (await pending).path()));
  };
  const load = (files: Record<string, Uint8Array>) =>
    page.getByLabel("Open project file").setInputFiles({
      name: "games.gamestudio.zip",
      mimeType: "application/zip",
      buffer: Buffer.from(zipSync(files, { level: 0 })),
    });
  return { button, press, saved, read, load };
}
async function stored(page: Page, action: "read" | "future" | "clear" = "read") {
  return page.evaluate(async (action) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("studio-projects");
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
    });
    try {
      const tx = db.transaction(["projects", "prefs"], "readwrite");
      const object = tx.objectStore("projects");
      const result = await new Promise<{ stamp: number; version: number; id: string }>(
        (resolve, reject) => {
          const req = object.getAll();
          req.onerror = () => reject(req.error);
          req.onsuccess = () => {
            const first = req.result[0];
            if (action === "clear") {
              object.clear();
              tx.objectStore("prefs").clear();
            }
            if (action === "future") {
              first.game.version = 200;
              object.put(first, first.game.id);
            }
            tx.oncomplete = () =>
              resolve({ id: first.game.id, version: first.game.version, stamp: first.stamp });
            tx.onabort = () => reject(tx.error);
          };
        },
      );
      return result;
    } finally {
      db.close();
    }
  }, action);
}
test("opening leaves the original revision alone, incompatible upgrades cannot overwrite it", {
  tag: ["@stack"],
}, async ({ page }) => {
  const { press, saved } = studio(page);
  await page.goto("/");
  await saved();
  const before = await stored(page);
  await page.reload();
  await saved();
  expect(await stored(page)).toEqual(before);
  const future = await stored(page, "future");
  await page.reload();
  await expect(page.getByRole("alert")).toContainText("newer Game Studio");
  await expect(page.locator(".gameTitle small")).toHaveText("Unsaved");
  expect(await stored(page)).toEqual(future);
  await press("New level");
  await press("Undo");
  await press("Redo");
  await expect(page.locator(".gameTitle small")).toHaveText("Unsaved");
  await expect(page.getByRole("alert")).toContainText("newer Game Studio");
  await page.reload();
  await expect(page.getByRole("alert")).toContainText("newer Game Studio");
  expect(await stored(page)).toEqual(future);
  await press("Files");
  await expect(page.locator(".savedList")).toContainText("Cozy Cats");
});

test("the first edit after reopening checkpoints the original even with recent history", async ({
  page,
}) => {
  const { press, saved } = studio(page);
  await page.goto("/?starter=outpost");
  await saved();
  await press("New level");
  await saved();
  await page.reload();
  await saved();
  await press("New level");
  await saved();
  await press("Files");
  const restore = page.getByRole("button", { name: /Restore copy/ });
  await expect(restore).toHaveCount(2);
  await restore.first().click();
  await expect(page.locator(".gameTitle b")).toHaveText("Outpost Dash copy");
  await saved();
  await expect(studio(page).button("Open level Level 2")).toBeVisible();
  await expect(studio(page).button("Open level Level 3")).toHaveCount(0);
  await press("Files");
  await page.locator(".savedList .fileRow:not([aria-current])").click();
  await expect(studio(page).button("Open level Level 3")).toBeVisible();
});

test("additional level, type and instance fields survive an edit and a second export", async ({
  page,
}) => {
  const { press, saved, read, load } = studio(page);
  await page.goto("/?starter=outpost");
  await saved();
  await press("Files");
  const files = await read("Back up project");
  const game = manifest(files);
  game.authorNote = "hello";
  game.levels[0].weather = { clouds: [3, 6], wind: "E" };
  game.objects.SecurityBot.wheels = 2;
  game.levels[0].items[0].material = "wood";
  files["game.json"] = strToU8(JSON.stringify(game));
  await load(files);
  await expect(page.locator(".gameTitle")).toContainText("Outpost Dash copy");
  await press("New level");
  await saved();
  await page.reload();
  await saved();
  await press("Files");
  const result = manifest(await read("Back up project"));
  expect(result.authorNote).toBe("hello");
  expect(result.levels[0].weather).toEqual(game.levels[0].weather);
  expect(result.objects.SecurityBot.wheels).toBe(2);
  expect(result.levels[0].items[0].material).toBe("wood");
  expect(result.levels).toHaveLength(2);
});

test(
  "one backup transfers multiple editable games to an independent browser without replacing anything",
  { tag: ["@stack"] },
  async ({ page, browser, baseURL }, info) => {
    const { press, saved, read } = studio(page);
    await page.goto("/");
    await saved();
    await press("Files");
    await press("Outpost Dash");
    await press("Edit Code");
    const script = 'def on_start(self):\n    show_message("Recovered")';
    await writeScript(page, script);
    await press("Close editor");
    await saved();
    await press("Files");
    const files = await read("Back up all games");
    await page.screenshot({ path: info.outputPath("files.png") });
    const dest = await browser.newPage({ baseURL });
    try {
      const next = studio(dest);
      await dest.goto("/?starter=sudoku");
      await next.saved();
      await next.press("Files");
      const data = manifest(files, "games.json");
      expect(data.games).toHaveLength(2);
      data.games[1].version = 99;
      await next.load({ "games.json": strToU8(JSON.stringify(data)) });
      await expect(dest.getByRole("alert")).toContainText("newer Game Studio");
      await next.press("Close");
      await dest.reload();
      await next.saved();
      await next.press("Files");
      await expect(dest.locator(".savedList .fileRow")).toHaveCount(1);
      dest.once("dialog", (d) => d.accept());
      await next.load(files);
      await expect(dest.locator(".gameTitle b")).toHaveText("Outpost Dash copy");
      await next.saved();
      await next.press("Edit Code");
      await expect(dest.locator(".cm-content")).toContainText("Recovered");
      await next.press("Play level");
      await expect(dest.locator(".gameMessage")).toHaveText("Recovered", { timeout: 10000 });
      await next.press("Stop");
      await next.press("Files");
      await expect(dest.locator(".savedList .fileRow")).toHaveCount(3);
      await expect(dest.locator(".savedList")).toContainText("Mini Sudoku");
      await expect(dest.locator(".savedList")).toContainText("Cozy Cats copy");
    } finally {
      await dest.close();
    }
  },
);

test("an unavailable private directory leaves browser saves and portable backups available", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator.storage, "getDirectory", {
      value: async () => {
        throw new DOMException("Temporary session", "UnknownError");
      },
    });
  });
  const { press, saved, button, read } = studio(page);
  await page.goto("/");
  await saved();
  await press("Files");
  await expect(page.getByRole("dialog")).toContainText("Extra recovery files are unavailable");
  await expect(button("Find recovery copies")).toHaveCount(0);
  expect(manifest(await read("Back up all games"), "games.json").games[0].name).toBe("Cozy Cats");
});

test("private recovery files can restore a missing browser project offline", async ({
  page: regularPage,
  context: regularContext,
  browserName,
  playwright,
  baseURL,
}) => {
  // Temporary WebKit sessions cannot open private files. Test a real
  // persistent profile, like a regular Safari session, in a fresh directory.
  const persistent =
    browserName === "webkit"
      ? await playwright.webkit.launchPersistentContext("", {
          baseURL,
          hasTouch: true,
          isMobile: true,
          viewport: { width: 1024, height: 768 },
        })
      : undefined;
  try {
    const context = persistent ?? regularContext;
    const page = persistent ? await persistent.newPage() : regularPage;
    const { press, saved } = studio(page);
    await page.goto("/?starter=outpost");
    await saved();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await press("New level");
    await saved();
    await expect
      .poll(
        () =>
          page.evaluate(async () => {
            try {
              const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle(
                "studio-recovery",
              );
              for await (const entry of dir.values()) {
                if (
                  entry.kind === "file" &&
                  JSON.parse(await (await entry.getFile()).text()).levels.length === 2
                )
                  return true;
              }
            } catch {
              return false;
            }
            return false;
          }),
        { timeout: 12000 },
      )
      .toBeTruthy();
    await stored(page, "clear");
    await context.setOffline(true);
    await page.reload();
    await saved();
    await press("Files");
    await press("Find recovery copies");
    await page
      .getByRole("button", { name: /Recover Outpost Dash/ })
      .first()
      .click();
    await expect(page.locator(".gameTitle b")).toHaveText("Outpost Dash copy");
    await expect(page.getByRole("button", { name: "Open level Level 2" })).toBeVisible();
  } finally {
    await persistent?.close();
  }
});

test("two tabs keep conflicting changes separate and preserve the first save", {
  tag: ["@stack"],
}, async ({ page, context }) => {
  const first = studio(page);
  await page.goto("/");
  await first.saved();
  const other = await context.newPage();
  const second = studio(other);
  await other.goto("/");
  await second.saved();
  await first.press("New level");
  await first.saved();
  const name = other.getByLabel("Name", { exact: true });
  await name.fill("My own cats");
  await name.press("Enter");
  await expect(other.getByRole("alert")).toContainText("Another tab");
  await second.press("Files");
  await second.press("Duplicate game");
  await second.saved();
  await second.press("Files");
  await expect(other.locator(".savedList")).toContainText("My own cats copy");
  await expect(other.locator(".savedList")).toContainText("Cozy Cats");
  await first.press("Game properties");
  await expect(first.button("Open level Level 6")).toBeVisible();
});

test("a linked file can resume after permission loss without overwriting external edits", async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "Requires the File System Access API");
  await page.addInitScript(() => {
    Object.defineProperty(window, "showSaveFilePicker", {
      value: async () => {
        const dir = await navigator.storage.getDirectory();
        return dir.getFileHandle("test.gamestudio", { create: true });
      },
    });
    Object.defineProperty(FileSystemHandle.prototype, "queryPermission", {
      value: async () => (localStorage.getItem("pause") ? "denied" : "granted"),
    });
    Object.defineProperty(FileSystemHandle.prototype, "requestPermission", {
      value: async () => {
        localStorage.removeItem("pause");
        return "granted";
      },
    });
  });
  const { press, saved } = studio(page);
  await page.goto("/");
  await saved();
  await press("Files");
  await press("Link new file");
  await expect(page.getByText(/Linked to test/)).toBeVisible();
  await press("Close");
  const size = () =>
    page.evaluate(async () => {
      const dir = await navigator.storage.getDirectory();
      return (await (await dir.getFileHandle("test.gamestudio")).getFile()).size;
    });
  const original = await size();
  await page.evaluate(() => localStorage.setItem("pause", "true"));
  await press("New level");
  await saved();
  await expect(page.getByRole("alert")).toContainText("Resume sync");
  expect(await size()).toBe(original);
  await page.reload();
  await saved();
  await press("Files");
  await press("Resume sync");
  await expect(page.getByRole("dialog")).toContainText("File updated");
  expect(await size()).toBeGreaterThan(original);
  await press("Close");
  await expect(page.getByRole("alert")).toHaveCount(0);
  // Replace the linked file with a different file of the exact same size.
  // Simulate a sync tool retaining the original modification time.
  await page.evaluate(async () => {
    const dir = await navigator.storage.getDirectory();
    const handle = await dir.getFileHandle("test.gamestudio");
    const time = (await handle.getFile()).lastModified;
    const bytes = new Uint8Array((await handle.getFile()).size).fill(9);
    const writer = await handle.createWritable();
    await writer.write(bytes);
    await writer.close();
    const getFile = FileSystemFileHandle.prototype.getFile;
    FileSystemFileHandle.prototype.getFile = async function () {
      const file = await getFile.call(this);
      return this.name === handle.name ? new File([file], file.name, { lastModified: time }) : file;
    };
  });
  await press("Game properties");
  await press("New level");
  await expect(page.getByRole("alert")).toContainText("changed outside");
  await saved();
  const external = await page.evaluate(async () => {
    const dir = await navigator.storage.getDirectory();
    const handle = await dir.getFileHandle("test.gamestudio");
    return new Uint8Array(await (await handle.getFile()).arrayBuffer()).every((x) => x === 9);
  });
  expect(external).toBeTruthy();
});

test("Files retries a failed database open without losing the original", async ({ page }) => {
  const { press, saved } = studio(page);
  await page.goto("/");
  await saved();
  await page.addInitScript(() => {
    const real = IDBFactory.prototype.open;
    IDBFactory.prototype.open = function (name, version) {
      if (name !== "studio-projects") return real.call(this, name, version);
      IDBFactory.prototype.open = real;
      throw Error("Temporary storage failure");
    };
  });
  await page.reload();
  await expect(page.getByRole("alert")).toContainText("local saves");
  await press("Files");
  await expect(page.locator(".savedList")).toContainText("Cozy Cats");
});
test("a stale Files list cannot report an old revision as saved", async ({ page, context }) => {
  const first = studio(page);
  await page.goto("/");
  await first.saved();
  const other = await context.newPage();
  await other.goto("/");
  await studio(other).saved();
  await first.press("Files");
  await expect(page.locator(".savedList .fileRow")).toHaveCount(1);
  await studio(other).press("New level");
  await studio(other).saved();
  await page.locator(".savedList .fileRow").click();
  await expect(page.getByRole("alert")).toContainText("Another tab");
  await expect(page.locator(".gameTitle small")).toHaveText("Unsaved");
});
test("an imported free tile must have a matching position and retain its order", async ({
  page,
}) => {
  const { press, saved, read, load } = studio(page);
  await page.goto("/");
  await saved();
  await press("Files");
  const files = await read("Back up project");
  const game = manifest(files);
  const level = game.levels[0];
  const key = "3000000000012";
  level.ground[key] = "Rock";
  files["game.json"] = strToU8(JSON.stringify(game));
  await load(files);
  await expect(page.getByRole("alert")).toContainText("safe");
  level.freeTiles = { [key]: { x: 32, y: 40, width: 16 } };
  files["game.json"] = strToU8(JSON.stringify(game));
  await load(files);
  await expect(page.locator(".gameTitle b")).toContainText("Cozy Cats copy");
  await saved();
  await press("Files");
  expect(manifest(await read("Back up project")).levels[0].paintSerial).toBeGreaterThanOrEqual(12);
});
