import { expect, type Page, test } from "@playwright/test";

function controls(page: Page) {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  async function press(name: string) {
    if (await page.evaluate(() => navigator.maxTouchPoints)) await button(name).tap();
    else await button(name).click();
  }
  const canvas = page.getByLabel("Level canvas");
  async function point(x: number, y: number) {
    const box = await canvas.boundingBox();
    if (!box) throw Error("Missing map");
    const position = { x: (box.width * x) / 384, y: (box.height * y) / 216 };
    if (await page.evaluate(() => navigator.maxTouchPoints)) await canvas.tap({ position });
    else await canvas.click({ position });
  }
  function tile() {
    return canvas.evaluate((el: HTMLCanvasElement) =>
      Array.from(el.getContext("2d")!.getImageData(32, 48, 16, 16).data).join(","),
    );
  }
  return { press, point, button, tile };
}

for (const id of ["A", "B", "C"]) {
  test(
    "Quick add " + id + " places new instances from a selection or a different type",
    async ({ page }, info) => {
      const { press, point, button } = controls(page);
      await page.goto("/ux4/?demo=" + id);
      await expect(page.locator(".contextBar small")).toHaveText("Saved");
      await expect(page.locator(".quickTools button").first()).toHaveAccessibleName("Levels");
      await expect(button("+ Add")).toBeVisible();
      await point(95, 112);
      const scope = page.locator(".scopeHead strong");
      await expect(scope).toHaveText("Star 1");
      await expect(page.locator(".outlineTree")).toHaveCount(0);
      await press("+ Star");
      await expect(page.getByRole("dialog")).toHaveCount(0);
      if (id !== "C") await point(44, 55);
      if (id === "B") {
        await point(94, 55);
        await press("Done");
      } else await expect(scope).toHaveText("Star 4");
      await page.screenshot({ path: info.outputPath("added.png") });
      await press("Choose object type");
      await expect(page.getByRole("dialog", { name: "Add an object" })).toBeVisible();
      await page.screenshot({ path: info.outputPath("picker.png") });
      await press("Add Gem");
      if (id !== "C") await point(280, 40);
      if (id === "B") await press("Done");
      await expect(button("+ Gem")).toBeVisible();
      await press("Close properties");
      await expect(page.locator(".outlineTree")).toBeVisible();
      await expect(button("Inspect Gem 1 in Sunrise Bay")).toBeVisible();
      await expect(button("Inspect Star 4 in Sunrise Bay")).toBeVisible();
      await expect(button("Inspect Star 5 in Sunrise Bay")).toHaveCount(id === "B" ? 1 : 0);
      await press("Edit Star type in Sunrise Bay");
      await expect(button("+ Star")).toBeVisible();
      await press("Levels");
      await press("Open level Frost Ridge");
      await expect(scope).toHaveText("Frost Ridge");
      await expect(button("+ Add")).toBeVisible();
    },
  );
}

test("Map, Erase and Python all return to the same scene", async ({ page }, info) => {
  const { button, press, point, tile } = controls(page);
  await page.goto("/ux4/?demo=A");
  await expect(page.locator(".contextBar small")).toHaveText("Saved");
  const empty = await tile();
  await press("Map");
  await expect(page.getByRole("button", { name: /^(Brush|Block|Outline)$/ })).toHaveCount(0);
  await press("Rock");
  await point(40, 54);
  await expect.poll(tile).not.toBe(empty);
  await press("Done");
  await point(40, 54);
  await expect(button("Select")).toHaveAttribute("aria-pressed", "true");
  await press("Erase");
  await point(40, 54);
  await expect.poll(tile).toBe(empty);
  await point(95, 112);
  const star = button("Inspect Star 1 in Sunrise Bay");
  await expect(star).toHaveCount(0);
  await press("Undo");
  await expect(star).toBeVisible();
  await press("Done");
  await point(260, 166);
  await press("Python");
  const editor = page.locator(".overMap");
  await expect(editor.locator(".cm-content")).toBeVisible();
  await expect(editor).toHaveCSS("border-top-width", "0px");
  await expect(editor).toHaveCSS("box-shadow", "none");
  await expect(page.getByLabel("Level canvas")).toBeHidden();
  await page.screenshot({ path: info.outputPath("python.png") });
  await press("Close editor");
  await expect(page.locator(".scopeHead strong")).toHaveText("Slime 2");
  await expect(page.getByLabel("Level canvas")).toBeVisible();
});
