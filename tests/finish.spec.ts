import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";

test("show_message keeps controls active, finish takes no text and clears a stale tip", async ({
  page,
}) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/?starter=outpost");
  await b("Edit Code").click();
  await page.keyboard.press("ControlOrMeta+Shift+f");
  await expect(page.locator(".reference")).toContainText("finish()");
  await expect(page.locator(".reference")).toContainText("show_message(");
  const editor = page.locator(".cm-content");
  await page.keyboard.press("Escape");
  await page.getByLabel("Add Python event", { exact: true }).selectOption("start");
  await editor.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(
    'def on_start(self):\n    show_message("Ready!")\n\ndef on_key_press(self, key):\n    if key == "action":\n        game.cells += 1\n        game.finish()',
  );
  await b("Play level").click();
  await expect(page.locator(".gameMessage")).toHaveText("Ready!", { timeout: 10000 });
  await expect(page.locator(".overlay")).toHaveCount(0);
  await b("A").click();
  await expect(page.locator(".hud")).toContainText("⚡ 1");
  await expect(page.locator(".overlay").getByRole("button", { name: "Restart" })).toBeVisible();
  await expect(page.locator(".gameMessage, .overlay h2")).toHaveCount(0);
  await expect(page.locator(".historyPanel")).toContainText("ended the game");
  await b("Stop").click();
  await editor.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText('def on_start(self):\n    game.finish("Hi")');

  await expect(page.locator(".note")).toContainText("show_message");
});

test("old projects with finish(text) keep playing without rewriting source", async ({ page }) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await b("Files").click();
  const pending = page.waitForEvent("download");
  await b("Back up project").click();
  const files = unzipSync(await readFile(await (await pending).path()));
  const game = JSON.parse(strFromU8(files["game.json"]!));
  delete game.scriptVersion;
  files["game.json"] = strToU8(JSON.stringify(game));
  files["scripts/" + game.id + ".py"] = strToU8('def on_start():\n    game.finish("Old result")');
  await page.getByLabel("Open project file").setInputFiles({
    name: "old.gamestudio",
    mimeType: "application/zip",
    buffer: Buffer.from(zipSync(files, { level: 0 })),
  });
  await expect(page.locator(".gameTitle")).toContainText("Cozy Cats copy");
  await b("Edit Code").click();
  await expect(page.locator(".cm-content")).toContainText('game.finish("Old result")');
  await b("Play level").click();
  await expect(page.locator(".overlay h2")).toHaveText("Old result", { timeout: 10000 });
});
