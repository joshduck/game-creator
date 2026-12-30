import { expect, type Page, test } from "@playwright/test";
import { addBehaviour, pickSheet, writeScript } from "./code";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await button(page, "Edit Code").click();
});
test("a moving object can aim, stop, test points and read its appearance and clock", async ({
  page,
}) => {
  await writeScript(
    page,
    `def on_start(self):
    tree = level.get_object("Pine 1")
    assert tree.angle_to(tree.x, 0) == 0
    assert tree.angle_to(100, tree.y) == 90
    assert tree.is_touching_point(tree.x, tree.y)
    assert not tree.is_touching_point(-100, -100)
    tree.set_speed(90, 80)
    assert tree.speed_x == 80 and tree.speed_y == 0
    tree.stop()
    tree.opacity = 50
    tree.scale = 2
    self.start_timer("look", 0.1)

def on_timer(self, timer):
    tree = level.get_object("Pine 1")
    assert tree.opacity == 50 and tree.scale == 2
    assert tree.speed_x == 0
    assert 1 <= tree.frame <= tree.frame_count
    assert level.time >= 0.09
    show_message("Ready")`,
  );
  await button(page, "Play level").click();
  await expect(page.locator(".gameMessage")).toHaveText("Ready", { timeout: 9000 });
});
test("patrol variants and hazard show the actual rules", async ({ page }, info) => {
  await pickSheet(page, "Mushroom");
  await addBehaviour(page, "Patrol - Up and down");
  const rules = page.locator(".ruleStack");
  await expect(rules).toContainText("self.top_limit");
  await addBehaviour(page, "Patrol - All directions");
  await button(page, "Replace with Patrol - All directions").click();
  await expect(rules).toContainText("self.can_move_by");
  await addBehaviour(page, "Hazard");
  await expect(rules).toContainText("player.safe_until = level.time");
  await page.screenshot({ path: info.outputPath("patrol-choices.png") });
  await pickSheet(page);
  await writeScript(
    page,
    `def on_start(self):
    self.start_timer("look", 0.25)
def on_timer(self, timer):
    if level.get_object("Mushroom 1").x > 321:
        show_message("Patrolling")`,
  );
  await button(page, "Play level").click();
  await expect(page.locator(".gameMessage")).toHaveText("Patrolling", { timeout: 9000 });
});
