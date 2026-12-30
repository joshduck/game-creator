import { readFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { addEvent, writeScript } from "./code";

const buttons = (page: Page) => (name: string) => page.getByRole("button", { name, exact: true });

test("only relevant workspaces open by touch or shortcut", async ({ page }) => {
  const b = buttons(page);
  await page.goto("/?classic=1");
  await expect(b("Python")).toBeDisabled();
  await expect(b("Pixels")).toBeDisabled();
  await expect(b("Log")).toBeDisabled();
  await b("Cat").click();
  await expect(b("Python")).toBeEnabled();
  await expect(b("Pixels")).toBeEnabled();
  await b("Play").click();
  await expect(page.locator(".hud")).toContainText("Shields 3");
  await b("Stop").click();
  await expect(b("Log")).toBeEnabled();
  await b("Backdrops").click();
  for (const tab of ["Python", "Pixels", "Log"]) await expect(b(tab)).toBeDisabled();
  for (const key of ["2", "3", "4"]) await page.keyboard.press(key);
  await expect(b("Canvas")).toHaveAttribute("aria-pressed", "true");
  await b("Map").click();
  await expect(b("Python")).toBeDisabled();
  await expect(b("Pixels")).toBeEnabled();
  await b("Levels").click();
  await expect(b("Python")).toBeEnabled();
  await expect(b("Pixels")).toBeDisabled();
  await expect(b("Log")).toBeEnabled();
});

test("old message timers still scaffold on_message and source scrolls horizontally", async ({
  page,
}) => {
  const b = buttons(page);
  await page.goto("/?classic=1&starter=sweep");
  await b("Levels").click();
  await b("Python").click();
  const code = page.locator(".cm-content");
  await expect(code).toContainText("on_every(self)");
  await expect(code).not.toContainText("on_drop");
  await writeScript(page, 'def on_start(self):\n    self.every(1, "rain")');
  await addEvent(page, "message");
  await expect(code).toContainText('if message == "rain"');
  await writeScript(
    page,
    'def on_start(self):\n    self.after(1, "rain")\n\ndef on_message(self, message, value):\n    if message == "',
  );
  await page
    .locator(".cm-tooltip-autocomplete .cm-completionLabel")
    .filter({ hasText: /^rain$/ })
    .first()
    .click();
  await expect(code).toContainText('message == "rain"');
  await writeScript(page, 'def on_start(self):\n    show_message("' + "abc".repeat(60) + '")');
  const scroller = page.locator(".cm-editor .cm-scroller");
  await expect.poll(() => scroller.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
  const heights = await code
    .locator(".cm-line")
    .evaluateAll((lines) => lines.map((l) => l.clientHeight));
  expect(heights[0]).toBe(heights[1]);
});

test("messages cannot call an event or a function with a matching name", async ({ page }) => {
  const b = buttons(page);
  await page.goto("/?classic=1&starter=sweep");
  await b("Game").click();
  await b("Python").click();
  await writeScript(
    page,
    `def on_start(self):
    level.broadcast("start")
    self.after(0.1, "drop")

def on_drop(self):
    self.stars += 100

def on_message(self, message, value):
    if message == "start":
        self.stars += 5
    if message == "drop" and value is None:
        play_sound("win")
        show_message(str(self.stars))`,
  );
  await expect(page.locator(".note").first()).toContainText("on_message");
  await b("Run").click();
  await expect(page.locator(".gameMessage")).toHaveText("5", { timeout: 9000 });
  await b("Stop").click();
  await b("Log").click();
  const group = page.locator(".eventGroup").filter({ hasText: "received timer message" });
  await expect(group).toContainText('on_message("drop", None)');
  await expect(group).toContainText("showed “5”");
});

test("older projects keep saved rules, implicit self, named timers and receiver calls", async ({
  page,
}) => {
  const b = buttons(page);
  await page.goto("/?classic=1");
  await b("Files").click();
  const pending = page.waitForEvent("download");
  await b("Back up project").click();
  const files = unzipSync(await readFile(await (await pending).path()));
  const game = JSON.parse(strFromU8(files["game.json"]!));
  game.scriptVersion = 4;
  game.props = { coins: 2 };
  game.propertySettings = { coins: { label: "Coins", change: "reward" } };
  files["game.json"] = strToU8(JSON.stringify(game));
  files["scripts/" + game.id + ".py"] = strToU8(`def on_start():
    self.after(0.1, "drop")

def on_drop():
    self.play_sound("win")
    game.show_message(str(self.coins))`);
  await page.getByLabel("Open project file").setInputFiles({
    name: "old.gamestudio",
    mimeType: "application/zip",
    buffer: Buffer.from(zipSync(files, { level: 0 })),
  });
  await expect(page.locator(".projectName")).toContainText("Cozy Cats copy");
  await b("Play").click();
  await expect(page.locator(".gameMessage")).toHaveText("2", { timeout: 9000 });
  await page.keyboard.down("ArrowRight");
  await expect(page.locator(".hud")).toContainText("Coins 3");
  await page.keyboard.up("ArrowRight");
});
