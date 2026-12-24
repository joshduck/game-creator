import { expect, type Page, test } from "@playwright/test";
import { writeScript } from "./code";

function button(page: Page, name: string) {
  return page.getByRole("button", { name, exact: true });
}
async function trial(page: Page, name: string) {
  await page.getByLabel("Interaction").selectOption(name);
  await button(page, "Try " + name).click();
}

test("settings produce editable Python and preserve the separate drafts", async ({ page }) => {
  await page.goto("/ux7/?example=Slime#Reveal");
  await button(page, "Increase Damage per hit").click();
  await expect(page.locator(".cm-content")).toContainText("other.health -= 2");
  await button(page, "Edit Python").click();
  await writeScript(page, 'def on_collision(self, other):\n    show_message("Tag!")');
  await button(page, "Try Slime").click();
  await expect(page.locator(".bubble")).toHaveText("Tag!");
  await button(page, "Use settings").click();
  await button(page, "Try Slime").click();
  await expect(page.getByLabel("Health")).toHaveText("Health 1");
  await page.locator("nav a", { hasText: "Python" }).click();
  await expect(page.locator(".cm-content")).toContainText("other.health -= 1");
  await page.reload();
  await page.locator("nav a", { hasText: "Reveal" }).click();
  await button(page, "Resume my code").click();
  await expect(page.locator(".cm-content")).toContainText("Tag!");
  await writeScript(page, "def on_start(self)\n    pass");
  await expect(page.locator(".warning")).toContainText("Line 1");
  await button(page, "Reset").click();
  await expect(page.locator(".warning")).toHaveCount(0);
});

test("behaviour switch, editable event body and inspectable helper run in the same scene", async ({
  page,
}) => {
  await page.goto("/ux7/?example=Star#Mix");
  await page.getByRole("switch").click();
  await button(page, "Try Star").click();
  await expect(page.locator(".story")).toContainText("Got it!");
  await expect(page.getByLabel("Stars")).toHaveText("0");
  await page.locator("nav a", { hasText: "Events" }).click();
  await page.locator(".event .numbers button").first().click();
  await button(page, "Increase number").click();
  await button(page, "Try Star").click();
  await expect(page.getByLabel("Stars")).toHaveText("2");
  await page.locator("nav a", { hasText: "Helpers" }).click();
  await page.locator(".helper summary").click();
  await expect(page.locator(".helper")).toContainText("def collect(star, points)");
  await button(page, "Edit the helper too").click();
  await expect(page.locator(".cm-content")).toContainText("def collect");
  await trial(page, "Game");
  await expect(page.locator(".stageTop")).toContainText("Moon Bridge", { timeout: 10000 });
  await expect(page.locator(".story")).toContainText("entering");
});

test("touch keypad checks a string and shooting damages the target", async ({ page }) => {
  await page.goto("/ux7/#Python");
  await trial(page, "Keypad");
  for (const digit of ["1", "2", "3", "Enter"]) await button(page, digit).click();
  await expect(page.locator(".bubble")).toHaveText("Try again");
  for (const digit of ["3", "1", "4", "Enter"]) await button(page, digit).click();
  await expect(page.locator(".bubble")).toHaveText("Unlocked!");
  await trial(page, "Ship");
  await expect(page.getByLabel("Health")).toHaveText("Health 2", { timeout: 9000 });
});

test("sword, carry, guard sensors and switch work in the playground", async ({ page }) => {
  await page.goto("/ux7/");
  await trial(page, "Hero");
  await expect(page.locator(".story")).toContainText("Ghost 1 disappeared");
  await trial(page, "Box");
  await expect(page.locator(".stageTop")).toContainText("Carrying box");
  await button(page, "Drop · X").click();
  await expect(page.locator(".stageTop")).toContainText("Hands free");
  await trial(page, "Guard");
  await button(page, "Move wall closer").click();
  await expect(page.locator(".story")).toContainText("wall");
  await expect(page.locator(".story")).toContainText("edge", { timeout: 9000 });
  await trial(page, "Switch");
  await expect(page.locator(".story")).toContainText("Beacon 2 changed lit → true");
});
