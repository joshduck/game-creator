import { expect, type Page, test } from "@playwright/test";
import { pickSheet, writeScript } from "./code";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

test("the sheet links Sudoku broadcasts to Game and Hint", async ({ page }, info) => {
  const b = (name: string) => button(page, name);
  await page.goto("/?starter=sudoku");
  await b("Edit Code").click();
  const owner = page.locator(".sheetOwner");

  await pickSheet(page, "Square");
  await expect(owner).toContainText("2 Python events");
  await expect(owner).toContainText("0 behaviours");
  await expect(page.locator(".scopeHead strong")).toHaveText("Square");
  await expect(page.locator(".codeTools")).toBeHidden();
  await expect(page.locator(".cm-content")).toContainText(
    'broadcast_message("edit", self.slot, self.value)',
  );
  await expect(page.locator(".cm-content")).not.toContainText(".send(");
  await page.locator(".messageLink").filter({ hasText: "Game" }).click();
  await expect(owner).toContainText("Mini Sudoku");
  await expect(page.locator(".cm-activeLine")).toContainText("def on_message");
  await page.screenshot({ path: info.outputPath("sudoku-game.png") });
  await page.locator(".messageLink").filter({ hasText: "“edit” sent by Square" }).first().click();
  await expect(page.locator(".cm-activeLine")).toContainText('broadcast_message("edit"');
  await page.locator(".messageLink").filter({ hasText: "Game" }).click();
  await page.locator(".messageLink").filter({ hasText: "Hint" }).click();
  await expect(owner).toContainText("Hint");
  await expect(page.locator(".cm-content")).toContainText('message == "hint"');
});

test("convert movement and contact rules once and run both", async ({ page }, info) => {
  const b = (name: string) => button(page, name);
  await page.goto("/?starter=outpost");
  await b("Edit Code").click();
  const owner = page.locator(".sheetOwner");
  await pickSheet(page, "SecurityBot");
  await expect(owner).toContainText("3 behaviours");
  await expect(owner).toContainText("0 Python events");
  await owner.click();
  await expect(page.locator(".ownerMenu button").first()).toContainText("0 behaviours");
  await page.screenshot({ path: info.outputPath("sheet-picker.png") });
  await page.keyboard.press("Escape");
  await expect(page.locator(".ownerMenu")).toBeHidden();
  await page.screenshot({ path: info.outputPath("bot-behaviours.png") });
  await b("Edit as Python").first().click();
  await expect(page.locator(".cm-content")).toContainText("self.move_by(self.step, 0)");
  await expect(page.locator(".cm-content")).toContainText("self.step = -self.step");
  await expect(page.locator(".cm-content")).not.toContainText("gravity=");
  const preview = page.locator(".presetPython").last();
  await expect(preview).toHaveCSS("background-color", "rgb(239, 249, 246)");
  await expect(page.locator(".cm-editor")).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await page
    .locator(".presetHeader")
    .last()
    .evaluate((el) => el.scrollIntoView());
  await page.screenshot({ path: info.outputPath("behaviour-and-python.png") });
  await b("Edit as Python").first().click();
  await b("Edit as Python").click();
  await expect(page.locator(".cm-content")).toContainText("player.energy -= 1");
  await expect(b("Edit as Python")).toHaveCount(0);
  await expect(preview).toHaveCount(0);
  await b("Undo").click();
  await expect(b("Edit as Python")).toHaveCount(1);
  await b("Redo").click();
  await expect(owner).toContainText("4 Python events");
  await expect(owner).toContainText("0 behaviours");
  await page.screenshot({ path: info.outputPath("bot-python.png") });
  await pickSheet(page);
  await writeScript(page, "def on_start(self):\n    player.x = 284");
  await b("Play level").click();
  await expect(page.locator(".hud")).toBeVisible();

  await expect(page.locator(".hud")).toContainText("HP 3", { timeout: 10000 });

  await b("Replay").click();
  await expect(page.locator(".replayEvents ol")).toContainText("set energy =");
  await expect(page.locator(".replayEvents ol")).toContainText("ran its touch code");
});

test("named home buttons share a script and open different levels", async ({ page }, info) => {
  const b = (name: string) => button(page, name);
  await page.goto("/");
  await b("Open level Title screen").click();
  await b("Inspect Level Button 2 in Title screen").click();
  const field = page.getByLabel("Instance name", { exact: true });
  await field.fill("Play the second level!");
  await field.press("Enter");
  await expect(page.locator(".scopeHead strong")).toHaveText("Play the second level!");
  await expect(
    page.getByRole("combobox", { name: "Go to", exact: true }).locator("option:checked"),
  ).toHaveText("Sunset Grove");
  await b("Close properties").click();
  await expect(page.locator(".scopeHead strong")).toHaveText("Cozy Cats");
  await b("Edit Code").click();
  await pickSheet(page, "LevelButton");
  await expect(page.locator(".ruleStack")).toContainText("game.load_level(self.target)");
  await b("Close editor").click();
  await expect(page.locator(".gameTitle small")).toHaveText("Saved in this browser");
  await page.reload();
  await b("Open level Title screen").click();
  await b("Inspect Play the second level! in Title screen").click();
  await b("Play game").click();
  const canvas = page.locator(".view canvas");
  await expect(canvas).toBeVisible();
  await page.screenshot({ path: info.outputPath("home-buttons.png") });
  const box = await canvas.boundingBox();
  await canvas.click({ position: { x: box!.width / 2, y: (box!.height * 163) / 216 } });
  await expect(page.locator(".playerBar strong")).toHaveText("Sunset Grove");
});

test("converted player moves and a pickup runs readable scoring code once", async ({
  page,
}, info) => {
  const b = (name: string) => button(page, name);
  await page.goto("/");
  await b("Edit Code").click();
  await pickSheet(page, "Cat");
  await b("Edit as Python").click();
  await expect(page.locator(".cm-content")).toContainText('if key == "right":');
  await expect(page.locator(".cm-content")).toContainText("self.speed_y = -330");
  await pickSheet(page, "Star");
  await b("Edit as Python").click();
  await expect(page.locator(".cm-content")).toContainText("game.stars += 1");
  await expect(page.locator(".cm-content")).toContainText("self.destroy()");
  await page.screenshot({ path: info.outputPath("star-code.png") });
  await b("Play level").click();
  await expect(page.locator(".hud")).toHaveText(/★ 0/);
  await page.keyboard.down("ArrowRight");
  await expect(page.locator(".hud")).toContainText(/★ (1|6)/, { timeout: 10000 });
  await page.keyboard.up("ArrowRight");
  await b("Replay").click();
  await expect(page.locator(".replayEvents ol")).toContainText("Star 7 disappeared");
  await expect(page.locator(".replayEvents ol")).not.toContainText("Star 7 used behaviour Collect");
});

test("switch between game and level with arrow keys and dismiss without changing sheets", async ({
  page,
}) => {
  await page.goto("/?starter=outpost");
  await button(page, "Edit Code").click();
  const current = page.locator(".sheetOwner");
  await current.focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.locator(".ownerMenu button").first()).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(current).toContainText("Launch district");
  await expect(current).toContainText("0 behaviours");
  await expect(current).toContainText("0 Python events");
  await current.click();
  await page.locator(".scopeHead strong").click();
  await expect(current).toHaveAttribute("aria-expanded", "false");
  await expect(current).toContainText("Launch district");
});
