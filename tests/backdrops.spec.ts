import { expect, test } from "@playwright/test";

test("mix distant layers and repeat a picture on just one level", async ({ page }) => {
  await page.goto("/");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await b("Backdrops").click();
  await b("Outpost").click();
  await b("Mix layers").click();
  await page.getByLabel("Far away").selectOption("Citadel");
  await page.getByLabel("Repeat a picture").selectOption("Mushroom");
  await page.getByLabel("Scroll speed").press("End");
  await expect(page.locator(".saved")).toHaveText("Saved");
  const pixels = () =>
    page.locator("[data-stage]").evaluate((c: HTMLCanvasElement) => c.toDataURL());
  const saved = await pixels();
  await page.reload();
  await b("Backdrops").click();
  await expect(page.getByLabel("Scroll speed")).toHaveValue("100");
  await expect(page.getByLabel("Far away")).toHaveValue("Citadel");
  expect(await pixels()).toEqual(saved);
  await b("Scenes").click();
  await b("Meadow").click();
  expect((await pixels()) === saved).toBeFalsy();
  await b("Undo").click();
  expect(await pixels()).toEqual(saved);
  await b("Levels").click();
  await b("3. Sunset Grove").click();
  await b("Backdrops").click();
  await expect(b("Sunset")).toHaveAttribute("aria-pressed", "true");
});
