import { expect, test } from "@playwright/test";

test("a scripted bunny can use a property to decide how many points to give", async ({
  page,
  isMobile,
}) => {
  await page.goto("/?classic=1");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  if (isMobile) await b("Bunny").tap();
  else await b("Bunny").click();
  await b("Python").click();
  await expect(page.locator(".cm-content")).toContainText("on_collision(self, other)");
  await page.locator(".cm-content").click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(
    "def on_collision(self, other):\n    if other is player:\n        game.stars += 8",
  );
  await b("Run").click();
  await expect(page.locator(".hud")).toBeVisible();
  await page.keyboard.down("ArrowRight");
  await expect(page.locator(".hud")).toContainText("★ 9", { timeout: 10000 });
  await page.keyboard.up("ArrowRight");
  await b("Stop").click();
  await b("Canvas").click();
  await b("Add property").click();
  await page.getByLabel("Property name").fill("gift");
  await page.getByLabel("Starting value").fill("16");
  await b("Create property").click();
  await b("Open Python").click();
  await page.locator(".cm-content").click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(
    "def on_collision(self, other):\n    if other is player:\n        game.stars += self.gift",
  );
  await b("Run").click();
  await expect(page.locator(".hud")).toBeVisible();
  await page.keyboard.down("ArrowRight");
  await expect(page.locator(".hud")).toContainText("★ 17", { timeout: 10000 });
  await page.keyboard.up("ArrowRight");
  await b("Stop").click();
});

test("try the turtle in Garden Trail, then change the first star into a hazard", async ({
  page,
}) => {
  await page.goto("/?classic=1");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await b("Files").click();
  await b("Garden Trail").click();
  await b("Turtle").click();
  await b("Play").click();
  await expect(page.locator(".hud")).toBeVisible();
  await page.keyboard.down("ArrowRight");
  await expect(page.locator(".hud")).toContainText("Shields 4", { timeout: 10000 });
  await page.keyboard.up("ArrowRight");
  await b("Stop").click();
  await b("Files").click();
  await b("Cozy Cats").click();
  // Isolate the star from the bonus farther along the path. A delayed
  // keyboard release on a busy tablet may otherwise reach the bunny too.
  await b("Bunny").click();
  await b("Bunny 1").click();
  await b("Delete").click();
  await b("Star").click();
  await b("Remove Collect").click();
  await page.getByLabel("Add behavior").selectOption("Hazard");
  await b("Play").click();
  await expect(page.locator(".hud")).toBeVisible();
  await page.keyboard.down("ArrowRight");
  await expect(page.locator(".hud")).toContainText("Shields 2", { timeout: 10000 });
  await page.keyboard.up("ArrowRight");
  await expect(page.locator(".hud")).toContainText("★ 0");
});
