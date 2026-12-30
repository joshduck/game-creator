import { expect, type Page, test } from "@playwright/test";
import { addBehaviour } from "./code";

const b = (p: Page, name: string) => p.getByRole("button", { name, exact: true });
test("typed choices reload, update on rename and retain the rotation dial", async ({
  page,
}, info) => {
  await page.goto("/");
  for (const [key, kind, value] of [
    ["tint", "colour", "#224466"],
    ["destination", "level", "Sunny Meadow"],
    ["friend", "instance", "Bunny 1"],
    ["prize", "object", "Star"],
  ] as const) {
    await b(page, "Add property").click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Property name").fill(key);
    await dialog.getByLabel("Property type").selectOption(kind);
    const field = dialog.getByLabel("Starting value");
    if (kind === "colour") await field.fill(value);
    else await field.selectOption(value);
    await b(page, "Create property").click();
  }
  await expect(page.locator(".gameTitle small")).toHaveText("Saved in this browser");
  await page.reload();
  await expect(page.getByLabel("Tint", { exact: true })).toHaveValue("#224466");
  await expect(page.getByRole("combobox", { name: "Friend", exact: true })).toHaveValue("Bunny 1");
  await expect(page.getByRole("combobox", { name: "Prize", exact: true })).toHaveValue("Star");
  await b(page, "Open level Sunny Meadow").click();
  const name = page.getByLabel("Name", { exact: true });
  await name.fill("The big garden");
  await name.press("Enter");
  await b(page, "Inspect Cat 1 in The big garden").click();
  await b(page, "Rotation dial").click();
  await b(page, "90°").click();
  await expect(page.getByLabel("Rotation", { exact: true })).toHaveValue("90");
  await page.screenshot({ path: info.outputPath("rotation.png") });
  await b(page, "Game").click();
  await expect(page.getByRole("combobox", { name: "Destination", exact: true })).toHaveValue(
    "The big garden",
  );
});
test("plain button gains a destination only with Go to level", async ({ page }) => {
  await page.goto("/");
  await b(page, "Object").click();
  await b(page, "Add Button").click();
  await b(page, "Done").click();
  await expect(page.getByRole("combobox", { name: "Go to", exact: true })).toHaveCount(0);
  await b(page, "Edit Code").click();
  await expect(page.locator(".sheetOwner")).toContainText("0 behaviours");
  await expect(page.locator(".presetPython")).toHaveCount(0);
  await addBehaviour(page, "Go to level");
  await expect(page.locator(".ruleStack")).toContainText("game.load_level(self.target)");
  await expect(page.locator(".propertySchema").filter({ hasText: "Go to" })).toContainText(
    "Level name",
  );
  await expect(page.getByRole("combobox", { name: "Go to", exact: true })).toHaveCount(0);
  await b(page, "Delete Go to level").click();
  await expect(page.locator(".propertySchema").filter({ hasText: "Go to" })).toHaveCount(0);
});

test("text is editable per instance and blur commits before the map changes selection", async ({
  page,
  isMobile,
}, info) => {
  const press = (name: string) => (isMobile ? b(page, name).tap() : b(page, name).click());
  const field = (name: string) => page.getByLabel(name, { exact: true });
  await page.goto("/");
  await press("Open level Title screen");
  await press("Inspect Text 1 in Title screen");
  const text = field("Text");
  await expect(text).toHaveValue("Cozy Cats");
  await text.fill("Find the keys");
  await field("Width").click();
  await expect(text).toHaveValue("Find the keys");
  await field("Width").fill("182");
  await field("Height").focus();
  await expect(field("Width")).toHaveValue("182");
  await text.fill("Tap to start");
  const canvas = page.getByLabel("Level canvas");
  if (isMobile) await canvas.tap({ position: { x: 8, y: 8 } });
  else await canvas.click({ position: { x: 8, y: 8 } });
  await expect(page.locator(".gameTitle small")).toHaveText("Saved in this browser");
  await page.reload();
  await press("Open level Title screen");
  await press("Inspect Text 1 in Title screen");
  await expect(text).toHaveValue("Tap to start");
  await expect(field("Width")).toHaveValue("182");
  await page.screenshot({ path: info.outputPath("instance-text.png") });
  await press("Edit Type Code");
  await expect(page.locator(".sheetOwner")).toContainText("0 behaviours");
  await expect(page.locator(".presetPython")).toHaveCount(0);
  await expect(page.locator(".propertySchema").filter({ hasText: "Text" }).first()).toBeVisible();
  await press("Close editor");
  await press("Game");
  await press("Open level Victory");
  await press("Inspect Text 1 in Victory");
  await expect(text).toHaveValue("You did it!");
});

test("event and behaviour menus explain game ideas and the lone add control stays half width", async ({
  page,
}, info) => {
  const press = (name: string) => b(page, name).click();
  await page.goto("/");
  await press("Edit Code");
  const add = b(page, "Add Python event");
  for (const width of [1024, 320]) {
    await page.setViewportSize({ width, height: 768 });
    await expect(add).toBeVisible();
    const row = (await page.locator(".newEventBlock").boundingBox())!;
    const rect = (await add.boundingBox())!;
    expect(rect.width).toBeLessThanOrEqual(row.width / 2);
    expect(rect.height).toBeGreaterThanOrEqual(44);
    await page.screenshot({ path: info.outputPath("add-event-" + width + ".png") });
  }
  await page.setViewportSize({ width: 1024, height: 768 });
  await press("Add Python event");
  const menu = page.getByRole("dialog");
  await expect(menu.locator('[data-choice="key_down"]')).toContainText("fire once");
  await expect(menu.locator('[data-choice="key_pressed"]')).toContainText("charging a shot");
  await page.keyboard.press("Escape");
  await press("Close editor");
  await press("Open level Sunny Meadow");
  await press("Inspect Bunny 1 in Sunny Meadow");
  await press("Edit Type Code");
  await press("Add behaviour");
  await expect(menu.locator('[data-choice="Label"],[data-choice="Button"]')).toHaveCount(0);
  await expect(menu.locator('[data-choice="Patrol"]')).toContainText("Guard a platform");
  await expect(menu.locator('[data-choice="Follow"]')).toContainText("companion");
  await expect(menu.locator('[data-choice="Drift - Wrap"]')).toContainText("cloud");
  await expect(menu.locator("[data-choice]")).not.toHaveCount(0);
  await expect(menu.locator("[data-choice]:not(:has(small))")).toHaveCount(0);
  await page.screenshot({ path: info.outputPath("behaviour-ideas.png") });
});
