import { expect, test } from "@playwright/test";
import { writeScript } from "./code";

test("create returns independent live instances before their start callbacks", async ({
  page,
}, info) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await b("Edit Code").click();
  const owner = page.getByLabel("Event sheet", { exact: true });
  await owner.selectOption("Star");
  await writeScript(
    page,
    `def on_start(self):
    if self.points == 7:
        show_message(str(self.rotation) + " degrees, " + str(self.points) + " points")
    if self.points == 9:
        log("other rotation", self.rotation)`,
  );
  await owner.selectOption({ index: 0 });
  await writeScript(
    page,
    `def on_start(self):
    star = level.create("Star", 130, 90)
    star.rotate(90)
    star.points = 7
    second = level.create("Star", 180, 90)
    second.points = 9
    second.rotation = -45
    second.x += 12`,
  );
  await page.screenshot({ path: info.outputPath("create-code.png") });
  await b("Play level").click();
  await expect(page.locator(".gameMessage")).toHaveText("90 degrees, 7 points", { timeout: 9000 });
  await b("Pause").click();
  const log = page.locator(".historyPanel ol");
  await expect(log).toContainText("other rotation -45");
  await expect(log).toContainText("rotated to 90°");
  await b("Stop").click();
  await b("Replay").click();
  await expect(page.locator(".replayEvents")).toContainText("rotated to 90°");
});

test("object choices and completion follow the assigned type", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Edit Code", exact: true }).click();
  await writeScript(page, 'def on_start(self):\n    prize = level.create("');
  await page.getByLabel("Choose object", { exact: true }).selectOption("Star");
  await expect(page.locator(".cm-content")).toContainText('level.create("Star", 120, 80)');
  await writeScript(
    page,
    'def on_start(self):\n    prize = level.create("Star", 120, 80)\n    prize.',
  );
  await page.getByRole("button", { name: "Suggest", exact: true }).click();
  const list = page.locator(".cm-tooltip-autocomplete");
  await expect(list).toContainText("points");
  await expect(list).toContainText("rotate");
});
