import { expect, type Page, test } from "@playwright/test";
import { pickSheet, writeScript } from "./code";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await button(page, "Edit Code").click();
});
test("instance indexes include scenery, preserve identity and track creation and removal", async ({
  page,
}) => {
  await writeScript(
    page,
    `def on_start(self):
    assert level.get_object("Cat 1") is player
    assert level.get_object("Pine 1").type_name == "Pine"
    assert level.get_object("Missing") is None
    stars = level.get_objects("Star")
    assert len(stars) == 7
    for star in stars:
        star.destroy()
    assert not level.get_objects("Star")
    assert level.get_object("Star 1") is None
    star = level.create("Star", 100, 20)
    star.rotation = 90
    assert level.get_object(star.instance_name) is star
    self.start_timer("check", 0.1)

def on_timer(self, timer):
    assert level.get_objects("Star")[0].rotation == 90
    show_message("Found them")`,
  );
  await button(page, "Play level").click();
  await expect(page.locator(".gameMessage")).toHaveText("Found them", { timeout: 9000 });
});
test("lookup variables and loops suggest the right properties", async ({ page }, info) => {
  for (const code of [
    'star = level.get_object("Star 1")\n    star.poi',
    'for star in level.get_objects("Star"):\n        star.poi',
  ]) {
    await writeScript(page, "def on_start(self):\n    " + code);
    await button(page, "Suggest").click();
    await expect(page.locator(".cm-tooltip-autocomplete")).toContainText("points");
    await page.screenshot({ path: info.outputPath("type-hints.png") });
    await page.keyboard.press("Escape");
  }
});

test("collect gives the same reward and removes the same star after conversion", async ({
  page,
}) => {
  await writeScript(
    page,
    `def on_start(self):
    player.move_to(86, 176)
    self.start_timer("check", 0.3)

def on_timer(self, timer):
    show_message(str(game.stars) + " collected, " + str(len(level.get_objects("Star"))) + " left")`,
  );
  for (const converted of [false, true]) {
    if (converted) {
      if (!(await page.locator(".sheetOwner").isVisible())) await button(page, "Edit Code").click();
      await pickSheet(page, "Star");
      await button(page, "Edit as Python").first().click();
    }
    await button(page, "Play level").click();
    await expect(page.locator(".gameMessage")).toHaveText("1 collected, 6 left", { timeout: 9000 });
    await button(page, "Stop").click();
  }
});

test("typos, missing parentheses and assignments have safe fixes", async ({ page }, info) => {
  await pickSheet(page, "Cat");
  for (const [code, fix, after] of [
    ["self.speeed_x = 5", "speed_x", "self.speed_x = 5"],
    ["self.stop", "stop()", "self.stop()"],
    ["self.visible()", "visible", "self.visible"],
    ["self.x == 10", "=", "self.x = 10"],
    ["game.get_objects()", "level.get_objects", "level.get_objects()"],
  ] as const) {
    await writeScript(page, "def on_update(self):\n    " + code);
    await page.locator(".sheetFeedback .note").click();
    await page
      .locator(".cm-tooltip-autocomplete")
      .getByText("Use " + fix, { exact: true })
      .click();
    await expect(page.locator(".cm-content")).toContainText(after);
    await expect(page.locator(".note")).toHaveCount(0);
  }
  await writeScript(page, 'def on_update(self):\n    self.speed_y = "fast"');
  await expect(page.locator(".note")).toContainText("needs a number");
  await writeScript(page, 'def on_update(self):\n    door = level.get_object("Dor 1")');
  await expect(page.locator(".note")).toContainText("Sunny Meadow");
  await page.screenshot({ path: info.outputPath("advice.png") });
});
