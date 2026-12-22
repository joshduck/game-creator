import { expect, test } from "@playwright/test";

test("learn from a scripted bunny, then override its reward without doubling the code", async ({
  page,
  isMobile,
}) => {
  await page.goto("/");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  if (isMobile) await b("Bunny").tap();
  else await b("Bunny").click();
  await b("Python").click();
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
  await b("Canvas").click();
  await page.getByLabel("On contact").selectOption("Reward");
  await page.getByLabel("Points").fill("16");
  await page.getByLabel("Points").press("Enter");
  await b("Play").click();
  await expect(page.locator(".hud")).toBeVisible();
  await page.keyboard.down("ArrowRight");
  await expect(page.locator(".hud")).toContainText("★ 17", { timeout: 10000 });
  await page.keyboard.up("ArrowRight");
  await b("Stop").click();
  await page.getByLabel("On contact").selectOption("Script");
  await b("Python").click();
  await expect(page.locator(".cm-content")).toContainText("+= 8");
});

test("try the turtle in Garden Trail, then change the first star into a hazard", async ({
  page,
}) => {
  await page.goto("/");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await b("Files").click();
  await b("Garden Trail").click();
  await b("Turtle").click();
  await b("Play").click();
  await expect(page.locator(".hud")).toBeVisible();
  await page.keyboard.down("ArrowRight");
  await expect(page.locator(".hud")).toContainText("♥ 4", { timeout: 10000 });
  await page.keyboard.up("ArrowRight");
  await b("Stop").click();
  await b("Files").click();
  await b("Cozy Cats").click();
  // Isolate the star from the bonus farther along the path. A delayed
  // keyboard release on a busy tablet may otherwise reach the bunny too.
  await b("Bunny").click();
  await page.getByLabel("On contact").selectOption("Ignore");
  await b("Star").click();
  await b("Remove Collect").click();
  await page.getByLabel("Add behavior").selectOption("Hazard");
  await b("Play").click();
  await expect(page.locator(".hud")).toBeVisible();
  await page.keyboard.down("ArrowRight");
  await expect(page.locator(".hud")).toContainText("♥ 2", { timeout: 10000 });
  await page.keyboard.up("ArrowRight");
  await expect(page.locator(".hud")).toContainText("★ 0");
});
