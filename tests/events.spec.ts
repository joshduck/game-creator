import { expect, test } from "@playwright/test";

test("learn from a scripted bunny, then override its reward without doubling the code", async ({
  page,
  isMobile,
}) => {
  await page.goto("/");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  if (isMobile) await b("Events").tap();
  else await b("Events").click();
  await expect(page.getByLabel("Event object")).toHaveValue("Bunny");
  await b("Edit collision").click();
  await expect(page.locator(".cm-content")).toContainText("on_collision(other)");
  await page.locator(".cm-content").click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(
    "def on_collision(other):\n    if other is player:\n        game.score += 8",
  );
  await b("Run").click();
  await expect(page.locator(".hud")).toBeVisible();
  await page.keyboard.down("ArrowRight");
  await expect(page.locator(".hud")).toContainText("★ 9", { timeout: 10000 });
  await page.keyboard.up("ArrowRight");
  await b("Stop").click();
  await b("Close code").click();
  await page.getByLabel("On contact").selectOption("Reward");
  await page.getByLabel("Points").fill("16");
  await page.getByLabel("Points").press("Enter");
  await b("Test events").click();
  await expect(page.locator(".hud")).toBeVisible();
  await page.keyboard.down("ArrowRight");
  await expect(page.locator(".hud")).toContainText("★ 17", { timeout: 10000 });
  await page.keyboard.up("ArrowRight");
  await b("Stop").click();
  await b("Use my Python").click();
  await b("Edit collision").click();
  await expect(page.locator(".cm-content")).toContainText("+= 8");
});

test("try the turtle in Garden Trail, then change the first star into a hazard", async ({
  page,
}) => {
  await page.goto("/");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await b("Files").click();
  await b("Garden Trail").click();
  await b("Events").click();
  await expect(page.getByLabel("Event object")).toHaveValue("Turtle");
  await b("Test events").click();
  await expect(page.locator(".hud")).toBeVisible();
  await page.keyboard.down("ArrowRight");
  await expect(page.locator(".hud")).toContainText("♥ 4", { timeout: 10000 });
  await page.keyboard.up("ArrowRight");
  await b("Stop").click();
  await b("Files").click();
  await b("Cozy Cats").click();
  await b("Events").click();
  // Isolate the star from the bonus farther along the path. A delayed
  // keyboard release on a busy tablet may otherwise reach the bunny too.
  await page.getByLabel("Event object").selectOption("Bunny");
  await page.getByLabel("On contact").selectOption("Ignore");
  await page.getByLabel("Event object").selectOption("Star");
  await page.getByLabel("On contact").selectOption("Hurt");
  await b("Test events").click();
  await expect(page.locator(".hud")).toBeVisible();
  await page.keyboard.down("ArrowRight");
  await expect(page.locator(".hud")).toContainText("♥ 2", { timeout: 10000 });
  await page.keyboard.up("ArrowRight");
  await expect(page.locator(".hud")).toContainText("★ 0");
});
