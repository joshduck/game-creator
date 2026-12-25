import { expect, type Page, test } from "@playwright/test";

function controls(page: Page) {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const canvas = page.getByLabel("Level canvas");
  async function press(name: string) {
    if (await page.evaluate(() => navigator.maxTouchPoints)) await button(name).tap();
    else await button(name).click();
  }
  async function point(x: number, y: number, hover = false) {
    const rect = await canvas.boundingBox();
    if (!rect) throw Error("Missing map");
    const position = { x: (rect.width * x) / 384, y: (rect.height * y) / 216 };
    if (hover && (await page.evaluate(() => navigator.maxTouchPoints)))
      await canvas.dispatchEvent("pointermove", {
        clientX: rect.x + position.x,
        clientY: rect.y + position.y,
        pointerType: "pen",
      });
    else if (hover) await canvas.hover({ position });
    else if (await page.evaluate(() => navigator.maxTouchPoints)) await canvas.tap({ position });
    else await canvas.click({ position });
  }
  return { press, point, button, canvas };
}
for (const id of ["A", "B"]) {
  test(
    "Tool menus " + id + " stamp, switch type and edit the selected item",
    async ({ page }, info) => {
      const { press, point, button, canvas } = controls(page);
      const shelf = id === "B";
      await page.goto("/ux5/?demo=" + id);
      await expect(canvas).toBeVisible();
      await expect(page.locator(".contextBar")).toHaveCount(0);
      const bar = page.locator(".labTop");
      expect(
        await bar.evaluate(
          (el) => el.clientWidth === innerWidth && el.scrollWidth === el.clientWidth,
        ),
      ).toBe(true);
      await expect(page.locator(".stagePanel > .shelfTools button").first()).toHaveAccessibleName(
        "Levels",
      );
      await expect(bar.getByRole("button", { name: "Game properties" })).toContainText(
        "Island Run",
      );
      for (const action of ["Undo", "Redo", "Play level"])
        await expect(bar.getByRole("button", { name: action, exact: true })).toBeVisible();
      const mapTools = page.getByRole("region", { name: "Map tools" });
      const bounds = await mapTools.boundingBox();
      expect(bounds!.width).toBeLessThan((await bar.boundingBox())!.width);
      expect(bounds!.y + bounds!.height).toBeLessThanOrEqual((await canvas.boundingBox())!.y);
      await expect(mapTools.getByRole("button", { name: /Code|Python|Pixels/ })).toHaveCount(0);
      await press("+ Add");
      const picker = page.locator(shelf ? ".pickBar" : "dialog.toolFly");
      await expect(picker).toBeVisible();
      await expect(button("Draw New")).toBeVisible();
      await expect(button("Library")).toBeVisible();
      await page.screenshot({ path: info.outputPath("menu.png") });
      await press("Add Star");
      await expect(picker).toHaveCount(shelf ? 1 : 0);
      await point(60, 54);
      await point(112, 54);
      await expect(button("+ Star")).toHaveAttribute("aria-pressed", "true");
      if (!shelf) await press("Choose object type");
      await press("Add Gem");
      await point(252, 56);
      await press("Done");
      await press("Close properties");
      await expect(button("Inspect Star 5 in Sunrise Bay")).toBeVisible();
      await expect(button("Inspect Gem 1 in Sunrise Bay")).toBeVisible();
      await press("Inspect Star 5 in Sunrise Bay");
      await expect(button("Edit Pixels")).toBeVisible();
      await press("Edit Code");
      await expect(page.locator(".cm-content")).toBeVisible();
      await press("Close editor");
      await expect(page.locator(".scopeHead strong")).toHaveText("Star 5");
      await press("+ Star");
      await point(156, 54);
      await press("Done");
      await press("Map");
      await expect(picker).toBeVisible();
      await press("Rock");
      await point(40, 55);
      await expect(button("Edit Code")).toHaveCount(0);
      await page.screenshot({ path: info.outputPath("tile.png") });
      await press("Edit Pixels");
      await expect(page.getByLabel("Draw pixels")).toBeVisible();
      await press("Close editor");
      await expect(page.locator(".scopeHead strong")).toHaveText("Rock");
      await press("Erase");
      await point(156, 48);
      await expect(button("Inspect Star 6 in Sunrise Bay")).toHaveCount(0);
      await press("Undo");
      await expect(button("Inspect Star 6 in Sunrise Bay")).toBeVisible();
    },
  );
}
test("Level settings stay in properties across a menu swap", async ({ page }, info) => {
  const { press, button } = controls(page);
  await page.setViewportSize({ width: 820, height: 600 });
  await page.goto("/ux5/?demo=A");
  await press("Levels");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: /^(Duplicate Level|Size|Delete)$/ })).toHaveCount(
    0,
  );
  await press("Move Frost Ridge up");
  await press("Open level Frost Ridge");
  await expect(button("Edit Code")).toBeVisible();
  await expect(button("Edit Pixels")).toHaveCount(0);
  const width = page.getByLabel("Width", { exact: true });
  await width.fill("960");
  await width.blur();
  await page.screenshot({ path: info.outputPath("level.png") });
  await press("Duplicate Level");
  await expect(page.locator(".scopeHead strong")).toHaveText("Frost Ridge copy");
  await press("B · Tool bar");
  await expect(page).toHaveURL(/demo=B/);
  await expect(width).toHaveValue("960");
  page.once("dialog", (d) => d.accept());
  await press("Delete");
  await expect(page.locator(".scopeHead strong")).toHaveText("Frost Ridge");
  await press("Game properties");
  await press("Edit Code");
  await expect(page.locator(".cm-content")).toBeVisible();
});

test("Placement previews use the map coordinates without writing to the scene", async ({
  page,
}, info) => {
  const { press, point, button, canvas } = controls(page);
  await page.goto("/ux5/?demo=B");
  await press("+ Add");
  await press("Add Star");
  const ghost = page.locator(".stampPreview canvas");
  const alpha = (x: number, y: number) =>
    ghost.evaluate(
      (el: HTMLCanvasElement, [x, y]: [number, number]) =>
        el.getContext("2d")!.getImageData(x, y, 1, 1).data[3],
      [x, y] as [number, number],
    );
  await point(80, 64, true);
  await expect.poll(() => alpha(80, 58)).toBeGreaterThan(0);
  await expect(button("Undo")).toBeDisabled();
  await page.screenshot({ path: info.outputPath("preview.png") });
  await press("Map");
  await press("Grass");
  await point(71, 53, true);
  await expect.poll(() => alpha(67, 49)).toBeGreaterThan(0);
  expect(await alpha(63, 49)).toBe(0);
  await press("Erase");
  await point(95, 112, true);
  await expect.poll(() => alpha(95, 112)).toBeGreaterThan(0);
  await press("Pan");
  await expect(canvas).toHaveCSS("cursor", "grab");
  await expect.poll(() => alpha(95, 112)).toBe(0);
  await expect(button("Undo")).toBeDisabled();
});
