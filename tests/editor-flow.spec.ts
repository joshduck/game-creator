import { readFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";
import { strFromU8, unzipSync } from "fflate";
import { addBehaviour, writeScript } from "./code";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
async function bot(page: Page) {
  await page.goto("/?starter=outpost");
  await button(page, "Open level Launch district").click();
  await button(page, "Inspect Security Bot 1 in Launch district").click();
}
test("one angle, percent scale and a safe movement change", async ({ page }, info) => {
  await bot(page);
  const b = (name: string) => button(page, name);
  const angle = page.getByLabel("Rotation", { exact: true });
  const scale = page.getByLabel("Scale", { exact: true });
  await angle.fill("312");
  await angle.press("Enter");
  await b("Rotation dial").click();
  await page.screenshot({ path: info.outputPath("rotation-dial.png") });
  await page.keyboard.press("Escape");
  await expect(angle).toHaveValue("312");
  await b("Rotation dial").click();
  const dial = await page.locator(".rotationDial").boundingBox();
  if (!dial) throw Error("Missing rotation dial");
  await page.mouse.move(dial.x + dial.width * 0.5, dial.y + dial.height * 0.2);
  await page.mouse.down();
  await page.mouse.move(dial.x + dial.width * 0.75, dial.y + dial.height * 0.25, { steps: 4 });
  await expect(page.getByRole("dialog")).toContainText("45°");
  await page.screenshot({ path: info.outputPath("free-rotation.png") });
  await expect(angle).toHaveValue("312");
  await page.mouse.up();
  await expect(angle).toHaveValue("45");
  await b("Undo").click();
  await expect(angle).toHaveValue("312");
  for (const [x, y, expected] of [
    [0.25, 0.75, 225],
    [0.76, 0.49, 90],
    [0.49, 0.24, 0],
  ] as const) {
    await b("Rotation dial").click();
    const position = { x: dial.width * x, y: dial.height * y };
    const circle = page.locator(".rotationDial");
    if (info.project.use.hasTouch) await circle.tap({ position });
    else await circle.click({ position });
    await expect(angle).toHaveValue(String(expected));
  }
  for (const turn of [90, 180, 270, 0]) {
    await b("Rotation dial").click();
    await b(turn + "°").click();
    await expect(angle).toHaveValue(String(turn));
  }
  await scale.fill("200");
  await scale.press("Enter");
  await page.screenshot({ path: info.outputPath("appearance.png") });
  await b("Edit Type Code").click();
  await expect(page.locator(".codeBar")).not.toContainText("Security Bot 1");
  await expect(page.locator(".sheetOwner .ownerName strong")).toHaveText("Security Bot");
  await expect(page.locator(".scopeHead strong")).toHaveText("Security Bot");
  const speed = page.getByLabel("Speed", { exact: true }).first();
  const previous = await speed.inputValue();
  await speed.fill("-5");
  await speed.press("Enter");
  await expect(speed).toHaveValue(previous);
  await expect(page.getByRole("alert").filter({ hasText: "Choose a number" })).toBeVisible();
  await addBehaviour(page, "Drift - Bounce");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Patrol");
  await expect(dialog).toContainText("Keep Stomp and Hazard");
  await dialog.getByText("Cancel").click();
  await expect(page.locator('[data-rule="Patrol"]')).toBeVisible();
  await addBehaviour(page, "Drift - Bounce");
  await b("Replace with Drift - Bounce").click();
  await expect(page.locator('[data-rule="Drift"]')).toBeVisible();
  await b("Undo").click();
  await expect(page.locator('[data-rule="Patrol"]')).toBeVisible();
  await b("Close editor").click();
  await expect(page.locator(".scopeHead")).toContainText("Security Bot 1");
  await expect(scale).toHaveValue("200");
});
test("the red hitbox uses the pixel brush and is saved before closing", async ({ page }, info) => {
  await bot(page);
  const b = (name: string) => button(page, name);
  await b("Edit Type Pixels").click();
  await b("Hitbox").click();
  await b("Clear").click();
  await b("Brush 1").click();
  await b("Brush size 5 pixels").click();
  const area = page.locator(".hitArea");
  const path = area.locator("path").first();
  await expect(path).toHaveAttribute("fill", "#ff182b88");
  await area.click();
  await expect(area.locator('path[stroke="white"]')).toHaveAttribute("d", /M/);
  const painted = await path.getAttribute("d");
  expect(painted?.match(/M/g)).toHaveLength(5);
  await page.screenshot({ path: info.outputPath("hitbox.png") });
  await b("Erase").click();
  await area.click();
  await expect(path).toHaveAttribute("d", "");
  await b("Close editor").click();
  await b("Undo").click();
  await b("Edit Type Pixels").click();
  await b("Hitbox").click();
  await expect(path).toHaveAttribute("d", painted!);
  await expect(page.locator(".gameTitle small")).toHaveText("Saved in this browser");
  await page.reload();
  await b("Open level Launch district").click();
  await b("Inspect Security Bot 1 in Launch district").click();
  await b("Edit Type Pixels").click();
  await b("Hitbox").click();
  await expect(path).toHaveAttribute("d", painted!);
});
test("replay jumps to the second start and back to the same tick", async ({ page }, info) => {
  const b = (name: string) => button(page, name);
  await page.goto("/?starter=outpost");
  await b("Edit Code").click();
  await writeScript(
    page,
    "def on_start(self):\n    game.cells = 7\n\ndef on_start(self):\n    game.cells = 13",
  );
  await b("Play level").click();
  await expect(page.locator(".hud")).toContainText("13", { timeout: 12000 });
  await b("Stop").click();
  await b("Replay").click();
  const group = page.locator(".eventGroup").filter({ hasText: "cells = 13" }).first();
  await group.locator(".eventRow").filter({ hasText: "cells = 13" }).click();
  const time = await page.getByLabel("Replay time").inputValue();
  await page.screenshot({ path: info.outputPath("sources.png") });
  await group.locator(".sourceLink").filter({ hasText: "line 4" }).click();
  await expect(page.locator(".cm-activeLine")).toContainText("def on_start");
  await expect(page.locator(".cm-lineNumbers .cm-activeLineGutter")).toHaveText("4");
  await b("Close editor").click();
  await expect(page.getByLabel("Replay time")).toHaveValue(time);
  await expect(group).toBeInViewport();
});
test("object completion opens members and preserves a comparison", async ({ page }) => {
  await page.goto("/");
  await button(page, "Edit Code").click();
  await writeScript(page, "def on_start(self):\n    pla");
  const complete = async () => {
    await button(page, "Suggest").click();
    await page
      .locator(".cm-tooltip-autocomplete li")
      .filter({ hasText: /^player/ })
      .first()
      .click();
  };
  await complete();
  const code = page.locator(".cm-content");
  await expect(code).toContainText("player.");
  await expect(page.locator(".cm-tooltip-autocomplete")).toContainText("move_by");
  await page.keyboard.press("Escape");
  await writeScript(page, "def on_start(self):\n    if self == pla");
  await complete();
  await expect(code).toContainText("if self == player");
  await expect(code).not.toContainText("player.");
});
test("keyboard-sized viewport keeps the active line and properties visible", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto("/");
  await button(page, "Edit Code").click();
  await writeScript(
    page,
    "def on_start(self):\n" + "    self.counter = 0\n".repeat(22) + "    log(1)",
  );
  await page.setViewportSize({ width: 1024, height: 340 });
  await expect(page.locator(".labTop")).toBeHidden();
  await expect(page.locator(".cm-activeLine")).toBeInViewport();
  await expect(page.locator(".propertyColumn")).toBeInViewport();
  await expect(button(page, "Close editor")).toBeInViewport();
  await page.screenshot({ path: info.outputPath("keyboard.png") });
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(page.locator(".labTop")).toBeVisible();
});

