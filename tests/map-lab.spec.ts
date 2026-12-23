import { expect, type Locator, type Page, test } from "@playwright/test";

function controls(page: Page) {
  const button = (name: string, within: Page | Locator = page) =>
    within.getByRole("button", { name, exact: true });
  async function press(name: string, within?: Locator) {
    const b = button(name, within);
    if (await page.evaluate(() => navigator.maxTouchPoints)) await b.tap();
    else await b.click();
  }
  async function point(x: number, y: number) {
    const canvas = page.getByLabel("Level canvas"),
      box = await canvas.boundingBox();
    if (!box) throw Error("Missing level canvas");
    const position = { x: (box.width * x) / 384, y: (box.height * y) / 216 };
    if (await page.evaluate(() => navigator.maxTouchPoints)) await canvas.tap({ position });
    else await canvas.click({ position });
  }
  return { button, press, point };
}
for (const id of ["1A", "1B", "2A", "2B", "3A", "3B"]) {
  test(
    "Map lab " + id + " keeps tools above the canvas and properties separate",
    async ({ page }, info) => {
      const { button, press, point } = controls(page);
      const shelf = id.endsWith("B"),
        tree = id.startsWith("1"),
        focus = id.startsWith("3");
      const editor = page.locator(".overMap");
      await page.goto("/ux3/?demo=" + id);
      await expect(page.locator(".contextBar small")).toHaveText("Saved");
      await page.screenshot({ path: info.outputPath("map.png") });
      await press("Place object");
      await expect(page.locator(shelf ? ".subTools" : "dialog.toolFly")).toBeVisible();
      await press("Row");
      await page.screenshot({ path: info.outputPath("placement.png") });
      await press("Place Star");
      await point(35, 55);
      await point(133, 55);
      await expect(page.locator(".scopeHead strong")).toHaveText("Star 7");
      await expect(page.locator(".outlineTree")).toHaveCount(tree ? 1 : 0);
      await expect(
        page
          .locator(".propertyColumn")
          .getByRole("button", { name: /Python|Pixels|Draw map|Zoom|Place object|Background/ }),
      ).toHaveCount(0);
      await press("Draw map");
      await press("Block");
      await press("Rock");
      await point(172, 149);
      await expect(page.locator(".startPoint")).toBeVisible();
      await point(237, 165);
      await press("Done");
      await point(260, 166);
      await expect(page.locator(".scopeHead strong")).toHaveText("Slime 2");
      await press("Python");
      await expect(editor.locator(".cm-content")).toBeVisible();
      await expect(page.locator("[data-stage]")).toHaveCount(1);
      await press(focus ? "Map" : "Close editor", editor);
      await expect(page.locator(".scopeHead strong")).toHaveText("Slime 2");
      await press("Close properties");
      await expect(page.locator(".outlineTree")).toHaveCount(focus ? 0 : 1);
      if (!focus) await press("Edit Slime type in Sunrise Bay");
      else {
        await point(144, 166);
        await press("Edit type");
      }
      await press("When the player touches me");
      await press("Bounce");
      await expect(button("Bounce")).toHaveAttribute("aria-pressed", "true");
      if (id.startsWith("2")) await press("2 · Frost Ridge");
      else {
        await press("Levels");
        await press("Open level Frost Ridge");
      }
      await expect(page.locator(".scopeHead strong")).toHaveText("Frost Ridge");
      await expect(page.locator(".mapTools")).toBeVisible();
      const above = await page.evaluate(
        () =>
          document.querySelector(".mapTools")!.getBoundingClientRect().bottom <=
          document.querySelector("[data-stage]")!.getBoundingClientRect().top,
      );
      expect(above).toBe(true);
    },
  );
}
test("Change all four comparisons while keeping selection and a pixel draft", async ({
  page,
}, info) => {
  const { press, point } = controls(page);
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto("/ux3/");
  await page.getByRole("link", { name: "Open 1A", exact: true }).click();
  await page.waitForURL("**/ux3/?demo=1A");
  await expect(page.getByLabel("Level canvas")).toBeVisible();
  await point(144, 166);
  await press("Pixels");
  await page.getByLabel("Draw pixels").click();
  await press("Close editor");
  await expect(page.locator(".contextBar i")).toHaveCount(1);
  await press("Compare layouts");
  await page.screenshot({ path: info.outputPath("compare.png") });
  for (const name of ["Level tabs", "Submenus", "Map only", "Map tab", "Try this layout"])
    await press(name);
  await expect(page.locator(".scopeHead strong")).toHaveText("Slime 1");
  await expect(page.locator(".outlineTree")).toHaveCount(0);
  await press("Pixels");
  await press("Save artwork");
  await press("Python");
  await press("Map", page.locator(".overMap"));
  await press("Background");
  await press("Twilight");
  await press("Close submenu");
  await expect(page.locator(".contextBar small")).toHaveText("Saved");
  await page.reload();
  await expect(page.locator(".levelTabs")).toBeVisible();
  await expect(page.locator(".propertyColumn")).toHaveCount(0);
});
test("Map lab level order, camera and game properties", async ({ page }) => {
  const { press, button } = controls(page);
  await page.goto("/ux3/?demo=1A");
  await press("Levels");
  await press("Move Frost Ridge up");
  await expect(button("Open level Frost Ridge")).toContainText("Starts here");
  await press("Open level Frost Ridge");
  await press("Levels");
  await press("New level");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".scopeHead strong")).toHaveText("Level 4");
  await press("Levels");
  await press("Open level Frost Ridge");
  await press("Pan");
  await press("Pan right");
  await press("Zoom in");
  await expect(button("Reset zoom")).toHaveText("125%");
  await press("Select");
  await press("Snap to grid");
  await press("Game properties");
  await expect(page.locator(".scopeHead strong")).toHaveText("Island Run");
  await press("Python");
  await page.locator(".cm-content").click();
  await page.keyboard.insertText('def on_start(self):\n    show_message("Welcome")');
  await press("Close editor");
  await press("Play game");
  await expect(page.locator(".gameMessage")).toHaveText("Welcome", { timeout: 10000 });
  await press("Stop");
  await press("Replay");
  await expect(page.locator(".replayLayout")).toBeVisible();
});
