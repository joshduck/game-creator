import { expect, type Page, test } from "@playwright/test";

async function studio(page: Page) {
  await page.goto("/ux6/");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const touch = await page.evaluate(() => navigator.maxTouchPoints);
  const press = (name: string) => (touch ? button(name).tap() : button(name).click());
  const canvas = page.getByLabel("Level canvas");
  const scope = page.locator(".scopeHead strong");
  await expect(scope).toHaveText("Island Run");
  async function point(x: number, y: number) {
    const box = await canvas.boundingBox();
    if (!box) throw Error("Missing canvas");
    const position = { x: (x * box.width) / 384, y: (y * box.height) / 216 };
    if (touch) await canvas.tap({ position });
    else await canvas.click({ position });
  }
  return { press, point, button, canvas, scope };
}
test("Game opens with levels and one-tap map controls", async ({ page }, info) => {
  const { press, button, canvas, scope } = await studio(page);
  await expect(button("Edit Code")).toBeVisible();
  await expect(button("Edit Pixels")).toHaveCount(0);
  await expect(page.locator(".gameLevels .levelKey")).toHaveCount(3);
  await page.screenshot({ path: info.outputPath("game.png") });
  await press("Open level Frost Ridge");
  await expect(scope).toHaveText("Frost Ridge");
  await expect(page.getByLabel("Width", { exact: true })).toHaveValue("656");
  for (const tool of ["Move", "Select"]) {
    await press(tool);
    await expect(button(tool)).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(canvas).toHaveCSS("cursor", tool === "Move" ? "grab" : "default");
  }
  await press("Background");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("searchbox")).toHaveCount(0);
  await expect(dialog.getByRole("button", { name: /Scenes|Mix layers/ })).toHaveCount(0);
  await page.screenshot({ path: info.outputPath("scenes.png") });
  await press("Twilight");
  await expect(dialog).toHaveCount(0);
  await press("Background");
  await expect(button("Twilight")).toHaveAttribute("aria-pressed", "true");
  await press("Close menu");
  await press("Game properties");
  await press("New level");
  await expect(scope).toHaveText("Level 4");
  await press("Edit Code");
  await expect(page.locator(".cm-content")).toBeVisible();
  await press("Close editor");
  await expect(scope).toHaveText("Level 4");
});

test("Object picker keeps one label, instance actions stay local and editors belong to types", async ({
  page,
}, info) => {
  const { press, point, button, scope, canvas } = await studio(page);
  await point(95, 112);
  await expect(scope).toHaveText("Star 1");
  for (const action of [
    "Edit Code",
    "Edit Pixels",
    "Copy",
    "Make unique",
    "Choose object type",
    "+ Star",
  ])
    await expect(button(action)).toHaveCount(0);
  await expect(button("Delete")).toBeVisible();
  await page.screenshot({ path: info.outputPath("instance.png") });
  await press("Duplicate");
  await expect(scope).toHaveText("Star 4");
  await press("Edit type");
  await expect(scope).toHaveText("Star");
  await expect(page.locator(".sharedNote")).toHaveCount(0);
  await expect(button("Edit Code")).toBeVisible();
  const old = await page.locator(".stagePanel").boundingBox();
  await press("Edit Pixels");
  await expect(canvas).toBeHidden();
  await expect(page.getByLabel("Draw pixels")).toBeVisible();
  await expect(scope).toHaveText("Star");
  const pixels = page.locator(".overMap");
  const view = await pixels.boundingBox();
  expect(Math.abs(view!.width - old!.width)).toBeLessThan(2);
  expect(Math.abs(view!.height - old!.height)).toBeLessThan(2);
  await page.screenshot({ path: info.outputPath("pixels.png") });
  await page.getByLabel("Draw pixels").click();
  await press("Save artwork");
  await press("Object");
  await press("Add Star");
  await point(48, 57);
  await point(125, 57);
  await expect(button("Object")).toHaveAttribute("aria-pressed", "true");
  await press("Done");
  await press("Close properties");
  await expect(button("Inspect Star 6 in Sunrise Bay")).toBeVisible();
  await point(120, 15);
  await expect(scope).toHaveText("Island Run");
});
