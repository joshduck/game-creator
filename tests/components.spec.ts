import { expect, test } from "@playwright/test";

test("press and release controls, set a timer, inspect the log and fix a failing line", async ({
  page,
  isMobile,
}) => {
  await page.goto("/");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await b("Python").click();
  const script = page.locator(".cm-content");
  await script.click();
  await page.keyboard.insertText(
    'def on_key_press(key):\n    if key == "action":\n        game.score += 2\n        self.after(0.2, "timer")\n\ndef on_key_release(key):\n    game.score += 1\n\ndef on_timer():\n    game.score += 4\n    log("Timer fired")',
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
  await page.keyboard.insertText("def on_start():\n    missing_name()");
  await b("Run").click();
  await b("Fix line 2").click();
  await expect(page.locator(".codeTools")).toContainText("line 2");
  await expect(script).toContainText("missing_name");
});

test("code configures a single patrol and its touch reaction", async ({ page }) => {
  await page.goto("/");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await b("Mushroom").click();
  await b("Python").click();
  await page.locator(".cm-content").click();
  await page.keyboard.insertText(
    'def on_start():\n    self.add_behavior("Patrol", speed=10, range=12)\n    self.add_behavior("Hazard")\n    if self.has_behavior("Hazard"):\n        self.remove_behavior("Hazard")\n        game.score += self.range',
  );
  await b("Run").click();
  await expect(page.locator(".hud")).toContainText("★ 12");
  await b("Pause").click();
  await expect(page.locator(".historyPanel ol")).toContainText("removed behaviour Hazard");
  await b("Stop").click();
  await b("Canvas").click();
  await expect(b("Remove Patrol")).toHaveCount(0);
});
