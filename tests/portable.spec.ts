import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { sendPoints, writeScript } from "./code";

test("exported game starts offline with its own script and no editor", async ({
  page,
  context,
}) => {
  await page.goto("/");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await b("Edit Code").click();
  await writeScript(page, sendPoints);
  await b("Close editor").click();
  await b("Files").click();
  const pending = page.waitForEvent("download");
  await b("Save playable game").click();
  const download = await pending;
  expect(download.suggestedFilename()).toMatch(/\.html$/);
  const standalone = await context.newPage();
  await context.setOffline(true);
  await standalone.setContent(await readFile(await download.path(), "utf8"));
  await standalone.getByRole("button", { name: "Play game" }).click();
  await expect(standalone.locator(".playerBar strong")).toHaveText("Title screen");
  const canvas = standalone.locator(".view canvas");
  const bounds = await canvas.boundingBox();
  if (!bounds) throw Error("Missing standalone game");
  await canvas.click({ position: { x: bounds.width / 2, y: (bounds.height * 125) / 216 } });
  await expect(standalone.locator(".hud")).toContainText("★ 4", { timeout: 10000 });
  await expect(standalone.locator(".editor")).toHaveCount(0);
});

test("installed app reloads and runs Python offline", { tag: ["@smoke"] }, async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "Playwright service worker control requires Chromium");
  await page.goto("/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  // The local preview serves /index.html directly. On Pages it redirects,
  // so verify that we actually cached the canonical URL used for navigation.
  expect(await page.evaluate(async () => (await caches.match("/"))?.redirected)).toBe(false);
  await context.setOffline(true);
  await page.reload();
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await b("Edit Code").click();
  await writeScript(page, "def on_start(self):\n    game.stars += 10");
  await b("Play level").click();
  await expect(page.locator(".hud")).toContainText("★ 10", { timeout: 10000 });
  await b("Stop").click();
  await page.goto("/?starter=sudoku");
  await expect(page.locator(".gameTitle b")).toHaveText("Mini Sudoku");
  await page.goto("/?starter=outpost");
  await expect(page.locator(".gameTitle b")).toHaveText("Outpost Dash");
  await expect(page.locator(".gameTitle small")).toHaveText("Saved in this browser");
  await page.reload();
  await expect(page.locator(".gameTitle b")).toHaveText("Outpost Dash");
});

test("local file sync preserves a conflicting external edit", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "File System Access pickers are Chromium-only");
  // Substitute a browser-private file for the native OS picker. Exercise
  // actual handles, IndexedDB persistence, writable streams and conflicts.
  await page.addInitScript(() => {
    Object.defineProperty(window, "showSaveFilePicker", {
      value: async () => {
        const dir = await navigator.storage.getDirectory();
        return dir.getFileHandle("test.gamestudio", { create: true });
      },
    });
  });
  await page.goto("/");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await b("Files").click();
  await b("Link new file").click();
  await expect(page.getByText(/Linked to test/)).toBeVisible();
  await b("Close").click();
  const size = () =>
    page.evaluate(async () => {
      const dir = await navigator.storage.getDirectory();
      return (await (await dir.getFileHandle("test.gamestudio")).getFile()).size;
    });
  const first = await size();
  await b("Game properties").click();
  await b("New level").click();
  await expect.poll(size).toBeGreaterThan(first);
  await page.evaluate(async () => {
    const dir = await navigator.storage.getDirectory();
    const writable = await (await dir.getFileHandle("test.gamestudio")).createWritable();
    await writable.write("external");
    await writable.close();
  });
  await b("Game properties").click();
  await b("New level").click();
  await expect(page.getByRole("alert")).toContainText("changed outside");
  expect(await size()).toBe(8);
});

