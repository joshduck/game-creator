import { expect, test } from "@playwright/test";
import { addEvent, sendPoints, writeScript } from "./code";

test("message delivery, real Python and project persistence", async ({ page }) => {
  await page.goto("/");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await b("Edit Code").click();
  await writeScript(page, sendPoints);
  await expect(page.locator(".cm-content")).toContainText("on_message(self, message, value)");
  await b("Play level").click();
  await expect(page.locator(".hud")).toContainText("★ 4", { timeout: 10000 });
  await b("Pause").click();
  await expect(page.locator(".overlay pre")).toContainText('on_message("points", 4)');
  await b("Stop").click();
  await b("Close editor").click();
  await expect(page.locator(".gameTitle small")).toHaveText("Saved on device");
  await page.reload();
  await b("Play level").click();
  await expect(page.locator(".hud")).toContainText("★ 4", { timeout: 10000 });
  await b("Stop").click();
});
test("script errors and loops leave the editor usable", async ({ page }) => {
  await page.goto("/");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await b("Edit Code").click();
  for (const [code, error] of [
    ["def on_start(self):\n    broken_name()", /NameError/],
    ["while True:\n    pass", /long-running script/],
  ] as const) {
    await page.locator(".cm-content").click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.insertText(code);
    await b("Play level").click();
    await expect(page.locator(".player .overlay")).toContainText(error, { timeout: 9000 });
    await b("Stop").click();
    await expect(page.locator(".cm-content")).toBeVisible();
  }
  await b("Close editor").click();
  await expect(b("Undo")).toBeEnabled();
});
test("independent receiver state and object event", async ({ page }) => {
  await page.goto("/");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await b("Object").click();
  await b("Add Cat").click();
  await b("Done").click();
  await b("Edit Code").click();
  await page.locator(".cm-content").click();
  await page.keyboard.insertText(
    "def on_start(self):\n    self.speed = 150\n    game.shields = 5\n\ndef on_jump(self):\n    game.stars += self.speed // 30",
  );
  await b("Play level").click();
  await expect(page.locator(".hud")).toContainText("Shields 5", { timeout: 10000 });
  await b("jump").click();
  await expect(page.locator(".hud")).toContainText("★ 5");
});

test("an independent send every frame can change levels, while a recursive send pauses", async ({
  page,
}) => {
  test.setTimeout(45000);
  await page.goto("/");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await b("Edit Code").click();
  async function run(text: string) {
    await page.locator(".cm-content").click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.insertText(text);
    await b("Play level").click();
  }
  await run(`def on_update(self):
    level.broadcast("pulse", 1)

def on_message(self, message, value):
    self.stars += value
    if self.stars == 125:
        game.load_level("Sunset Grove")`);
  await expect(page.locator(".playerBar strong")).toHaveText("Sunset Grove", { timeout: 16000 });
  await b("Stop").click();
  await run(`def on_start(self):
    level.broadcast("echo")

def on_message(self, message, value):
    level.broadcast("echo")`);
  await expect(page.locator(".overlay")).toContainText("keeps triggering itself", {
    timeout: 16000,
  });
  await b("Stop").click();
  await expect(page.locator(".cm-content")).toBeVisible();
});

test("broadcast reaches only listening objects and traces a broadcast reply with its value", async ({
  page,
}) => {
  await page.goto("/");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await b("Edit Code").click();
  await page.locator(".cm-content").click();
  await page.keyboard.insertText(`def on_start(self):
    level.broadcast("party", 8)

def on_message(self, message, value):
    if message == "bonus":
        self.stars += value`);
  await b("Close editor").click();
  await b("Object").click();
  await b("Add Cat").click();
  await b("Done").click();
  await b("Edit Code").click();
  await page.locator(".cm-content").click();
  await page.keyboard.insertText(`def on_message(self, message, value):
    if message == "party":
        level.broadcast("bonus", value + 1)`);
  await b("Play level").click();
  await expect(page.locator(".hud")).toContainText("★ 9", { timeout: 10000 });
  await b("Pause").click();
  await expect(page.locator(".overlay pre")).toContainText(
    "Cozy Cats sent “party” to Cat 1 with 8",
  );
  await expect(page.locator(".overlay pre")).toContainText(
    "Cat 1 sent “bonus” to Cozy Cats with 9",
  );
});

test("one on_message handles broadcasts, replies and optional payloads once", async ({ page }) => {
  await page.goto("/");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await b("Edit Code").click();
  const editor = page.locator(".cm-content");
  await addEvent(page, "message");
  await expect(editor).toContainText("def on_message(self, message, value):");
  await editor.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(`def on_start(self):
    level.broadcast("party", 8)
    level.broadcast("ready")
    level.broadcast("pair", 2, 3)

def on_message(self, message, value):
    if message == "points":
        game.stars += value`);
  await b("Close editor").click();
  await b("Object").click();
  await b("Add Cat").click();
  await b("Done").click();
  await b("Edit Code").click();
  await editor.click();
  await page.keyboard.insertText(`def on_party(self, value):
    level.broadcast("points", 100)

def on_message(self, message, value):
    if message == "party":
        level.broadcast("points", value)
    if message == "ready" and value is None:
        level.broadcast("points", 1)
    if message == "pair":
        level.broadcast("points", value[0] + value[1])`);
  await b("Play level").click();
  await expect(page.locator(".hud")).toContainText("★ 14", { timeout: 10000 });
  await b("What happened?").click();
  await expect(page.locator(".historyPanel ol")).toContainText('on_message("party", 8)');
});
