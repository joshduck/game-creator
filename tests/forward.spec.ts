import { expect, test } from "@playwright/test";
import { pickSheet, writeScript } from "./code";

test("start blocks share local state, timers belong to each instance and can be cancelled", async ({
  page,
}) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await b("Edit Code").click();
  await pickSheet(page, "Star");
  await writeScript(
    page,
    `def on_start(self):
    self.count = 2

def on_start(self):
    self.count += 3
    if self.points == 8:
        self.start_timer("cancelled", 0.05)
        self.stop_timer("cancelled")
        self.start_timer("go", 0.25)
        self.speed_x = 60

def on_timer(self, timer):
    if timer == "cancelled":
        self.count = 0
    elif self.x > 150 and self.count == 5:
        show_message("Ready to go")`,
  );
  await pickSheet(page);
  await writeScript(
    page,
    `def on_start(self):
    prize = level.create("Star", 150, 80)
    prize.points = 8`,
  );
  await b("Play level").click();
  await expect(page.locator(".gameMessage")).toHaveText("Ready to go", { timeout: 9000 });
  await b("Pause").click();
  await expect(page.locator(".historyPanel ol")).not.toContainText("Star 1 ran its timer");
});

test("a walker lands, detects the ledge, turns and takes one safe step", async ({ page }, info) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/?starter=outpost");
  await b("Edit Code").click();
  await pickSheet(page, "PowerCell");
  await writeScript(
    page,
    `def on_start(self):
    self.step = 0

def on_land(self):
    self.step = 2

def on_update(self):
    if self.start_x == 200:
        if self.is_on_ground() and self.is_at_edge(self.step):
            self.step = -self.step
            self.flip()
        if self.flipped and self.step < 0 and self.x < 225:
            show_message("Turned on the platform")
            self.flipped = False
        self.move_by(self.step, 0)`,
  );
  await page.screenshot({ path: info.outputPath("walker.png") });
  await pickSheet(page);
  await writeScript(
    page,
    `def on_start(self):
    cell = level.create("Power Cell", 200, 80)
    cell.gravity = True`,
  );
  await b("Play level").click();
  await expect(page.locator(".gameMessage")).toHaveText("Turned on the platform", {
    timeout: 10000,
  });
  await b("Pause").click();
  await expect(page.locator(".historyPanel ol")).toContainText("changed step → -2");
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
        a.move_towards(b.x, b.y, 60)
        if a.is_touching(b) and a.x == 102 and a.rotation == 90 and a.flipped:
            show_message("Two different stars")`,
  );
  await b("Play level").click();
  await expect(page.locator(".gameMessage")).toHaveText("Two different stars", { timeout: 9000 });
});
