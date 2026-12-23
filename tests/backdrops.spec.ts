import { expect, test } from "@playwright/test";

test("mix distant layers and repeat a picture on just one level", async ({ page }) => {
  await page.goto("/?classic=1");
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

test("themed scenes support search, independent layers and scrolling", async ({
  page,
  isMobile,
}) => {
  await page.goto("/?classic=1&starter=outpost");
  const tap = async (name: string) => {
    const button = page.getByRole("button", { name, exact: true });
    if (isMobile) await button.tap();
    else await button.click();
  };
  await tap("Backdrops");
  const search = page.getByLabel("Search scenes");
  await search.fill("falls");
  await expect(page.locator(".backdrops .catalog button")).toHaveText(["Wilds"]);
  await search.clear();
  const pixels = () =>
    page.locator("[data-stage]").evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
  const images = new Set<string>();
  for (const name of [
    "Village",
    "Ruins",
    "Wilds",
    "Lagoon",
    "Space",
    "Volcano",
    "Foundry",
    "Crystal cave",
  ]) {
    await tap(name);
    images.add(await pixels());
  }
  expect(images.size).toBe(8);
  await tap("Mix layers");
  await expect(page.getByLabel("Far away")).toHaveValue("Grotto");
  await page.getByLabel("Far away").selectOption("Moons");
  await page.getByLabel("Up close").selectOption("Palms");
  const mixed = await pixels();
  const scroll = page.getByLabel("Scroll level");
  await scroll.press("End");
  expect((await pixels()) === mixed).toBe(false);
  await scroll.press("Home");
  expect(await pixels()).toEqual(mixed);
  await expect(page.locator(".saved")).toHaveText("Saved");
  await page.reload();
  await tap("Backdrops");
  await expect(page.getByLabel("Far away")).toHaveValue("Moons");
  await expect(page.getByLabel("Up close")).toHaveValue("Palms");
});
