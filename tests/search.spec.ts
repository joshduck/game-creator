import { expect, type Page, test } from "@playwright/test";

const controls = (page: Page) => {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const script = page.locator(".cm-content");
  const replace = async (text: string) => {
    await script.click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.insertText(text);
  };
  const search = page.getByLabel("Search methods");
  const result = (name: string) =>
    page.locator(".searchResults button.match").filter({ hasText: name }).first();
  return { button, script, replace, search, result };
};
test("code search navigates to game, levels, classes, copies, and custom functions", async ({
  page,
}) => {
  const { button, search, result, script, replace } = controls(page);
  await page.goto("/?classic=1&starter=outpost");
  await button("Game").click();
  await button("Python").click();
  await replace("def count_cells():\n    return game.cells");
  await search.fill("Security Bot 2 pause");
  await result("pause_patrol").click();
  await expect(page.locator(".codeBar")).toContainText("Security Bot 2");
  await expect(page.locator(".highlight")).toContainText("self.pause_patrol()");
  await expect(page.locator(".inspector")).toContainText("Security Bot 2");
  await search.fill("Power Cell on_collision");
  await result("Object · Power Cell").click();
  await expect(page.locator(".cm-activeLine")).toContainText("on_collision");
  await search.fill("level create");
  await result("Level · Launch district").click();
  await expect(page.locator(".scriptTitle")).toContainText("Level · Launch district");
  await expect(page.locator(".highlight")).toContainText("create");
  await search.fill("game count_cells");
  await result("Game · Outpost Dash").click();
  await expect(page.locator(".cm-activeLine")).toContainText("count_cells");
  await expect(script).toContainText("return game.cells");
  await search.fill("player jump");
  await expect(result("jump(400)")).toContainText("From Player");
});

test("Tools and suggestions identify behaviour fields in settings and Python", async ({ page }) => {
  const { button, script } = controls(page);
  await page.goto("/?classic=1&starter=outpost");
  await button("Security Bot").click();
  await button("Python").click();
  await page.getByLabel("Search methods").click();
  const member = (s: string) => page.locator(".reference .lesson").filter({ hasText: s }).first();
  await expect(member("self.speed")).toContainText("From Patrol");
  await expect(member("self.pause_patrol")).toContainText("From Patrol");
  await expect(page.locator(".reference")).not.toContainText("_behavior(");
  await page.keyboard.press("Escape");
  await script.click();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.press("Enter");
  await page.keyboard.type("self.pau");
  const list = page.locator(".cm-tooltip-autocomplete");
  await expect(list).toContainText("From Patrol");
  await list.locator("li").first().click();
  await expect(script).toContainText("self.pause_patrol()");
  await button("Remove Patrol").click();
  await button("Python").click();
  await page.getByLabel("Search methods").click();
  await expect(member("self.pause_patrol")).toHaveCount(0);
  await button("Power Cell").click();
  await page.getByLabel("Search methods").click();
  await expect(member("self.pause_patrol")).toHaveCount(0);
  await button("Canvas").click();
  await page.getByLabel("Add behavior").selectOption("Patrol");
  await button("Python").click();
  await page.getByLabel("Search methods").click();
  await expect(member("self.range")).toContainText("From Patrol");
  await button("Vanguard").click();
  await page.getByLabel("Search methods").click();
  await expect(member("self.jump(")).toContainText("From Player");
  await expect(member("self.energy")).not.toContainText("From Player");
});

test("a new Patrol supplies speed immediately and can pause and resume", async ({ page }) => {
  const { button, replace } = controls(page);
  await page.goto("/?classic=1&starter=outpost");
  await button("Security Bot").click();
  await button("Python").click();
  await replace(`def on_start(self):
    self.speed += 10
    self.pause_patrol()
    self.after(0.3, "walk")

def on_message(self, message, value):
    self.resume_patrol()
    log("walking", self.speed)
    show_message("Patrol resumed")`);
  await button("Run").click();
  await expect(page.locator(".hud")).toBeVisible();
  await expect(page.locator(".gameMessage")).toHaveText("Patrol resumed", { timeout: 10000 });
  await button("Stop").click();
  await button("Log").click();
  const log = page.locator(".runLog");
  await expect(log).toContainText("Security Bot 1 paused Patrol");
  await expect(log).toContainText("Security Bot 1 resumed Patrol");
  await expect(log).toContainText("walking 36");
});

test("collision suggestions include owners and origins from different configured behaviours", async ({
  page,
}) => {
  const { button, replace } = controls(page);
  await page.goto("/?classic=1&starter=outpost");
  await button("Power Cell").click();
  await button("Python").click();
  await replace("def on_collision(self, other):\n    ");
  await button("other.").click();
  const list = page.locator(".cm-tooltip-autocomplete");
  const range = list
    .locator("li")
    .filter({ hasText: "Security Bot only" })
    .filter({ hasText: "range" })
    .first();
  await expect(range).toContainText("From Patrol");
  const speed = list
    .locator("li")
    .filter({ hasText: /^speed/ })
    .first();
  await expect(speed).toContainText("From Player");
  await expect(speed).toContainText("From Patrol");
});
