import { expect, type Page, test } from "@playwright/test";
import { addEvent } from "./code";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
async function again(page: Page, name: string) {
  await button(page, "Add event").click();
  await page
    .locator(".reference .lesson:not(.written)")
    .filter({ hasText: "on_" + name + "(" })
    .click();
}

test("game and level sheets generate signatures and run timers and keys", async ({ page }) => {
  const b = (name: string) => button(page, name);
  await page.goto("/?starter=outpost");
  await b("Edit Code").click();
  await addEvent(page, "timer");
  const seconds = page.getByLabel("Timer seconds").first();
  await seconds.fill("0.2");
  await seconds.press("Tab");
  await again(page, "timer");
  await expect(page.getByLabel("Timer seconds")).toHaveCount(2);
  await expect(seconds).toHaveValue("0.2");
  await addEvent(page, "key_press");
  const header = page.locator(".cm-line").filter({ hasText: "def on_key_press(self, key):" });
  await header.click();
  await page.keyboard.press("End");
  await page.keyboard.press("Backspace");
  await expect(header).toBeVisible();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText("def on_key_press(self):\n    pass");
  await expect(header).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("game-sheet.png") });
  await b("Close editor").click();
  await b("Open level Launch district").click();
  await b("Edit Code").click();
  await addEvent(page, "update");
  await expect(page.locator(".cm-content")).toContainText("def on_update(self):");
  await page.getByLabel("Event", { exact: true }).last().selectOption("timer");
  await expect(page.locator(".cm-content")).toContainText("def on_timer(self):");
  await expect(page.locator(".cm-line").last()).toContainText("pass");
  await addEvent(page, "key_press");
  await b("Play level").click();
  await expect(b("A")).toBeVisible();
  await page.waitForTimeout(1600);
  await b("A").click();
  await page.waitForTimeout(550);
  await b("Pause").click();
  const history = page.locator(".historyPanel ol");
  await expect(history).toContainText("Outpost Dash logged “Tick”");
  await expect(history).toContainText("Launch district ran its timer");
  await expect(history).toContainText("Launch district logged “a”");
  await expect(history).toContainText("Outpost Dash logged “a”");
});

test("touch targets survive switching editors and dispatch independently", async ({ page }) => {
  const b = (name: string) => button(page, name);
  await page.goto("/");
  await b("Object").click();
  await b("Add Cat").click();
  await b("Done").click();
  await b("Edit Code").click();
  await addEvent(page, "touch");
  const target = page.getByLabel("Touched object");
  await target.first().selectOption({ label: "Star" });
  await again(page, "touch");
  await target.last().selectOption({ label: "Bunny" });
  await page.screenshot({ path: test.info().outputPath("touch-sheet.png") });
  await addEvent(page, "update");
  page.once("dialog", (d) => d.accept());
  await b("Delete on_update").click();
  await expect(page.locator(".cm-content")).not.toContainText("on_update");
  await b("Close editor").click();
  await b("Edit Code").click();
  await expect(target.first().locator("option:checked")).toHaveText("Star");
  await expect(target.last().locator("option:checked")).toHaveText("Bunny");
  await b("Play level").click();
  await expect(page.locator(".hud")).toBeVisible();
  await page.keyboard.down("ArrowRight");
  await expect(page.locator(".hud")).toContainText("★ 6", { timeout: 10000 });
  await page.keyboard.up("ArrowRight");
  await b("Pause").click();
  const history = page.locator(".historyPanel ol");
  await expect(history).toContainText("Cat 1 logged “Touched Star”");
  await expect(history).toContainText("Cat 1 logged “Touched Bunny”");
  await expect(history.getByText(/Cat 1 logged .*Touched Star/)).toHaveCount(1);
});
