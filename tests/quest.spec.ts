import { expect, type Page, test } from "@playwright/test";
import { writeScript } from "./code";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
test("a key runs once per matching instance and sheets stay independent", async ({ page }) => {
  await page.goto("/ux9/");
  const target = page.getByLabel("Object type", { exact: true });
  const level = page.getByLabel("Level", { exact: true });
  const key = page.getByLabel("Key", { exact: true });
  await expect(key.locator("option")).toHaveText(["Left", "Right", "Up", "Down", "A", "B"]);
  await expect(target.locator("option")).toHaveText([
    "Cat",
    "Key",
    "Guard",
    "Door",
    "Sword",
    "Keypad",
  ]);
  await writeScript(page, "def on_key_press(hero):\n    hero.jump(8)\n    show_message(hero.name)");
  await button(page, "Play").click();
  await button(page, "A").click();
  await expect(page.locator("ol")).toContainText("Cat 1 · A");
  await expect(page.locator("ol")).toContainText("Cat 2 · A");
  await expect(page.locator("li")).toHaveCount(2);
  await button(page, "Stop").click();
  await key.selectOption("Up");
  await target.selectOption("Guard");
  await level.selectOption("1");
  await expect(target).toHaveValue("Guard");
  await button(page, "Play").click();
  await page.keyboard.down("ArrowUp");
  await page.keyboard.down("ArrowUp");
  await page.keyboard.up("ArrowUp");
  await expect(page.locator("li")).toHaveText(["1 · Guard 1 · Up"]);
  await button(page, "Sheet per level").click();
  await expect(target).toHaveValue("Cat");
  await target.selectOption("Door");
  await level.selectOption("0");
  await expect(target).toHaveValue("Cat");
  await level.selectOption("1");
  await expect(target).toHaveValue("Door");
  await button(page, "One game sheet").click();
  await expect(target).toHaveValue("Guard");
  await expect(page.locator(".cm-content")).toContainText("hero.jump(8)");
  await writeScript(page, "def on_key_press():\n    pass");
  await expect(page.getByRole("alert")).toContainText("on_key_press(guard)");
});
test("a sword clears the guard and the carried key opens both gates with a PIN", async ({
  page,
}) => {
  test.setTimeout(55000);
  await page.goto("/ux9/");
  await button(page, "Sheet per level").click();
  await button(page, "Play").click();
  for (const place of [0, 1]) {
    await expect(page.locator(".questStage strong")).toHaveText(place ? "Moon Gate" : "Orchard", {
      timeout: 16000,
    });
    await expect(page.locator(".clue")).toContainText(place ? "314" : "Pick up");
    if (place) {
      await page.getByLabel("Gate code").fill("9");
      await button(page, "Enter code").click();
      await expect(page.locator(".clue")).toHaveText("Try again");
      await page.getByLabel("Gate code").fill("314");
      await button(page, "Enter code").click();
      await expect(page.locator(".clue")).toContainText("Unlocked");
    }
    await page.keyboard.down("ArrowRight");
    await expect(page.locator("ol")).toContainText("Cat 1 + Key 1");
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("b");
      await page.waitForTimeout(200);
      if ((await page.locator("ol").innerText()).includes("Sword")) break;
    }
    await expect(page.locator("ol")).toContainText("Sword");
    await expect(page.locator("ol")).toContainText("Cat 1 + Door 1", { timeout: 10000 });
    await page.keyboard.up("ArrowRight");
  }
  await expect(page.locator(".clue")).toHaveText("Both gates cleared!");
});

test("hold the move button, drop the key and pick it up again", async ({ page }, info) => {
  await page.goto("/ux9/");
  await button(page, "Play").click();
  await expect(page.locator(".clue")).toContainText("Pick up");
  const right = button(page, "Right");
  const bounds = (await right.boundingBox())!;
  await page.mouse.move(bounds.x + 12, bounds.y + 12);
  await page.mouse.down();
  await expect(page.locator("ol")).toContainText("Cat 1 + Key 1");
  await page.mouse.up();
  const drop = button(page, "Down");
  if (info.project.name === "tablet") await drop.tap();
  else await drop.click();
  await expect(page.locator("ol")).toContainText("Cat 1 · Down");
  await page.keyboard.down("ArrowRight");
  await expect(page.locator("li", { hasText: "Cat 1 + Key 1" })).toHaveCount(2);
  await page.keyboard.up("ArrowRight");
  await button(page, "Stop").click();
  await expect(page.locator("iframe")).toHaveCount(0);
});

test("old numbered targets become types and keep the original Python", async ({ page }) => {
  const code = "def on_key_press(friend):\n    friend.jump(5)";
  const original = JSON.stringify(
    Array.from({ length: 3 }, () =>
      ["Jump", "Attack", "Drop"].map((key) => ({
        id: key,
        when: "key",
        target: "Cat_2",
        key,
        other: "Key",
        code,
      })),
    ),
  );
  await page.addInitScript((value) => localStorage.setItem("key-quest-v1", value), original);
  await page.goto("/ux9/");
  await expect(page.locator(".rowTitle")).toHaveText(["1A → Cat", "2B → Cat", "3Down → Cat"]);
  await expect(page.locator(".cm-content")).toContainText("friend.jump(5)");
  await page.getByLabel("Key", { exact: true }).selectOption("Left");
  await page.reload();
  await expect(page.getByLabel("Key", { exact: true })).toHaveValue("Left");
  expect(await page.evaluate(() => localStorage.getItem("key-quest-v1"))).toBe(original);
});
