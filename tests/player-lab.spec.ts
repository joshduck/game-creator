import { expect, type Page, test } from "@playwright/test";
import { writeScript } from "./code";

const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true });
async function add(p: Page, source: string, event: string) {
  await button(p, "Add event").click();
  await button(p, source).click();
  await button(p, event).click();
}
test("the same controls receive the current player and all four globals", async ({ page }) => {
  await page.goto("/ux10/");
  await writeScript(
    page,
    `def on_key_press():
    if controls.is_key_down("a"):
        game.score += 1
        show_message(level.name + " " + player.name + " " + str(game.score))`,
  );
  for (const [place, expected] of ["Orchard Cat_1 1", "Moon Gate Bunny_1 1"].entries()) {
    await page.getByLabel("Level", { exact: true }).selectOption(String(place));
    await button(page, "Play").click();
    await button(page, "A").click();
    await expect(page.locator(".clue")).toHaveText(expected);
    await button(page, "Stop").click();
  }
});
test("duplicate players block play and zero players can run timers", async ({ page }) => {
  await page.goto("/ux10/");
  await page.getByLabel("Cat count").selectOption("2");
  await expect(page.getByRole("alert")).toContainText("Cat 1, Cat 2");
  await expect(button(page, "Play")).toBeDisabled();
  await page.getByLabel("Cat count").selectOption("1");
  await page.getByLabel("Bunny count").selectOption("1");
  await expect(page.getByRole("alert")).toContainText("Cat 1, Bunny 1");
  await page.getByLabel("Cat Player behaviour").uncheck();
  await expect(page.locator(".roleBox code")).toContainText("Bunny 1");
  await page.getByLabel("Bunny Player behaviour").uncheck();
  await add(page, "Timer", "Every few seconds");
  await page.getByLabel("Seconds").selectOption("0.5");
  await writeScript(
    page,
    `def on_timer():
    if player is None:
        show_message("No player needed")`,
  );
  await button(page, "Play").click();
  await expect(page.locator(".clue")).toHaveText("No player needed");
  await button(page, "Stop").click();
  await writeScript(page, "def on_timer():\n    player.jump()");
  await button(page, "Play").click();
  await expect(page.getByRole("alert")).toContainText("No player here");
});
test("object-first events support release, tap and Player contacts", async ({ page }) => {
  await page.goto("/ux10/");
  await add(page, "Player", "Touches");
  await expect(page.locator(".cm-content")).toContainText("def on_touch(player, key):");
  await page.getByLabel("Touches", { exact: true }).selectOption("Door");
  await expect(page.locator(".cm-content")).toContainText("def on_touch(player, door):");
  await writeScript(page, "def on_touch(hero, gate):\n    log(hero.name)");
  await page.getByLabel("Touches", { exact: true }).selectOption("Key");
  await expect(page.locator(".cm-content")).toContainText("def on_touch(hero, gate):");
  await add(page, "Controls", "Released");
  await page.getByLabel("Key", { exact: true }).selectOption("Up");
  await writeScript(page, 'def on_key_release():\n    show_message("Released")');
  await button(page, "Play").click();
  await page.keyboard.press("ArrowUp");
  await expect(page.locator(".clue")).toHaveText("Released");
  await button(page, "Stop").click();
  await add(page, "Player", "Tapped");
  await writeScript(page, "def on_tap(hero):\n    show_message(hero.name)");
  await button(page, "Play").click();
  await expect(page.locator(".clue")).toContainText("Pick up");
  const canvas = page.locator("canvas");
  const bounds = (await canvas.boundingBox())!;
  await canvas.click({
    position: { x: (bounds.width * 28) / 384, y: (bounds.height * 164) / 216 },
  });
  await expect(page.locator(".clue")).toHaveText("Cat_1");
});
test("movement code carries the key to the second player and preserves game properties", async ({
  page,
}) => {
  test.setTimeout(40000);
  await page.goto("/ux10/");
  await add(page, "Level", "Level starts");
  await writeScript(page, 'def on_level_start(level):\n    log("Score " + str(game.score))');
  await button(page, "Play").click();
  await expect(page.locator("ol")).toContainText("Score 0");
  await page.keyboard.down("ArrowRight");
  await expect(page.locator("ol")).toContainText("Key 1 + Cat 1");
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("b");
    await page.waitForTimeout(200);
    if ((await page.locator("ol").innerText()).includes("Sword")) break;
  }
  await expect(page.locator("ol")).toContainText("Sword");
  await expect(page.locator(".questStage strong")).toHaveText("Moon Gate", { timeout: 15000 });
  await page.keyboard.up("ArrowRight");
  await expect(page.locator("ol")).toContainText("Score 1");
  await expect(page.locator(".badge")).toContainText("Bunny 1");
  await page.getByLabel("Gate code").fill("314");
  await button(page, "Enter code").click();
  await expect(page.locator(".clue")).toContainText("Unlocked");
  await page.keyboard.down("ArrowRight");
  await expect(page.locator("ol")).toContainText("Key 1 + Bunny 1");
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("b");
    await page.waitForTimeout(200);
    if ((await page.locator("ol").innerText()).includes("Sword")) break;
  }
  await expect(page.locator(".clue")).toHaveText("Both gates cleared!", { timeout: 13000 });
  await page.keyboard.up("ArrowRight");
});
