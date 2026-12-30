import { expect, test } from "@playwright/test";
import { addEvent } from "./code";

test("a remixed signal game updates instructions and records each hint", async ({ page }) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/?starter=signals");
  await b("Edit Code").click();
  const script = page.locator(".cm-content");
  await script.locator(".cm-line").first().click();
  await page.keyboard.press("Home");
  await page.keyboard.press("Shift+End");
  await page.keyboard.insertText('sequence = ["B", "A"]');
  await b("Play level").click();
  await expect(b("A")).toBeVisible();
  await b("A").click();
  await page.waitForTimeout(400);
  await b("B").click();
  await b("A").click();
  await expect(page.locator(".overlay h2")).toHaveText("Signal sent!");
  await b("Replay").click();
  await expect(page.locator(".replayEvents")).toContainText("Tap B to start");
  await expect(page.locator(".replayEvents")).toContainText("Try again from B");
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
  await expect(page.locator(".sheetOwner")).toContainText("Square");
  await expect(page.getByLabel("Event", { exact: true }).last()).toHaveValue("tap");
  await b("Add Python event").click();
  await expect(page.getByRole("dialog").getByText("Touches", { exact: true })).toHaveCount(0);
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
  await b("Close editor").click();
  await b("Files").click();
  await b("Outpost Dash").click();
  await b("Edit Code").click();
  await b("Add Python event").click();
  await expect(page.getByRole("dialog").getByText("Jumped", { exact: true })).toHaveCount(0);
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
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
