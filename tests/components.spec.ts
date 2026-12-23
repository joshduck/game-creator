import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";

test("press and release controls, set a timer, inspect the log and fix a failing line", async ({
  page,
  isMobile,
}) => {
  await page.goto("/?classic=1");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await b("Game").click();
  await b("Python").click();
  const script = page.locator(".cm-content");
  await script.click();
  await page.keyboard.insertText(
    'def on_key_press(self, key):\n    if key == "action":\n        game.stars += 2\n        self.after(0.2, "timer")\n\ndef on_key_release(self, key):\n    game.stars += 1\n\ndef on_message(self, message, value):\n    game.stars += 4\n    log("Timer fired")',
  );
  await b("Run").click();
  await expect(b("action")).toBeVisible();
  if (isMobile) await b("action").tap();
  else await page.keyboard.press("z");
  await expect(page.locator(".hud")).toContainText("★ 7");
  await b("What happened?").click();
  await expect(page.locator(".historyPanel ol")).toContainText("Timer fired");
  await expect(page.locator(".historyPanel ol")).toContainText("on_key_press(action)");
  await b("Stop").click();
  await script.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText("def on_start(self):\n    missing_name()");
  await b("Run").click();
  await b("Fix line 2").click();
  await expect(page.locator(".codeHint")).toContainText("line 2");
  await expect(script).toContainText("missing_name");
});

test("visual setup supplies per-copy values to Python without inserting setup code", async ({
  page,
}) => {
  await page.goto("/?classic=1");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await b("Mushroom").click();
  const add = page.getByLabel("Add behavior");
  await add.selectOption("Patrol");
  await add.selectOption("Hazard");
  const range = page.getByLabel("range", { exact: true });
  await range.fill("12");
  await range.press("Enter");
  await b("Remove Hazard").click();
  await b("Python").click();
  const script = page.locator(".cm-content");
  await expect(script).not.toContainText("_behavior");
  await script.click();
  await page.keyboard.insertText("def on_start(self):\n    game.stars += self.range");
  await b("Run").click();
  await expect(page.locator(".hud")).toContainText("★ 12");
  await b("Stop").click();
  await expect(b("Remove Patrol")).toBeVisible();
  await expect(b("Remove Hazard")).toHaveCount(0);
});

test("old sample behaviours move to the inspector while custom Python still runs", async ({
  page,
}) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/?classic=1&starter=outpost");
  await b("Files").click();
  const pending = page.waitForEvent("download");
  await b("Export project").click();
  const files = unzipSync(await readFile(await (await pending).path()));
  const game = JSON.parse(strFromU8(files["game.json"]!));
  delete game.scriptVersion;
  delete game.propertySettings;
  delete game.objects.Vanguard.propertySettings;
  game.rules = {
    damage: { property: "energy", icon: "HP" },
    reward: { property: "cells", icon: "⚡" },
  };
  const bot = game.objects.SecurityBot;
  bot.behavior = "Still";
  bot.props = {};
  delete bot.effects;
  game.objects.BouncingPad.contact = "Script";
  files["game.json"] = strToU8(JSON.stringify(game));
  files["scripts/SecurityBot.py"] = strToU8(
    'def on_start():\n    self.add_behavior("Patrol", speed=26, range=23)\n    self.add_behavior("Hazard")\n    self.add_behavior("Stomp")',
  );
  files["scripts/BouncingPad.py"] = strToU8(
    'def on_collision(other):\n    if other is player:\n        self.run_behavior("Bounce")',
  );
  const custom =
    'def on_start():\n    self.add_behavior("Patrol", speed=10, range=12)\n    log("kept patrol", self.range)\n    game.cells = self.range';
  files["scripts/PowerCell.py"] = strToU8(custom);
  await page.getByLabel("Import project").setInputFiles({
    name: "old.gamestudio",
    mimeType: "application/zip",
    buffer: Buffer.from(zipSync(files, { level: 0 })),
  });
  await expect(page.locator(".projectName")).toContainText("Outpost Dash copy");
  await b("Security Bot").click();
  await expect(b("Remove Patrol")).toBeVisible();
  await expect(page.getByLabel("speed", { exact: true })).toHaveValue("26");
  await b("Bouncing Pad").click();
  await expect(page.getByLabel("On contact")).toHaveCount(0);
  await expect(b("Remove Bounce")).toBeVisible();
  await b("Power Cell").click();
  await b("Open Python").click();
  await expect(page.locator(".cm-content")).toContainText("self.add_behavior");
  await b("Run").click();
  await expect(page.locator(".hud")).toContainText("⚡ 12", { timeout: 10000 });
  await b("What happened?").click();
  await b("Stop & open log").click();
  await expect(page.locator(".runLog")).toContainText("kept patrol 12");
});
