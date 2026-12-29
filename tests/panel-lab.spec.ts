import { expect, type Page, test } from "@playwright/test";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
async function press(page: Page, name: string) {
  const b = button(page, name);
  if (await page.evaluate(() => navigator.maxTouchPoints)) await b.tap();
  else await b.click();
}
async function map(page: Page, x: number, y: number) {
  const surface = page.getByLabel("Level canvas");
  const box = await surface.boundingBox();
  if (!box) throw Error("Canvas is missing");
  const position = { x: (box.width * x) / 384, y: (box.height * y) / 216 };
  if (await page.evaluate(() => navigator.maxTouchPoints)) await surface.tap({ position });
  else await surface.click({ position });
}
async function change(page: Page, key: string, value: string) {
  const input = page.getByLabel(key, { exact: true });
  await input.fill(value);
  await input.blur();
}
const ids = ["1A", "1B", "2A", "2B", "3A", "3B", "4A", "4B", "5A", "5B"];
for (const id of ids) {
  test(`Inspector ${id} edits a real game`, async ({ page }, info) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`/ux2/?demo=${id}`);
    await expect(page.locator(".projectTitle small")).toHaveText("Saved");
    await expect(page.locator(".alternatives [aria-current]")).toContainText(id);
    await page.screenshot({ path: info.outputPath("workshop.png") });
    if (id === "1A") {
      await change(page, "Speed", "45");
      await map(page, 260, 168);
      await expect(page.locator(".scopeHead strong")).toHaveText("Slime 2");
      await change(page, "Speed", "86");
      await press(page, "Type · Slime");
      await expect(page.getByLabel("Speed", { exact: true })).toHaveValue("45");
      await change(page, "Speed", "57");
      await map(page, 144, 168);
      await expect(page.getByLabel("Speed", { exact: true })).toHaveValue("57");
      await map(page, 260, 168);
      await expect(page.getByLabel("Speed", { exact: true })).toHaveValue("86");
      await press(page, "Reset speed");
      await expect(page.getByLabel("Speed", { exact: true })).toHaveValue("57");
    } else if (id === "1B") {
      await press(page, "Inspect Slime 2 in Sunrise Bay");
      await press(page, "Duplicate");
      await expect(page.locator(".scopeHead strong")).toHaveText("Slime 3");
      await press(page, "Edit type");
      await expect(page.locator(".sharedNote")).toContainText("6 instances in 3 levels");
      await press(page, "Place one");
      await map(page, 212, 150);
      await expect(page.locator(".scopeHead strong")).toHaveText("Slime 4");
      await press(page, "Make unique");
      await expect(page.locator(".sharedNote")).toContainText("1 instance in 1 level");
    } else if (id === "2A" || id === "2B") {
      await map(page, 65, 66);
      await map(page, 140, 66);
      if (id === "2A") await press(page, "Done placing");
      else await press(page, "Edit type");
      await expect(page.locator('.onLevel [aria-label^="Inspect Star "]:not(.family)')).toHaveCount(
        id === "2A" ? 5 : 7,
      );
      await press(page, "Undo");
      await expect(page.locator('.onLevel [aria-label^="Inspect Star "]:not(.family)')).toHaveCount(
        id === "2A" ? 4 : 3,
      );
      await press(page, "Redo");
      await expect(page.locator('.onLevel [aria-label^="Inspect Star "]:not(.family)')).toHaveCount(
        id === "2A" ? 5 : 7,
      );
    } else if (id === "3A" || id === "3B") {
      await press(page, id === "3A" ? "When the player touches me" : "Choose actions");
      await press(page, "Bounce");
      await expect(button(page, "Bounce")).toHaveAttribute("aria-pressed", "true");
      await press(page, id === "3A" ? "When the player touches me" : "Done choosing");
      await change(page, "Bounce height", "439");
      await map(page, 144, 166);
      await expect(page.getByLabel("Bounce height", { exact: true })).toHaveValue("439");
      await change(page, "Bounce height", "394");
      await press(page, "Edit type");
      await expect(page.getByLabel("Bounce height", { exact: true })).toHaveValue("439");
    } else if (id === "4A" || id === "4B") {
      await press(page, "Rock");
      const pixels = () =>
        page
          .getByLabel("Level canvas")
          .evaluate((el: HTMLCanvasElement) =>
            el.getContext("2d")!.getImageData(32, 48, 16, 16).data.join(","),
          );
      const before = await pixels();
      await map(page, 40, 56);
      if (id === "4B") {
        await expect(page.locator(".startPoint")).toBeVisible();
        await map(page, 104, 88);
      }
      await expect.poll(pixels).not.toBe(before);
      await press(page, "Undo");
      await expect.poll(pixels).toBe(before);
      await press(page, "Redo");
      await expect.poll(pixels).not.toBe(before);
      await press(page, "Background");
      await press(page, "Twilight");
      await expect(button(page, "Twilight")).toHaveAttribute("aria-pressed", "true");
    } else {
      await press(page, id === "5B" ? "Inspect level Frost Ridge" : "Level Frost Ridge");
      await press(page, "Duplicate Level");
      await expect(page.locator(".currentLevel")).toContainText("Frost Ridge copy");
      await press(page, "Levels");
      for (let i = 0; i < 3; i++) await press(page, "Move Frost Ridge copy up");
      await expect(page.locator(".flyRow .levelKey").first()).toContainText("Starts here");
      await press(page, "Open level Frost Ridge copy");
      await press(page, "Game");
      await change(page, "Name", "My Island");
      await press(page, "Levels");
      await expect(page.locator("dialog .levelKey").first()).toContainText("Frost Ridge copy");
      await press(page, "Close");
      await expect(button(page, "Game settings")).toContainText("My Island");
    }
    await press(page, "Play level");
    await expect(page.locator(".hud")).toContainText("Shields 3");
    await press(page, "Stop");
    await expect(button(page, "Log")).toBeEnabled();
    expect(errors).toEqual([]);
  });
}
test("Round two separates saves and keeps ratings", async ({ page }, info) => {
  await page.goto("/ux2/");
  await page.getByRole("link", { name: "Open Scope tabs" }).waitFor();
  await page.screenshot({ path: info.outputPath("gallery.png") });
  await page.getByRole("link", { name: "Open Scope tabs" }).click();
  await press(page, "Game");
  await change(page, "Name", "For A only");
  await press(page, "Favourite 1A");
  await press(page, "Rate");
  await press(page, "4 stars");
  await page.locator("textarea").fill("Easy to see the shared type");
  await press(page, "Save rating");
  await expect(page.locator(".projectTitle small")).toHaveText("Saved");
  await page.locator(".alternatives a").last().click();
  await expect(button(page, "Game settings")).toContainText("Island Run");
  await page.locator(".alternatives a").first().click();
  await expect(button(page, "Game settings")).toContainText("For A only");
  await page.getByRole("link", { name: "All demos" }).click();
  await page.getByRole("link", { name: "Compare" }).click();
  await expect(page.locator(".comparison").first()).toContainText("Easy to see the shared type");
});

