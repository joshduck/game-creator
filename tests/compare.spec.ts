import { expect, type Page, test } from "@playwright/test";
import { writeScript } from "./code";

const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true });
test("all four views share one draft and send key values to the matching object", async ({
  page,
}) => {
  await page.goto("/ux11/#global-cards");
  const code = page.locator(".cm-content");
  const owner = page.getByLabel("Object sheet", { exact: true });
  await expect(code).toContainText("def on_key_press(player, key):");
  await expect(page.getByLabel("Key", { exact: true })).toHaveCount(0);
  await button(page, "Add event").click();
  await button(page, "Guard").click();
  await button(page, "Key pressed").click();
  await expect(code).toContainText("def on_key_press(guard, key):");
  await writeScript(page, 'def on_key_press(bot, key):\n    show_message(bot.name + " " + key)');
  await button(page, "Play").click();
  await page.keyboard.press("ArrowUp");
  await expect(page.locator(".clue")).toHaveText("Guard_1 up");
  await button(page, "Stop").click();
  await button(page, "One editor").click();
  await expect(page.locator(".continuous")).toBeVisible();
  await expect(code).toHaveCount(1);
  await expect(code).toContainText("def on_key_press(player, key)");
  const tool = await button(page, "Indent").boundingBox();
  const area = await code.boundingBox();
  expect(tool!.y).toBeLessThan(area!.y);
  await page.locator(".cm-line", { hasText: "show_message(bot.name" }).click();
  await page.keyboard.press("End");
  await page.keyboard.insertText("  # hello");
  await expect(code).toContainText("# hello");
  await button(page, "Per object").click();
  await expect(owner).toHaveValue("Guard");
  await expect(code).not.toContainText("def on_key_press(player");
  await expect(code).toContainText("def on_tap(guard)");
  await button(page, "Cards").click();
  await expect(page.locator(".card .cm-content")).toContainText("# hello");
  await owner.selectOption("Cat");
  await button(page, "Add event").click();
  await button(page, "Key pressed").click();
  await expect(code).toContainText("def on_key_press(cat, key):");
  await writeScript(
    page,
    'def on_key_press(cat, key):\n    if key == "a":\n        show_message(cat.name)',
  );
  await button(page, "Play").click();
  await button(page, "A").click();
  await expect(page.locator("ol")).toContainText("Cat 1 · A");
  await page.reload();
  await owner.selectOption("Guard");
  await expect(code).toContainText("# hello");
});
test("a continuous object editor can add a key handler, edit it, undo and run it", async ({
  page,
}) => {
  await page.goto("/ux11/#object-code");
  await page.getByLabel("Object sheet").selectOption("Bunny");
  await button(page, "Add event").click();
  await button(page, "Key pressed").click();
  const code = page.locator(".cm-content");
  await expect(code).toContainText("def on_key_press(bunny, key):");
  await page.locator(".cm-line", { hasText: "log(key)" }).click();
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await page.keyboard.insertText('show_message("Bunny got A")');
  await expect(code).toContainText("Bunny got A");
  await button(page, "Undo code").click();
  await expect(code).not.toContainText("Bunny got A");
  await button(page, "Redo code").click();
  await page.getByLabel("Level", { exact: true }).selectOption("1");
  await button(page, "Play").click();
  await button(page, "A").click();
  await expect(page.locator(".clue")).toHaveText("Bunny got A");
  await button(page, "Stop").click();
  await button(page, "Global sheet").click();
  await expect(page.locator(".continuous")).toContainText("Bunny got A");
  await expect(page.locator(".cm-content")).toContainText("on_key_press(player, key)");
  await page.locator(".cm-line").first().click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText("oops");
  await expect(page.getByRole("status")).toContainText("numbered headings");
  // CodeMirror virtualises the top of the document after Select All.
  await page.reload();
  await expect(code).toContainText("Bunny got A");
});

test("key release is received by the active type, even while a different sheet is open", async ({
  page,
}) => {
  await page.goto("/ux11/#object-cards");
  const owner = page.getByLabel("Object sheet");
  await owner.selectOption("Cat");
  await button(page, "Add event").click();
  await button(page, "Key released").click();
  await writeScript(page, 'def on_key_release(cat, key):\n    show_message(cat.name + " " + key)');
  await owner.selectOption("Timer");
  await button(page, "Play").click();
  await page.keyboard.down("ArrowUp");
  await expect(page.locator(".clue")).toContainText("Pick up");
  await page.keyboard.up("ArrowUp");
  await expect(page.locator(".clue")).toHaveText("Cat_1 up");
  await button(page, "Stop").click();
  await page.getByLabel("Level", { exact: true }).selectOption("1");
  await button(page, "Play").click();
  await page.keyboard.press("ArrowUp");
  await expect(page.locator("ol")).toContainText("Bunny 1 · Up");
  await expect(page.locator("ol")).not.toContainText("Cat 1");
});