test("a touch links to the Hazard preset and keeps the selected player", async ({ page }) => {
  const b = (name: string) => button(page, name);
  await page.goto("/?starter=outpost");
  await b("Edit Code").click();
  await writeScript(page, "def on_start(self):\n    player.x = 284");
  await b("Play level").click();
  await expect(page.locator(".hud")).toContainText("HP 3", { timeout: 12000 });
  await b("Stop").click();
  await b("Replay").click();
  const group = page.locator(".eventGroup").filter({ hasText: "set energy = 3" }).first();
  await group.locator(".participant").filter({ hasText: "Vanguard" }).click();
  const selected = page.locator(".trackHeading h3");
  await expect(selected).toContainText("Vanguard");
  await group.locator(".sourceLink").filter({ hasText: "Hazard" }).click();
  await expect(page.locator(".replayRule")).toContainText("Hazard");
  await expect(page.locator(".sheetOwner")).toContainText("Security Bot");
  await b("Close editor").click();
  await expect(selected).toContainText("Vanguard");
});

test("backup time survives reopening Files and is separate from sharing", async ({ page }) => {
  const b = (name: string) => button(page, name);
  await page.goto("/");
  await b("Files").click();
  await page.getByLabel("Game name", { exact: true }).fill("Daring Cats");
  await page.getByLabel("Game name", { exact: true }).press("Enter");
  await b("Keep a copy").click();
  const download = page.waitForEvent("download");
  await b("Back up project").click();
  const backup = await download;
  // WebKit can substitute underscores for spaces in the suggested filename.
  expect(backup.suggestedFilename()).toMatch(/^Daring[ _]Cats\.gamestudio$/);
  const files = unzipSync(await readFile(await backup.path()));
  expect(JSON.parse(strFromU8(files["game.json"]!)).name).toBe("Daring Cats");
  await page.keyboard.press("Escape");
  await expect(page.locator(".gameTitle b")).toHaveText("Daring Cats");
  await b("Files").click();
  await expect(page.getByText(/Last backup requested/)).toBeVisible();
  await b("Share").click();
  await expect(b("Export website")).toBeInViewport();
});

