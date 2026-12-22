import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("exported game starts offline with its own script and no editor", async ({
  page,
  context,
}) => {
  await page.goto("/");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await b("Python").click();
  await page.getByLabel("Try a recipe").selectOption("3");
  await b("Close code").click();
  await b("Files").click();
  const pending = page.waitForEvent("download");
  await b("Export game").click();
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

test("installed app reloads and runs Python offline", async ({ page, context, browserName }) => {
  test.skip(browserName !== "chromium", "Playwright service worker control requires Chromium");
  await page.goto("/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await b("Python").click();
  await page.getByLabel("Try a recipe").selectOption("0");
  await b("Run").click();
  await expect(page.locator(".hud")).toContainText("★ 10", { timeout: 10000 });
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
  await b("Levels").click();
  await b("New level").click();
  await expect.poll(size).toBeGreaterThan(first);
  await page.evaluate(async () => {
    const dir = await navigator.storage.getDirectory();
    const writable = await (await dir.getFileHandle("test.gamestudio")).createWritable();
    await writable.write("external");
    await writable.close();
  });
  await b("New level").click();
  await expect(page.getByRole("alert")).toContainText("changed outside");
  expect(await size()).toBe(8);
});
