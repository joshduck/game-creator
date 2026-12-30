import { expect, test } from "@playwright/test";
import { writeScript } from "./code";

test("shared and instance events run in order after reload and show their source", async ({
  page,
  isMobile,
}, info) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  const tap = (name: string) => (isMobile ? b(name).tap() : b(name).click());
  await page.goto("/?starter=outpost");
  await tap("Open level Launch district");
  await tap("Inspect Vanguard 1 in Launch district");
  await expect(b("Edit Instance Code")).toHaveCount(0);
  await tap("Type: Vanguard");
  await page.getByLabel("Instances can have code").check();
  await tap("Edit Code");
  await writeScript(page, "def on_start(self):\n    game.cells = 7");
  await tap("Close editor");
  await tap("Inspect Vanguard 1 in Launch district");
  await tap("Edit Instance Code");
  await expect(page.locator(".cm-content")).toBeHidden();
  await expect(page.getByLabel("Add behaviour", { exact: true })).toHaveCount(0);
  await writeScript(
    page,
    "def on_start(self):\n    game.cells += 3\n\ndef on_key_down(self, key):\n    if key == 'a':\n        game.cells += 20",
  );
  await page.locator(".sharedCode summary").click();
  await expect(page.locator(".sharedCode pre")).toContainText("game.cells = 7");
  await page.screenshot({ path: info.outputPath("instance.png") });
  await tap("Close editor");
  await expect(page.locator(".gameTitle small")).toHaveText("Saved in this browser");
  await page.reload();
  await tap("Play level");
  await expect(page.locator(".hud")).toContainText("⚡ 10", { timeout: 12000 });
  await page.keyboard.press("z");
  await expect(page.locator(".hud")).toContainText("⚡ 30");
  await tap("Replay");
  await expect(page.locator(".replayEvents ol")).toContainText("Instance · on_start");
  await expect(page.locator(".replayEvents ol")).toContainText("Type · on_start");
});

test("stacking changes selection without renumbering or moving objects", async ({
  page,
  isMobile,
}, info) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  const tap = (name: string) => (isMobile ? b(name).tap() : b(name).click());
  await page.goto("/?starter=outpost");
  await tap("Open level Launch district");
  await tap("Inspect Power Cell 1 in Launch district");
  const depth = page.getByLabel("Depth", { exact: true });
  await depth.fill("4");
  await depth.press("Enter");
  await tap("Undo");
  await expect(depth).toHaveValue("0");
  await tap("Redo");
  await expect(depth).toHaveValue("4");
  await page.screenshot({ path: info.outputPath("stack.png") });
  await expect(page.locator(".scopeHead strong")).toHaveText("Power Cell 1");
  await expect(page.getByLabel("X", { exact: true })).toHaveValue("70");
  await tap("Type: Power Cell");
  await page.getByLabel("Solid", { exact: true }).check();
  await expect(page.locator(".gameTitle small")).toHaveText("Saved in this browser");
  await page.reload();
  await tap("Open level Launch district");
  await tap("Inspect Power Cell 1 in Launch district");
  await tap("Type: Power Cell");
  await expect(page.getByLabel("Solid", { exact: true })).toBeChecked();
});

test("disabling instance code keeps it saved without adding game controls", async ({ page }) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/?starter=sudoku");
  await b("Level").click();
  await page.getByRole("button", { name: /^Inspect Square 1 in / }).click();
  await b("Type: Square").click();
  const permission = page.getByLabel("Instances can have code");
  await permission.check();
  await page.getByRole("button", { name: /^Inspect Square 1 in / }).click();
  await b("Edit Instance Code").click();
  await writeScript(
    page,
    'def on_key_down(self, key):\n    if key == "a":\n        log("Pressed A")',
  );
  await b("Close editor").click();
  await b("Type: Square").click();
  await permission.uncheck();
  await b("Play level").click();
  await expect(page.locator(".playerBar strong")).toContainText("Sudoku");
  await expect(b("A")).toHaveCount(0);
  await b("Stop").click();
  await permission.check();
  await b("Play level").click();
  await expect(b("A")).toBeEnabled();
});
