import { expect, test } from "@playwright/test";
import { pickSheet, writeScript } from "./code";

test("a star can change direction and speed without a movement behaviour", async ({ page }) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await b("Edit Code").click();
  await pickSheet(page, "Star");
  await expect(page.getByRole("combobox", { name: "Move forward", exact: true })).toHaveValue(
    "right",
  );
  await expect(page.getByLabel("Speed", { exact: true })).toHaveValue("60");
  await writeScript(page, 'def on_start(self):\n    self.direction = "');
  await page.getByLabel("Choose direction", { exact: true }).selectOption("up");
  await expect(page.locator(".cm-content")).toContainText('self.direction = "up"');
  await writeScript(
    page,
    `def on_start(self):
    if self.points == 8:
        self.move_forward()

def on_update(self):
    if self.points == 8:
        if self.y == 78 and self.direction == "up":
            self.turn_around()
            self.move_forward(60)
        elif self.y == 79 and self.direction == "down":
            show_message("Moved up and back")
            self.points = 0`,
  );
  await pickSheet(page);
  await writeScript(
    page,
    `def on_start(self):
    prize = level.create("Star", 150, 80)
    prize.points = 8
    prize.speed = 120
    prize.direction = "up"`,
  );
  await b("Play level").click();
  await expect(page.locator(".gameMessage")).toHaveText("Moved up and back", { timeout: 9000 });
});

test("a walker lands, detects the ledge, turns and takes one safe step", async ({ page }, info) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/?starter=outpost");
  await b("Edit Code").click();
  await pickSheet(page, "PowerCell");
  await writeScript(
    page,
    `def on_update(self):
    if self.start_x == 200:
        if self.is_on_ground() and not self.can_move_forward():
            self.turn_around()
            self.flip()
        if self.flipped and self.direction == "left" and self.x < 225:
            show_message("Turned on the platform")
            self.flipped = False
        self.move_by(self.speed)`,
  );
  await page.screenshot({ path: info.outputPath("walker.png") });
  await pickSheet(page);
  await writeScript(
    page,
    `def on_start(self):
    cell = level.create("Power Cell", 200, 80)
    cell.speed = 120`,
  );
  await b("Play level").click();
  await expect(page.locator(".gameMessage")).toHaveText("Turned on the platform", {
    timeout: 10000,
  });
  await b("Pause").click();
  await expect(page.locator(".historyPanel ol")).toContainText("changed direction → left");
});
test("object targets, exact contact and visual transforms work together", async ({ page }) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await b("Edit Code").click();
  await writeScript(
    page,
    `def on_start(self):
    a = level.create("Star", 100, 80)
    b = level.create("Star", 200, 80)
    a.rotate_to("up")
    a.rotate_by(90)
    a.flip()
    a.move_towards(145, 80, 60)
    if not a.is_touching(b) and a.x == 101:
        b.x = 102
        a.move_towards(b)
        if a.is_touching(b) and a.x == 102 and a.rotation == 0 and a.flipped:
            show_message("Two different stars")`,
  );
  await b("Play level").click();
  await expect(page.locator(".gameMessage")).toHaveText("Two different stars", { timeout: 9000 });
});
