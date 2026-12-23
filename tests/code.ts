import type { Page } from "@playwright/test";
export async function addEvent(page: Page, name: string) {
  await page.getByRole("button", { name: "Add event" }).click();
  await page
    .locator(".reference button")
    .filter({ hasText: "on_" + name + "(" })
    .click();
}
export async function writeScript(page: Page, source: string) {
  await page.locator(".cm-content").click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(source);
}
export const sendPoints =
  'def on_start(self):\n    self.send("points", 4)\n\ndef on_message(self, message, value):\n    if message == "points":\n        game.stars += value';
