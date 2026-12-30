import { expect, test } from "@playwright/test";

test("the panel explains shared behaviour, collision code and single-copy changes", async ({
  page,
  isMobile,
}) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  const tap = (name: string) => (isMobile ? b(name).tap() : b(name).click());
  await page.goto("/?classic=1&starter=outpost");
  await expect(b("Play from start")).toHaveCount(0);
  await tap("Security Bot");
  const add = page.getByLabel("Add behavior");
  await expect(add).toBeInViewport({ ratio: 0.99 });
  await expect(add.locator('option[value="Player"]')).toContainText("Replaces Hazard and Stomp");
  await add.selectOption("Walk towards player");
  await expect(b("Remove Hazard")).toBeVisible();
  await tap("Security Bot 2");
  await expect(page.locator(".typeLink")).toContainText("Edit Type changes all copies");
  await expect(page.locator(".typeLink")).toContainText("Make unique");
  await tap("Edit Type");
  await tap("Open Python");
  await expect(page.locator(".cm-placeholder")).toContainText("on_collision");
  await tap("Add event");
  const collision = page.locator(".lesson").filter({ hasText: "on_collision(" });
  await expect(collision).toContainText("on_collision(self, other)");
  await expect(collision).toContainText("Pick up a prize or take damage when two objects meet.");
  await collision.click();
  await expect(page.locator(".cm-content")).toContainText("other.name");
  await tap("Pixels");
  for (const tool of [
    "Draw",
    "Fill",
    "Erase",
    "Undo stroke",
    "Redo stroke",
    "Copy frame",
    "Remove frame",
  ]) {
    await expect(
      page.locator(".palette").getByRole("button", { name: tool, exact: true }),
    ).toHaveText(/\w/);
  }
  await tap("Canvas");
  await tap("Backdrops");
  await page.getByLabel("Search scenes").fill("unmatched-name");
  await expect(page.locator(".backdrops")).toContainText("No scenes found");
  await page.getByLabel("Search scenes").fill("Space");
  await expect(b("Space")).toBeVisible();
});

test("level and whole game play are both labelled on portrait and landscape tablets", async ({
  page,
}) => {
  await page.goto("/?classic=1");
  await page.getByRole("button", { name: "Cat", exact: true }).click();
  for (const [width, height] of [
    [1024, 768],
    [768, 1024],
    [820, 590],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expect(page.locator(".playStart span")).toBeInViewport();
    await expect(page.locator(".playNow span")).toBeInViewport();
    await expect(page.locator(".playNow span")).toHaveText("level");
    await expect(page.getByLabel("Add behavior")).toBeInViewport({ ratio: 0.99 });
    expect(await page.locator(".top").evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
  }
});
