import { expect, type Page, test } from "@playwright/test";

async function scene(page: Page) {
  return page.locator("canvas").evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
}

test.beforeEach(async ({ page }) => {
  await page.goto("/?lab");
  await expect(page.getByRole("button", { name: "Pause" })).toBeEnabled();
});

test("walk, pick up a star, pause and restart", { tag: ["@quick", "@smoke"] }, async ({ page }) => {
  await expect(page.locator(".score")).toHaveText("0");
  await page.keyboard.down("ArrowRight");
  await expect(page.locator(".score")).not.toHaveText("0");
  await page.keyboard.up("ArrowRight");
  await page.getByRole("button", { name: "Pause" }).click();
  const frozen = await scene(page);
  await page.keyboard.press("ArrowUp");
  await page.waitForTimeout(120);
  expect(await scene(page)).toBe(frozen);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Restart level" }).click();
  await expect(page.locator(".score")).toHaveText("0");
});

test("stress a large map and a crowded screen independently", async ({ page, isMobile }) => {
  const size = page.getByRole("button", { name: "100k" });
  if (isMobile) await size.tap();
  else await size.click();
  await expect(size).toHaveAttribute("aria-pressed", "true");
  const drawn = page.locator(".metrics strong").last();
  await expect(drawn).toHaveText("17");
  const range = page.getByRole("slider");
  await range.press("End");
  await expect(range).toHaveValue("1000");
  await page.getByLabel("400 butterflies").check();
  await expect(drawn).toHaveText("417");
  await page.keyboard.down("ArrowRight");
  await expect(page.locator(".score")).not.toHaveText("0");
  await page.keyboard.up("ArrowRight");
  await page.getByRole("button", { name: "Expand game" }).click();
  await expect(page.locator("aside")).toBeHidden();
  await expect(page.getByRole("button", { name: "Jump" })).toBeInViewport();
  await page.getByRole("button", { name: "Exit full view" }).click();
});

test("a touch jump visibly lifts the cat and the ground remains in place", async ({
  page,
  isMobile,
}) => {
  // Check the cat's orange coat above the standing sprite rather than
  // depending on the exact frame of the clouds or animation.
  const airborne = () =>
    page.locator("canvas").evaluate((canvas: HTMLCanvasElement) => {
      const data = canvas.getContext("2d")?.getImageData(36, 90, 24, 65).data;
      return data?.some(
        (v, i) => i % 4 === 0 && v === 252 && data[i + 1] === 160 && data[i + 2] === 72,
      );
    });
  expect(await airborne()).toBe(false);
  const jump = page.getByRole("button", { name: "Jump" });
  if (isMobile) await jump.tap();
  else await jump.click();
  await expect.poll(airborne, { intervals: [16, 25, 40] }).toBe(true);
  await expect.poll(airborne).toBe(false);
  expect(
    await page
      .locator("canvas")
      .evaluate((c: HTMLCanvasElement) => c.getContext("2d")?.getImageData(40, 177, 1, 1).data[0]),
  ).toBe(227);
});
