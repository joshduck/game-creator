import { expect, test } from "@playwright/test";

test("message delivery, real Python and project persistence", async ({ page }) => {
  await page.goto("/");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await b("Python").click();
  await page.getByLabel("Try a recipe").selectOption("3");
  await expect(page.locator(".cm-content")).toContainText("on_bonus");
  await b("Run").click();
  await expect(page.locator(".hud")).toContainText("★ 4", { timeout: 10000 });
  await b("Pause").click();
  await expect(page.locator("pre")).toContainText("bonus");
  await b("Stop").click();
  await b("Canvas").click();
  await expect(page.locator(".saved")).toHaveText("Saved");
  await page.reload();
  await b("Play").click();
  await expect(page.locator(".hud")).toContainText("★ 4", { timeout: 10000 });
  await b("Stop").click();
});
test("script errors and loops leave the editor usable", async ({ page }) => {
  await page.goto("/");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await b("Python").click();
  for (const [code, error] of [
    ["def on_start():\n    broken_name()", /NameError/],
    ["while True:\n    pass", /long-running script/],
  ] as const) {
    await page.locator(".cm-content").click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.insertText(code);
    await b("Run").click();
    await expect(page.locator(".player .overlay")).toContainText(error, { timeout: 9000 });
    await b("Stop").click();
    await expect(page.locator(".cm-content")).toBeVisible();
  }
  await b("Canvas").click();
  await expect(b("Undo")).toBeEnabled();
});
test("independent receiver state and object event", async ({ page }) => {
  await page.goto("/");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await b("Python").click();
  await page.getByLabel("Script owner").selectOption("Cat");
  await page.locator(".cm-content").click();
  await page.keyboard.insertText(
    "def on_start():\n    self.hearts = 5\n\ndef on_jump():\n    game.score += self.hearts",
  );
  await b("Run").click();
  await expect(page.locator(".hud")).toContainText("♥ 5", { timeout: 10000 });
  await b("jump").click();
  await expect(page.locator(".hud")).toContainText("★ 5");
});

test("an independent send every frame can change levels, while a recursive send pauses", async ({
  page,
}) => {
  test.setTimeout(45000);
  await page.goto("/");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await b("Python").click();
  async function run(text: string) {
    await page.locator(".cm-content").click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.insertText(text);
    await b("Run").click();
  }
  await run(`def on_update():
    self.send("pulse", 1)

def on_pulse(amount):
    self.score += amount
    if self.score == 125:
        game.load_level("Sunset Grove")`);
  await expect(page.locator(".playerBar strong")).toHaveText("Sunset Grove", { timeout: 16000 });
  await b("Stop").click();
  await run(`def on_start():
    game.send("echo")

def on_echo():
    game.send("echo")`);
  await expect(page.locator(".overlay")).toContainText("keeps triggering itself", {
    timeout: 16000,
  });
  await b("Stop").click();
  await expect(page.locator(".cm-content")).toBeVisible();
});

test("broadcast reaches only listening objects and traces a direct reply with its value", async ({
  page,
}) => {
  await page.goto("/");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await b("Python").click();
  await page.locator(".cm-content").click();
  await page.keyboard.insertText(`def on_start():
    level.broadcast("party", 8)

def on_bonus(amount):
    self.score += amount`);
  await page.getByLabel("Script owner").selectOption("Cat");
  await page.locator(".cm-content").click();
  await page.keyboard.insertText(`def on_party(points):
    game.send("bonus", points + 1)`);
  await b("Run").click();
  await expect(page.locator(".hud")).toContainText("★ 9", { timeout: 10000 });
  await b("Pause").click();
  await expect(page.locator("pre")).toContainText("Cozy Cats sent “party” to Cat 1 with 8");
  await expect(page.locator("pre")).toContainText("Cat 1 sent “bonus” to Cozy Cats with 9");
});