test("Copy between levels keeps shared events and an independent instance", async ({ page }) => {
  await page.goto("/ux2/?demo=3A");
  await map(page, 144, 166);
  await change(page, "Speed", "68");
  await press(page, "Copy");
  await press(page, "Levels");
  await press(page, "Open level Frost Ridge");
  await press(page, "Paste");
  await expect(page.locator(".scopeHead strong")).toHaveText("Slime 3");
  await expect(page.getByLabel("Speed", { exact: true })).toHaveValue("68");
  await press(page, "Edit shared touch");
  await press(page, "Bounce");
  await press(page, "Open type Python");
  await page.locator(".cm-content").click();
  await page.keyboard.insertText('def on_start(self):\n    show_message("Slimes ready")');
  await press(page, "Play level");
  await expect(page.locator(".gameMessage")).toHaveText("Slimes ready", { timeout: 10000 });
  await press(page, "Stop");
  await press(page, "Log");
  await expect(page.locator(".replayLayout")).toBeVisible();
  await press(page, "Canvas");
  await press(page, "Levels");
  await press(page, "Open level Sunrise Bay");
  await map(page, 260, 166);
  await expect(page.getByLabel("Speed", { exact: true })).toHaveValue("26");
  await expect(page.getByLabel("Bounce height", { exact: true })).toBeVisible();
});
test("Portrait map, custom artwork and library", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto("/ux2/?demo=4A");
  await press(page, "New tile");
  await page.getByLabel("Tile name").fill("Limestone");
  await page.getByLabel("Draw pixels").click();
  await press(page, "Save tile");
  await expect(button(page, "Limestone")).toHaveAttribute("aria-pressed", "true");
  await map(page, 78, 50);
  await press(page, "Add object");
  await press(page, "From library");
  await page.getByLabel("Search library").fill("Bee");
  await press(page, "Bee");
  await map(page, 222, 60);
  await expect(page.locator(".scopeHead strong")).toHaveText("Bee 1");
  await press(page, "Edit type");
  await press(page, "Pixels");
  await page.getByLabel("Draw pixels").click();
  await press(page, "Save artwork");
  await expect(page.locator(".scopeHead strong")).toHaveText("Bee");
  await press(page, "Draw map");
  await expect(button(page, "Limestone")).toBeVisible();
});

