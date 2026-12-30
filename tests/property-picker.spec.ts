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
  await addBehaviour(page, "Go to level");
  await expect(page.locator(".ruleStack")).toContainText("game.load_level(self.target)");
  await expect(page.locator(".propertySchema").filter({ hasText: "Go to" })).toContainText(
    "Level name",
  );
  await expect(page.getByRole("combobox", { name: "Go to", exact: true })).toHaveCount(0);
  await b(page, "Delete Go to level").click();
  await expect(page.locator(".propertySchema").filter({ hasText: "Go to" })).toHaveCount(0);
});
