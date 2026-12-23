import { expect, test } from "@playwright/test";
import { addEvent } from "./code";

test("a remixed signal game updates instructions and ignores paused input", async ({ page }) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/?starter=signals");
  await b("Edit Code").click();
  const script = page.locator(".cm-content");
  const source = await script.innerText();
  await script.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(source.replace(/sequence = .+/, 'sequence = ["X", "Z"]'));
  await b("Play level").click();
  await page.waitForTimeout(1200);
  await b("Pause").click();
  await expect(page.locator(".historyPanel ol")).toContainText("Tap X to start");
  await expect(b("extra")).toBeDisabled();
  await page.keyboard.press("x");
  await b("Continue").click();
  await b("action").click();
  await page.waitForTimeout(400);
  await b("Pause").click();
  await expect(page.locator(".historyPanel ol")).toContainText("Try again from X");
  await b("Continue").click();
  await b("extra").click();
  await b("action").click();
  await expect(page.locator(".overlay h2")).toHaveText("Signal sent!");
});

test("screen code keeps the correct owner and events match the selected object", async ({
  page,
}) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/?starter=sudoku");
  await b("Object").click();
  await b("Add Square").click();
  await b("Done").click();
  await b("Edit Code").click();
  await expect(page.locator(".scriptTitle")).toHaveText("Square");
  await b("Add event").click();
  await expect(page.locator(".reference")).toContainText("on_tap(");
  await expect(page.locator(".reference")).not.toContainText("on_collision");
  await b("Close editor").click();
  await b("Files").click();
  await b("Outpost Dash").click();
  await b("Edit Code").click();
  await b("Add event").click();
  await expect(page.locator(".reference")).not.toContainText("on_jump(");
  await b("Close editor").click();
  await b("Object").click();
  await b("Add Vanguard").click();
  await b("Done").click();
  await b("Edit Code").click();
  await addEvent(page, "jump");
  const script = page.locator(".cm-content");
  await expect(script).toContainText("def on_jump(self)");
  await script.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText("def on_start(self):\n    self.fir()");
  await b("Play level").click();
  await expect(b("Fix line 2")).toBeVisible();
  await expect(page.locator(".overlay h2")).toContainText("Vanguard · line 2");
  await expect(page.locator(".overlay h2")).not.toContainText("<stdin>");
});
