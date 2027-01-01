import { expect, type Page, test } from "@playwright/test";
import { addBehaviour, pickSheet, writeScript } from "./code";

function button(page: Page, name: string) {
  return page.getByRole("button", { name, exact: true });
}
test("editable literals play as shown, survive reload and become separate Python blocks", async ({
  page,
}, info) => {
  const b = (name: string) => button(page, name);
  await page.goto("/");
  // Start on the ground-level star. Holding Right can also collect the
  // five-point bunny before the next browser assertion sees the score.
  await b("Open level Sunny Meadow").click();
  await b("Inspect Cat 1 in Sunny Meadow").click();
  const x = page.getByLabel("X", { exact: true });
  await x.fill("86");
  await x.press("Enter");
  await b("Edit Type Code").click();
  await pickSheet(page, "Star");
  const points = page.getByLabel("Points", { exact: true });
  await points.fill("7");
  await points.press("Enter");
  await addBehaviour(page, "Face");
  await page.getByLabel("Direction", { exact: true }).selectOption("90");
  await expect(page.locator(".gameTitle small")).toHaveText("Saved in this browser");
  await page.reload();
  await b("Edit Code").click();
  await pickSheet(page, "Star");
  await expect(points).toHaveValue("7");
  await expect(page.getByLabel("Direction", { exact: true })).toHaveValue("90");
  await page.screenshot({ path: info.outputPath("star-presets.png") });
  await b("Play level").click();
  await expect(page.locator(".hud span").first()).toHaveText("★ 7", { timeout: 10000 });
  await b("Stop").click();
  if (!(await page.locator(".sheetOwner").isVisible())) await b("Edit Code").click();
  await pickSheet(page, "Star");
  await b("Edit as Python").first().click();
  await expect(page.locator(".cm-content")).toContainText("game.stars += 7");
  await b("Edit as Python").click();
  await expect(page.locator(".cm-content")).toContainText("self.rotate_to(90)");
  await b("Undo").click();
  await expect(page.getByLabel("Direction", { exact: true })).toHaveValue("90");
});

test("Shoot supplies controls, a projectile and an independent reload timer", async ({
  page,
}, info) => {
  const b = (name: string) => button(page, name);
  await page.goto("/");
  await b("Edit Code").click();
  await pickSheet(page, "Cat");
  await addBehaviour(page, "Shoot");
  await page.getByLabel("Projectile", { exact: true }).selectOption("Mushroom");
  await page.getByLabel("Reload seconds").fill("0.6");
  await page.getByLabel("Reload seconds").press("Enter");
  await page.screenshot({ path: info.outputPath("shoot.png") });
  await b("Play level").click();
  await expect(page.locator(".hud")).toHaveText(/★ 0/);
  await page.waitForTimeout(900);
  await b("B").click();
  await b("B").click();
  await page.waitForTimeout(1400);
  await b("B").click();
  await page.waitForTimeout(350);
  await b("Replay").click();
  const history = page.locator(".replayEvents ol");
  await expect(history).toContainText("Mushroom 2 appeared");
  await expect(history).toContainText("Mushroom 3 appeared");
  await expect(history).not.toContainText("Mushroom 4 appeared");
  await expect(history).toContainText('start_timer("reload", 0.6)');
});

test("held keys repeat every tick and Start properties are suggested and diagnosed", async ({
  page,
}) => {
  const b = (name: string) => button(page, name);
  await page.goto("/?starter=outpost");
  await b("Edit Code").click();
  await writeScript(
    page,
    `def on_start(self):
    self.steps = 0

def on_start(self):
    self.steps = 1`,
  );
  await expect(page.getByText(/Two Start blocks set self.steps/).first()).toBeVisible();
  await writeScript(
    page,
    `def on_start(self):
    self.steps = 0

def on_key_pressed(self, key):
    if key == "right":
        self.ste`,
  );
  await expect(page.locator(".cm-tooltip-autocomplete")).toContainText("steps");
  await page.keyboard.press("Escape");
  await writeScript(
    page,
    `def on_start(self):
    self.steps = 0

def on_key_pressed(self, key):
    if key == "right":
        self.steps += 1
        if self.steps == 4:
            show_message("Four steps")`,
  );
  await b("Play level").click();
  await expect(page.locator(".hud")).toBeVisible();
  await page.keyboard.down("ArrowRight");
  await expect(page.locator(".gameMessage")).toHaveText("Four steps", { timeout: 9000 });
  await page.keyboard.up("ArrowRight");
});

test("movement helpers work in Python and stop exactly at the target", async ({ page }) => {
  await page.goto("/?starter=outpost");
  await button(page, "Edit Code").click();
  await writeScript(
    page,
    `def on_start(self):
    one = per_tick(60)
    right = step_towards(0, 50, 120)
    left = step_towards(5, 4, 120)
    if one == 1 and right == 2 and left == -1:
        show_message("Target reached")`,
  );
  await button(page, "Play level").click();
  await expect(page.locator(".gameMessage")).toHaveText("Target reached", { timeout: 10000 });
});

test("Slide around obstacles works alongside free movement at a map corner", async ({
  page,
  isMobile,
}, info) => {
  const b = (name: string) => button(page, name);
  await page.goto("/?starter=garden");
  await b("Open level Find the fish").click();
  await b("Inspect Cat 1 in Find the fish").click();
  // The wall ends at y=144. The player's 18px body overlaps its corner by 3px.
  const y = page.getByLabel("Y", { exact: true });
  await y.fill("159");
  await y.press("Enter");
  await b("Edit Type Code").click();
  await addBehaviour(page, "Slide around obstacles");
  await expect(b("Delete Player - Free Movement")).toBeVisible();
  await expect(b("Delete Slide around obstacles")).toBeVisible();
  await page.screenshot({ path: info.outputPath("slide.png") });
  await writeScript(
    page,
    `def on_update(self):
    if self.x > 136 and self.y == 162:
        show_message("Past the corner")`,
  );
  await b("Play level").click();
  await expect(page.locator(".hud")).toBeVisible();
  if (isMobile) {
    await b("right").hover();
    await page.mouse.down();
  } else await page.keyboard.down("ArrowRight");
  await expect(page.getByText("Past the corner", { exact: true })).toBeVisible({ timeout: 12000 });
  if (isMobile) await page.mouse.up();
  else await page.keyboard.up("ArrowRight");
});