test("Drag a type from the tray and save a project backup", async ({ page }) => {
  await page.goto("/ux2/?demo=3A");
  if (await page.evaluate(() => window.matchMedia("(pointer:fine)").matches)) {
    await button(page, "Type Slime").dragTo(page.getByLabel("Level canvas"));
  } else {
    await press(page, "Place one");
    await map(page, 192, 108);
  }
  await expect(page.locator(".scopeHead strong")).toHaveText("Slime 3");
  await expect(page.locator(".projectTitle small")).toHaveText("Saved");
  await press(page, "Files");
  const download = page.waitForEvent("download");
  await press(page, "Back up project");
  expect((await download).suggestedFilename()).toMatch(/^Island[ _]Run\.gamestudio$/);
});

test("Map toolbar, object tree and level order work together", async ({ page }, info) => {
  await page.goto("/ux2/?demo=1B");
  await press(page, "Add object");
  await page.screenshot({ path: info.outputPath("add-object.png") });
  await page.getByRole("dialog").getByRole("button", { name: "Stamp", exact: true }).click();
  await press(page, "Add Star");
  await map(page, 32, 70);
  await map(page, 64, 70);
  await press(page, "Done");
  await press(page, "Inspect Star 5 in Sunrise Bay");
  await expect(page.locator(".scopeHead strong")).toHaveText("Star 5");
  await press(page, "Levels");
  await press(page, "Move Frost Ridge up");
  await page.screenshot({ path: info.outputPath("choose-level.png") });
  await expect(button(page, "Open level Frost Ridge")).toContainText("Starts here");
  await expect(button(page, "Open level Sunrise Bay")).toHaveAttribute("aria-pressed", "true");
  await press(page, "Close");
  await expect(page.locator(".scopeHead strong")).toHaveText("Star 5");
  await press(page, "Toggle Frost Ridge");
  await press(page, "Instances of Slime in Frost Ridge");
  await press(page, "Inspect Slime 2 in Frost Ridge");
  await expect(page.locator(".currentLevel")).toHaveText("Frost Ridge");
  await expect(page.locator(".scopeHead strong")).toHaveText("Slime 2");
  await press(page, "Levels");
  await press(page, "New level");
  await expect(button(page, "Inspect level Level 4")).toHaveAttribute("aria-current", "true");
  await press(page, "Add object");
  await page.getByRole("dialog").getByRole("button", { name: "Row", exact: true }).click();
  await press(page, "Add Slime");
  await map(page, 32, 100);
  await map(page, 185, 100);
  await expect(page.locator(".scopeHead strong")).toHaveText("Slime 4");
  await press(page, "Enlarge tree");
  await press(page, "Shrink tree");
  await press(page, "Hide tree");
  await expect(page.locator(".objectTree")).toHaveCount(0);
  await press(page, "Show object tree");
  await expect(button(page, "Inspect Slime 4 in Level 4")).toHaveAttribute("aria-current", "true");
});
