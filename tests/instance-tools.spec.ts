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
  await tap("Edit Type Code");
  await writeScript(page, "def on_start(self):\n    game.cells = 7");
  await tap("Close editor");
  await tap("Inspect Vanguard 1 in Launch district");
  await tap("Edit Instance Code");
  await expect(page.getByLabel("New behaviour", { exact: true })).toHaveCount(0);
  await writeScript(
    page,
    "def on_start(self):\n    game.cells += 3\n\ndef on_key_down(self, key):\n    if key == 'a':\n        game.cells += 20",
  );
  await page.locator(".sharedCode summary").click();
  await expect(page.locator(".sharedCode pre")).toContainText("game.cells = 7");
  await page.screenshot({ path: info.outputPath("instance.png") });
  await tap("Close editor");
  await expect(page.locator(".gameTitle small")).toHaveText("Saved on device");
  await page.reload();
  await tap("Play level");
  await expect(page.locator(".hud")).toContainText("⚡ 10", { timeout: 12000 });
  await page.keyboard.press("z");
  await expect(page.locator(".hud")).toContainText("⚡ 30");
  await tap("What happened?");
  await page.getByText("See values and full log", { exact: true }).click();
  await expect(page.locator(".historyPanel pre")).toContainText("Instance · on_start");
  await expect(page.locator(".historyPanel pre")).toContainText("Type · on_start");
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
  await tap("Move to Top");
  await expect(b("Move Up")).toBeDisabled();
  await tap("Move Down");
  await expect(b("Move Up")).toBeEnabled();
  await tap("Undo");
  await expect(b("Move Up")).toBeDisabled();
  await tap("Redo");
  await tap("Move to Bottom");
  await expect(b("Move Down")).toBeDisabled();
  await page.screenshot({ path: info.outputPath("stack.png") });
  await tap("Move Up");
  await expect(page.locator(".scopeHead strong")).toHaveText("Power Cell 1");
  await expect(page.getByLabel("X", { exact: true })).toHaveValue("70");
  await tap("Type: Power Cell");
  await page.getByLabel("Solid", { exact: true }).check();
  await expect(page.locator(".gameTitle small")).toHaveText("Saved on device");
  await page.reload();
  await tap("Open level Launch district");
  await tap("Inspect Power Cell 1 in Launch district");
  await tap("Type: Power Cell");
  await expect(page.getByLabel("Solid", { exact: true })).toBeChecked();
});
