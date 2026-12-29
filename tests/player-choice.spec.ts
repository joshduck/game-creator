import { expect, type Page, test } from "@playwright/test";
import { addEvent, pickSheet, writeScript } from "./code";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

test("Start assigns the shared player and a missing player is safe", async ({ page }) => {
  const b = (name: string) => button(page, name);
  await page.goto("/");
  await b("Open level Sunny Meadow").click();
  await expect(page.getByLabel("Level player", { exact: true })).toHaveCount(0);
  await b("Inspect Cat 1 in Sunny Meadow").click();
  await b("Delete").click();
  await b("Game").click();
  await b("Edit Code").click();
  await pickSheet(page, "Mushroom");
  await page.getByLabel("Add behaviour").selectOption({ label: "Move towards player" });
  await writeScript(
    page,
    `def on_update(self):
    if not player and level.player is player and self != player and self.x == self.start_x:
        show_message("Waiting here")`,
  );
  await b("Play level").click();
  await expect(page.locator(".gameMessage")).toHaveText("Waiting here", { timeout: 10000 });
  await b("Stop").click();
  await writeScript(
    page,
    `def on_start(self):
    level.player = self
    if player is self and level.player is self:
        level.player = None
        if not player and level.player is player:
            level.player = self
            show_message("I am the player")`,
  );
  await b("Play level").click();
  await expect(page.locator(".gameMessage")).toHaveText("I am the player", { timeout: 10000 });
});

test("walls fire once per approach. Speed, bounds and flash work after conversion", async ({
  page,
}, info) => {
  const b = (name: string) => button(page, name);
  await page.goto("/");
  await b("Edit Code").click();
  await pickSheet(page, "Cat");
  await expect(page.locator(".ruleStack")).toContainText("Player - Platform");
  await page.screenshot({ path: info.outputPath("platform-keys.png") });
  await b("Edit as Python").click();
  await addEvent(page, "touch_wall");
  await expect(page.locator(".cm-content")).toContainText("def on_touch_wall(self, side):");
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.insertText(`

    if side == "left" and self.left < 10:
        self.flash(0.5)
        game.stars += 1
        show_message("At the wall")

def on_start(self):
    self.left = level.left + 10
    self.bottom = 160
    if self.top + self.height == self.bottom and self.right == self.left + self.width:
        self.speed_y = 30
        if self.is_falling():
            show_message("Falling")`);
  await b("Play level").click();
  await expect(page.locator(".gameMessage")).toHaveText("Falling", { timeout: 10000 });
  await page.keyboard.down("ArrowLeft");
  await expect(page.locator(".gameMessage")).toHaveText("At the wall", { timeout: 10000 });
  await page.waitForTimeout(250);
  await page.keyboard.up("ArrowLeft");
  await expect(page.locator(".hud")).toContainText("★ 1");
  await b("Replay").click();
  await expect(page.locator(".replayEvents")).toContainText("called flash(0.5)");
});

test("the cursor shows level coordinates and a converted flag brings the player back", async ({
  page,
}) => {
  const b = (name: string) => button(page, name);
  await page.goto("/");
  await b("Select").click();
  const canvas = page.locator("[data-stage]");
  // WebKit truncates hover coordinates. Aim at the nearest screen pixel
  // so a fractional canvas centre still maps to the exact middle of the level.
  const box = await canvas.boundingBox();
  if (!box) throw Error("Missing level canvas");
  await page.mouse.move(Math.round(box.x + box.width / 2), Math.round(box.y + box.height / 2));
  await expect(page.locator(".mapCoordinates")).toHaveText("x 192 y 108");
  await b("Game properties").click();
  await b("Edit Code").click();
  await pickSheet(page, "Mushroom");
  await page.getByLabel("Add behaviour").selectOption("Checkpoint");
  await b("Edit as Python").click();
  await expect(page.locator(".cm-content")).toContainText(
    "player.move_to(level.respawn_x, level.respawn_y)",
  );
  await pickSheet(page);
  await writeScript(
    page,
    `def on_start(self):
    level.create("Mushroom", 48, 176)
    player.move_to(48, 176)
    self.start_timer("fall", 0.4)

def on_timer(self, timer):
    if timer == "fall":
        player.move_to(120, level.bottom + 2)
        self.start_timer("check", 0.2)
    elif player.x == 48 and player.y == 176:
        show_message("Back at the flag")`,
  );
  await b("Play level").click();
  await expect(page.locator(".gameMessage")).toHaveText("Back at the flag", { timeout: 10000 });
});

test("drift wraps in Python with pixels per second and edge positions", async ({ page }) => {
  const b = (name: string) => button(page, name);
  await page.goto("/");
  await b("Edit Code").click();
  await pickSheet(page, "Mushroom");
  await page.getByLabel("Add behaviour").selectOption("Drift - Wrap");
  await expect(page.getByLabel("At the edge")).toHaveCount(0);
  await b("Edit as Python").click();
  await expect(page.locator(".cm-content")).toContainText("self.left = level.left");
  await pickSheet(page);
  await writeScript(
    page,
    `def on_start(self):
    global ball
    ball = level.create("Mushroom", level.right - 16, 80)
    ball.speed_x = 120

def on_update(self):
    if ball.left < 5 and ball.speed_x == 120:
        show_message("Wrapped")`,
  );
  await b("Play level").click();
  await expect(page.locator(".gameMessage")).toHaveText("Wrapped", { timeout: 10000 });
});

for (const movement of ["Player - Platform", "Player - Free Movement"]) {
  test(movement + " sends keys to the chosen cat only, even after conversion", async ({ page }) => {
    const b = (name: string) => button(page, name);
    await page.goto("/");
    await b("Open level Sunny Meadow").click();
    await b("Inspect Cat 1 in Sunny Meadow").click();
    await b("Duplicate").click();
    await expect(b("Make this the player")).toHaveCount(0);
    await b("Edit Type Code").click();
    if (movement === "Player - Free Movement") {
      await page.getByLabel("Add behaviour").selectOption({ label: movement });
      await b("Replace with " + movement).click();
    }
    await expect(page.locator(".ruleStack")).not.toContainText("self is not player");
    await b("Edit as Python").click();
    const script = page.locator(".cm-content");
    await expect(script).toContainText("level.player = self");
    await expect(script).toContainText("def on_key_pressed(self, key)");
    await expect(script).not.toContainText("self is not player");
    await script.focus();
    await page.keyboard.press("ControlOrMeta+End");
    await page.keyboard.insertText(`

def on_key_pressed(self, key):
    if self.instance_name == "Cat 2":
        game.shields = 1000
    if self.instance_name == "Cat 1" and self.x > 80:
        show_message("Cat 1 moved")`);
    await expect(script).toContainText("Cat 1 moved");
    await b("Play level").click();
    await expect(page.locator(".hud")).toBeVisible();
    await page.keyboard.down("ArrowRight");
    await expect(page.locator(".gameMessage")).toHaveText("Cat 1 moved", { timeout: 10000 });
    await page.keyboard.up("ArrowRight");
    await expect(page.locator(".hud")).not.toContainText("1000");
  });
}
