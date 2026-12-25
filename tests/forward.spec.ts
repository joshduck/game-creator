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