test("Replay in a playtest stops immediately and opens the full timeline", async ({
  page,
  isMobile,
}, info) => {
  const b = (name: string) => button(page, name);
  const tap = (name: string) => (isMobile ? b(name).tap() : b(name).click());
  await page.goto("/?starter=outpost");
  const header = page.locator(".labTop .replayButton");
  await expect(header).toHaveAccessibleName("Replay");
  await expect(header.locator("small")).toHaveText("Watch playthrough");
  await expect(header).toBeDisabled();
  await tap("Play level");
  await expect(page.locator(".hud")).toContainText("HP 4");
  const dialog = page.locator("dialog.player");
  await expect(dialog.getByRole("button", { name: /Pause|Restart/ })).toHaveCount(0);
  await expect(b("Stop")).toBeVisible();
  await page.screenshot({ path: info.outputPath("play-controls.png") });
  await tap("Replay");
  await expect(dialog).toHaveCount(0);
  await expect(page.getByLabel("Replay screen")).toBeVisible();
  await expect(page.locator(".replayEvents")).toBeVisible();
  const time = page.getByLabel("Replay time");
  const tick = await time.getAttribute("max");
  await expect(time).toHaveValue(tick!);
  await tap("Close editor");
  await expect(header).toBeEnabled();
  await tap("Replay");
  await expect(time).toHaveAttribute("max", tick!);
});

test("Files keeps its controls separated on phones and tablets", async ({ page }, info) => {
  await page.goto("/");
  await button(page, "Add property").click();
  await expect(page.getByRole("dialog")).not.toContainText(
    /count points from Collect|Both appear during play/,
  );
  await page.keyboard.press("Escape");
  await button(page, "Files").click();
  const dialog = page.getByRole("dialog");
  for (const width of [1024, 375]) {
    await page.setViewportSize({ width, height: 720 });
    await expect(dialog.getByLabel("Game name", { exact: true })).toBeInViewport();
    expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    const areas = await dialog
      .locator(".field, .fileJump, .projectTools, .files > h3")
      .evaluateAll((elements) => elements.slice(0, 4).map((el) => el.getBoundingClientRect()));
    for (let i = 1; i < 4; i++)
      expect(areas[i]!.top - areas[i - 1]!.bottom).toBeGreaterThanOrEqual(8);
    await page.screenshot({ path: info.outputPath("files-" + width + ".png") });
  }
});

test("Level opens the active inspector and button values belong to instances", async ({
  page,
  isMobile,
}, info) => {
  const b = (name: string) => button(page, name);
  const tap = (name: string) => (isMobile ? b(name).tap() : b(name).click());
  await page.goto("/");
  const tools = page.getByRole("region", { name: "Map tools" }).getByRole("button");
  await expect(tools.nth(1)).toHaveAccessibleName("Level");
  await tap("Level");
  await expect(page.locator(".scopeHead strong")).toHaveText("Sunny Meadow");
  await tap("Game");
  await tap("Open level Title screen");
  await tap("Inspect Level Button 2 in Title screen");
  const inspector = page.locator(".itemProperties");
  await expect(inspector.getByRole("button", { name: /^Reset / })).toHaveCount(0);
  const text = page.getByLabel("Text", { exact: true });
  await text.fill("Play again");
  await text.press("Enter");
  const destination = page.getByRole("combobox", { name: "Go to", exact: true });
  await destination.selectOption({ label: "Moonlit Pass" });
  await expect(inspector.getByRole("button", { name: /^Reset / })).toHaveCount(0);
  await page.screenshot({ path: info.outputPath("button-instance.png") });
  await tap("Type: Level Button");
  await expect(page.locator(".propertySchema").filter({ hasText: "Width" })).toContainText(
    "Number",
  );
  await expect(page.locator(".propertySchema").filter({ hasText: "Go to" })).toContainText(
    "Level name",
  );
  await expect(inspector.locator(".property input, .property select")).toHaveCount(0);
  await page.screenshot({ path: info.outputPath("button-type.png") });
  await tap("Level");
  await expect(page.locator(".scopeHead strong")).toHaveText("Title screen");
  await tap("Inspect Level Button 2 in Title screen");
  await expect(text).toHaveValue("Play again");
  await expect(destination.locator("option:checked")).toHaveText("Moonlit Pass");
  await tap("Type: Level Button");
  await tap("Inspect Level Button 1 in Title screen");
  await expect(text).toHaveValue("Go to Level 1");
  await expect(destination.locator("option:checked")).toHaveText("Sunny Meadow");
});
