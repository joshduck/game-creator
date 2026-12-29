import type { Page } from "@playwright/test";
export async function addEvent(page: Page, name: string) {
  const picker = page.getByLabel("Add Python event", { exact: true });
  if (await picker.count()) {
    await picker.selectOption(name);
    return;
  }
  await page.getByRole("button", { name: "Add event" }).click();
  await page
    .locator(".reference button")
    .filter({ hasText: "on_" + name + "(" })
    .click();
}
export async function writeScript(page: Page, source: string) {
  if (await page.locator(".sheetScroll .source[hidden]").count()) await addEvent(page, "start");
  await page.locator(".cm-content").click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(source);
}
export const sendPoints =
  'def on_start(self):\n    level.broadcast("points", 4)\n\ndef on_message(self, message, value):\n    if message == "points":\n        game.stars += value';

export async function pickSheet(page: Page, id?: string) {
  await page.locator(".sheetOwner").click();
  const rows = page.locator(".ownerMenu button");
  await (id ? page.locator(`.ownerMenu [data-owner="${id}"]`) : rows.first()).click();
}
