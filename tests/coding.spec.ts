import { expect, test } from "@playwright/test";
import { addEvent, writeScript } from "./code";

test("Tab and Shift+Tab indent one line or a group, even with suggestions", async ({ page }) => {
  await page.goto("/?starter=outpost");
  await page.getByRole("button", { name: "Edit Code", exact: true }).click();
  const editor = page.locator(".cm-content");
  const lines = editor.locator(".cm-line");
  await writeScript(page, "def on_start(self):\nlog(1)\nlog(2)");
  await page.keyboard.press("ControlOrMeta+Home");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ControlOrMeta+Shift+End");
  await page.keyboard.press("Tab");
  expect(await lines.allTextContents()).toEqual([
    "def on_start(self):",
    "    log(1)",
    "    log(2)",
  ]);
  await page.keyboard.press("Shift+Tab");
  expect(await lines.allTextContents()).toEqual(["def on_start(self):", "log(1)", "log(2)"]);
  await writeScript(page, "def on_start(self):\n");
  await page.keyboard.type("game.");
  await expect(page.locator(".cm-tooltip-autocomplete")).toBeVisible();
  await page.keyboard.press("Tab");
  expect(await lines.last().textContent()).toBe("    game.");
  await page.keyboard.press("Shift+Tab");
  expect(await lines.last().textContent()).toBe("game.");
  await expect(editor).toBeFocused();
});
test("live Python feedback finds syntax mistakes and clears after the fix without running code", async ({
  page,
}, info) => {
  await page.goto("/?starter=outpost");
  await page.getByRole("button", { name: "Edit Code", exact: true }).click();
  const note = page.locator(".note");
  const sheet = page.locator(".sheetScroll");
  const top = async () => (await sheet.boundingBox())?.y;
  const initialTop = await top();
  expect(initialTop).toBeDefined();
  const mark = page.locator(".cm-lintRange-error");
  for (const [source, message, line] of [
    ["def on_start(self)\n    log(1)", "Add a colon", 1],
    ["def on_start(self):\nlog(2)", "Indent this line", 2],
    ["def on_start(self):\n    log('hi)", "Close the text", 2],
    ["def on_start(self):\n    if game.cells = 1:\n        pass", "Use ==", 2],
    ["def on_start(self):\n    game.cells =", "Add a value", 2],
  ] as const) {
    await writeScript(page, source);
    await expect(note).toContainText(message);
    expect(await top()).toBe(initialTop);
    await expect(note).toBeInViewport();
    await expect(note).toContainText("line " + line);
    await expect(mark.first()).toBeVisible();
    if (message === "Add a value")
      await page.screenshot({ path: info.outputPath("python-error.png") });
    await note.click();
    await expect(page.locator(".cm-activeLine")).toContainText(
      source.split("\n")[line - 1]?.trim() ?? "",
    );
  }
  await writeScript(
    page,
    'raise Exception("Never run on edit")\n\ndef on_start(self):\n    log(1)',
  );
  await page.waitForTimeout(750);
  await expect(mark).toHaveCount(0);
  await expect(note).toHaveCount(0);
  expect(await top()).toBe(initialTop);
  await expect(page.locator(".codeHint,.overlay")).toHaveCount(0);
  await writeScript(
    page,
    "def on_start(self):\n" + "    log(1)\n".repeat(64) + "    game.cells = 7",
  );
  await expect(page.locator(".cm-activeLine")).toBeInViewport();
  await page.keyboard.press("Backspace");
  await expect(note).toContainText("Add a value");
  await expect(page.locator(".cm-activeLine")).toBeInViewport({ ratio: 0.9 });
  expect(await top()).toBe(initialTop);
  await page.keyboard.insertText("7");
  await expect(note).toHaveCount(0);
});
test("properties, method search and event choices work together inside Python", async ({
  page,
}) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/?starter=outpost");
  await b("Object").click();
  await b("Add Security Bot").click();
  await b("Done").click();
  await b("Edit Code").click();
  await b("Add property").click();
  const dialog = page.getByRole("dialog");
  const field = dialog.getByLabel("Property name");
  await field.fill("speed");
  await b("Create property").click();
  await expect(dialog).toContainText("already in use");
  await field.fill("class");
  await b("Create property").click();
  await expect(dialog).toContainText("already uses");
  await field.fill("is_awake");
  await dialog.getByLabel("Property type").selectOption("boolean");
  await dialog.getByLabel("Starting value").selectOption("yes");
  await b("Create property").click();
  await addEvent(page, "touch");
  await expect(page.locator(".cm-content")).toContainText("on_touch(self, other)");
  await expect(page.getByLabel("Add Python event")).toBeVisible();
  await page.keyboard.press("ControlOrMeta+Shift+f");
  const search = page.getByLabel("Search methods");
  await expect(search).toBeFocused();
  await search.fill("is_awake");
  await expect(page.locator(".lesson").first()).toContainText("self.is_awake");
  await page.keyboard.press("Escape");
  await expect(page.locator(".reference")).toHaveCount(0);
  await expect(page.locator(".propertiesPanel")).toContainText("Security Bot");
});