test("Files shares an editable ZIP on request and imports its Python into a new project", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "canShare", {
      value: ({ files }: ShareData) => files?.[0]?.type === "application/zip",
    });
    Object.defineProperty(navigator, "share", {
      value: async ({ files }: ShareData) => {
        const file = files?.[0];
        if (file) Object.assign(window, { sharedBackup: file });
      },
    });
  });
  await page.goto("/");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await b("Edit Code").click();
  await writeScript(page, sendPoints);
  await b("Close editor").click();
  await b("Files").click();
  await expect(page.locator(".backupHelp")).toContainText("iCloud Drive");
  expect(await page.evaluate(() => "sharedBackup" in window)).toBe(false);
  await b("Save to Files").click();
  const name = await page.getByLabel("Open project file").evaluate((input: HTMLInputElement) => {
    const data = new DataTransfer();
    const file = (window as Window & { sharedBackup?: File }).sharedBackup;
    if (!file) throw Error("No backup");
    data.items.add(file);
    input.files = data.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
    return file.name;
  });
  expect(name).toBe("Cozy Cats.gamestudio.zip");
  await expect(page.locator(".gameTitle")).toContainText("Cozy Cats copy");
  await expect(page.locator(".player")).toHaveCount(0);
  await b("Play level").click();
  await expect(page.locator(".hud")).toContainText("★ 4", { timeout: 10000 });
});

test("a failed local save can be backed up before switching projects", { tag: ["@stack"] }, async ({
  page,
}) => {
  await page.addInitScript(() => {
    const open = IDBFactory.prototype.open;
    IDBFactory.prototype.open = function (name, version) {
      if (name === "studio-projects")
        throw new DOMException("Storage unavailable", "QuotaExceededError");
      return open.call(this, name, version);
    };
  });
  await page.goto("/");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await expect(page.locator(".gameTitle small")).toHaveText("Unsaved");
  await b("Object").click();
  await b("Library").click();
  await b("Cat").click();
  await page.locator("[data-stage]").click({ position: { x: 80, y: 90 } });
  await expect(page.locator(".gameTitle small")).toHaveText("Unsaved");
  await b("Files").click();
  const prompt = page.waitForEvent("dialog");
  const switching = b("Cozy Cats").click();
  const confirm = await prompt;
  expect(confirm.message()).toContain("unsaved");
  await confirm.dismiss();
  await switching;
  await expect(page.getByRole("dialog")).toBeVisible();
  const pending = page.waitForEvent("download");
  await b("Back up project").click();
  const download = await pending;
  // WebKit changes spaces to underscores when suggesting a filename.
  expect(download.suggestedFilename()).toMatch(/^My[ _]game\.gamestudio$/);
  const manifest = unzipSync(await readFile(await download.path()))["game.json"];
  if (!manifest) throw Error("Missing game.json");
  const project = JSON.parse(strFromU8(manifest));
  expect(project.name).toBe("My game");
  expect(project.levels[0].items[0].object).toBe("Cat");
});

test("legacy level music is ignored and omitted on the next export", async ({ page }) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/");
  const backup = async () => {
    await b("Files").click();
    const pending = page.waitForEvent("download");
    await b("Back up project").click();
    const files = unzipSync(await readFile(await (await pending).path()));
    if (!files["game.json"]) throw Error("Missing game.json");
    return { files, game: JSON.parse(strFromU8(files["game.json"])) };
  };
  const { files, game } = await backup();
  game.levels.push(game.levels.shift()); // An old project with the title screen last.
  game.levels[0].music = true;
  game.levels[0].props.magic = 7;
  files["game.json"] = strToU8(JSON.stringify(game));
  await page.getByLabel("Open project file").setInputFiles({
    name: "legacy.gamestudio",
    mimeType: "application/zip",
    buffer: Buffer.from(zipSync(files, { level: 0 })),
  });
  await expect(page.locator(".gameTitle")).toContainText("Cozy Cats copy");
  const { game: migrated } = await backup();
  expect(migrated.levels[0].name).toBe("Title screen");
  const saved = migrated.levels[1];
  expect(saved.props.magic).toBe(7);
  expect(saved).not.toHaveProperty("music");
});

test("a missing entry script offers a safe retry on the same project URL", async ({ page }) => {
  await page.route(
    /\/(?:assets\/index-[\w-]+\.js|src\/main\.tsx)$/,
    (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<html></html>" }),
    { times: 1 },
  );
  await page.goto("/?starter=outpost");
  const retry = page.getByRole("button", { name: "Try again", exact: true });
  await expect(retry).toBeVisible({ timeout: 9000 });
  await retry.click();
  await expect(page.locator(".scopeHead strong")).toHaveText("Outpost Dash");
  await expect(retry).toHaveCount(0);
});
