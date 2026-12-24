import { expect, type Page, test } from "@playwright/test";
import { writeScript } from "./code";

function click(page: Page, name: string) {
  return page.getByRole("button", { name, exact: true }).click();
}

test("starting properties and ground checks run in Python", async ({ page }) => {
  await page.goto("/ux7/#Full");
  const script = page.locator(".cm-content");
  await expect(script).toContainText("self.health = 3");
  await expect(script).toContainText("self.is_on_platform()");
  await click(page, "Try Cat");
  await expect(page.locator(".bubble")).toHaveText("Up!");
  await writeScript(
    page,
    "def on_start(self):\n    self.gems = 2 + 3\n    self.health = self.gems\n\ndef on_key_press(self, key):\n    if self.is_on_platform():\n        show_message(str(self.gems))",
  );
  await click(page, "Try Cat");
  await expect(page.locator(".bubble")).toHaveText("5");
  await expect(page.getByLabel("Health")).toHaveText("Health 5");
});

test("conversion keeps the configured values and stays in Python through reset and reload", async ({
  page,
}) => {
  await page.goto("/ux7/?example=Slime#Convert");
  await click(page, "Increase Damage per hit");
  await click(page, "Try Slime");
  await expect(page.getByLabel("Health")).toHaveText("Health 1");
  await click(page, "Convert to Python");
  await expect(page.getByRole("switch")).toHaveCount(0);
  await expect(page.locator(".cm-content")).toContainText("self.damage = 2");
  await writeScript(page, 'def on_collision(self, other):\n    show_message("Safe!")');
  await page.reload();
  await click(page, "Try Slime");
  await expect(page.locator(".bubble")).toHaveText("Safe!");
  await click(page, "Reset");
  await expect(page.getByRole("switch")).toHaveCount(0);
  await expect(page.locator(".cm-content")).toContainText("self.damage = 2");
  await click(page, "Try Slime");
  await expect(page.getByLabel("Health")).toHaveText("Health 1");
});

test("attaching helpers leaves events untouched and their methods run only when called", async ({
  page,
}) => {
  await page.goto("/ux7/#Kit");
  await click(page, "self.leap()");
  await expect(page.locator(".insideMethod")).toContainText("def leap(self)");
  await click(page, "More helpers for Cat");
  const script = page.locator(".cm-content");
  const before = await script.textContent();
  await page.getByRole("switch", { name: "Greeting helper" }).click();
  await expect(script).toHaveText(before!);
  await click(page, "Try Cat");
  await expect(page.locator(".bubble")).toHaveText("Up!");
  await writeScript(
    page,
    'def on_start(self):\n    self.greeting = "It works!"\n    self.say_hello()',
  );
  await click(page, "Play");
  await expect(page.locator(".bubble")).toHaveText("It works!");
  await page.getByRole("switch", { name: "Greeting helper" }).click();
  await expect(script).toContainText("self.say_hello()");
  await expect(page.locator(".classTools")).toContainText("still calls");
});

test("starter code is additive and look inside reflects the running settings", async ({ page }) => {
  await page.goto("/ux7/#Starter");
  await click(page, "Add starter code");
  await click(page, "More helpers for Cat");
  await page.getByRole("switch", { name: "Counter helper" }).click();
  const script = page.locator(".cm-content");
  await expect(script).not.toContainText("count_up");
  await click(page, "Add to on_key_press");
  await expect(script).toContainText("self.count_up()");
  await expect(script.locator(".cm-line", { hasText: "if key" })).toHaveCount(1);
  await expect(script).toContainText("self.leap()");
  await expect(script.locator(".cm-line", { hasText: "def on_key_press" })).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Add to on_key_press" })).toHaveCount(0);
  await click(page, "Try Cat");
  await expect(page.locator(".story")).toContainText("changed count → 1");
  await page.locator('nav a[href="#Inside"]').click();
  await expect(script).toHaveCount(0);
  await click(page, "View Python");
  await click(page, "Increase Jump strength");
  await expect(script).toContainText("self.jump_power = 360");
  await expect(script).toHaveAttribute("contenteditable", "false");
  await click(page, "Try Cat");
  await expect(page.locator(".bubble")).toHaveText("Up!");
});