test("landscape keyboard leaves room to scroll through code with errors and suggestions", async ({
  page,
}, info) => {
  await page.goto("/?starter=outpost");
  await page.getByRole("button", { name: "Edit Code", exact: true }).click();
  await page.setViewportSize({ width: 1024, height: 340 });
  const sheet = page.locator(".sheetScroll");
  const initial = await sheet.boundingBox();
  expect(initial?.height).toBeGreaterThan(250);
  const owner = page.locator(".sheetOwner");
  expect((await owner.boundingBox())?.height).toBeLessThanOrEqual(46);
  await expect(page.locator(".codeKeys")).toBeHidden();
  await page.getByLabel("Extra keys", { exact: true }).click();
  await page.getByLabel("Hide extra keys").click();
  // Focusing Python makes room for the keyboard by hiding the game toolbar.
  // Compare the same focused layout before and after diagnostics appear.
  await writeScript(page, "def on_start(self):\n    game.cells = 0");
  await expect(page.locator(".labTop")).toBeHidden();
  await expect(page.locator(".sheetFeedback .note")).toBeHidden();
  const space = await sheet.boundingBox();
  expect(space!.height).toBeGreaterThan(initial!.height);
  await writeScript(
    page,
    'def on_start(self):\n    game.cells = 0\n    log("Hi")\n    play_sound("bad")',
  );
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  const error = page.locator(".sheetFeedback .note");
  await expect(error).toContainText("Unknown sound");
  await expect(page.locator(".sheetFeedback .choiceBar select")).toBeVisible();
  const note = (await error.boundingBox())!;
  expect(note.x).toBeGreaterThanOrEqual(space!.x);
  expect(note.x + note.width).toBeLessThanOrEqual(space!.x + space!.width);
  expect(await sheet.boundingBox()).toEqual(space);
  await page.screenshot({ path: info.outputPath("landscape-code.png") });
  await writeScript(page, "def on_start(self):\n" + "    log(1)\n".repeat(25));
  await sheet.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  expect(await sheet.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await expect(owner).toBeInViewport();
  await expect(page.getByLabel("Add Python event", { exact: true })).toBeInViewport();
});

test("hints stay inside the editor, minimise and reopen without moving properties", async ({
  page,
}, info) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/?starter=outpost");
  await expect(b("Replay")).toContainText("Watch playthrough");
  await b("Edit Code").click();
  const before = await page.locator(".scopeHead").boundingBox();
  await writeScript(page, "def on_start(self):\n    player.can_move_by(");
  const hint = page.locator(".codeSheet .argumentHint");
  await expect(hint).toBeVisible();
  await expect(hint).toContainText("Pixels across");
  await page.screenshot({ path: info.outputPath("editor-hint.png") });
  await expect(hint).toBeHidden({ timeout: 8000 });
  const reopen = page.getByRole("button", { name: /Show code (hint|problem)/ });
  await reopen.click();
  await expect(hint).toBeVisible();
  await b("Minimise code hint").click();
  await expect(hint).toBeHidden();
  expect(await page.locator(".scopeHead").boundingBox()).toEqual(before);
});
