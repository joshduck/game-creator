import { readFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";
import { strFromU8, unzipSync } from "fflate";
import { writeScript } from "./code";

function tools(page: Page, mobile: boolean) {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  const press = (name: string) => (mobile ? b(name).tap() : b(name).click());
  async function point(x: number, y: number, selector = ".view canvas") {
    const canvas = page.locator(selector);
    const box = await canvas.boundingBox();
    if (!box) throw new Error("Missing canvas");
    const position = { x: (x * box.width) / 384, y: (y * box.height) / 216 };
    if (mobile) await canvas.tap({ position });
    else await canvas.click({ position });
  }
  return { press, b, point };
}
test("plant, harvest, sell and buy more seeds on a diamond map", async ({
  page,
  isMobile,
}, info) => {
  const { press, point } = tools(page, isMobile);
  await page.goto("/?starter=farm");
  await press("Play level");
  const hud = page.locator(".hud");
  await expect(hud).toContainText("Seeds 4", { timeout: 14000 });
  await point(224, 142);
  await expect(hud).toContainText("Seeds 3");
  await expect(async () => {
    await point(224, 142);
    await expect(hud).toContainText("Carrots 1", { timeout: 500 });
  }).toPass({ timeout: 9000 });
  await point(160, 45);
  await expect(hud).toContainText("Coins 2");
  await point(224, 75);
  await expect(hud).toContainText("Seeds 5");
  await page.screenshot({ path: info.outputPath("farm.png") });
  await press("What happened?");
  await page.getByText("See values and full log", { exact: true }).click();
  await expect(page.locator(".historyPanel pre")).toContainText("Carrot Bed");
});
test("filter the library by perspective, place an object, paint and save", async ({
  page,
  isMobile,
}, info) => {
  const { press, b, point } = tools(page, isMobile);
  await page.goto("/?starter=room");
  await press("Object");
  await press("Library");
  const library = page.getByRole("dialog");
  await expect(
    library.getByRole("button", { name: "Isometric", exact: true }).first(),
  ).toHaveAttribute("aria-pressed", "true");
  await press("Platform");
  await expect(b("Stone Well")).toHaveCount(0);
  await press("Top down");
  await expect(b("Stone Well")).toHaveCount(0);
  await library.getByRole("button", { name: "Isometric", exact: true }).first().click();
  await page.screenshot({ path: info.outputPath("library.png") });
  await press("Stone Well");
  await point(80, 112, "[data-stage]");
  await press("Done");
  await press("Map");
  await press("Rock");
  await point(240, 152, "[data-stage]");
  await press("Done");
  await expect(page.locator(".gameTitle small")).toHaveText("Saved on device");
  await page.reload();
  await press("Files");
  const download = page.waitForEvent("download");
  await press("Export project");
  const zip = unzipSync(await readFile(await (await download).path()));
  const saved = JSON.parse(strFromU8(zip["game.json"]!));
  expect(saved.levels[0].perspective).toBe("Isometric");
  // Screen (240, 152) is the centre of column 14, row 11.
  expect(saved.levels[0].ground[14 * 16 + 11]).toBe("Rock");
  await press("Close");
  await press("Open level Dream Room");
  await page.getByRole("button", { name: /Show more/ }).click();
  await press("Inspect Stone Well 1 in Dream Room");
  await expect(page.getByLabel("X", { exact: true })).toHaveValue("112");
  await expect(page.getByLabel("Y", { exact: true })).toHaveValue("224");
  await page.screenshot({ path: info.outputPath("placed.png") });
  await press("Game");
  await press("Open level Dream Room");
  await press("Top down");
  await press("Isometric");
  await page.getByRole("combobox", { name: "Placement", exact: true }).selectOption("8");
  await page.getByRole("combobox", { name: "Movement", exact: true }).selectOption("grid");
  await page.screenshot({ path: info.outputPath("perspective.png") });
});
test("moving right on the screen collects a crystal across the grid", async ({
  page,
  isMobile,
}, info) => {
  const { press } = tools(page, isMobile);
  await page.goto("/?starter=village");
  await press("Play level");
  const hud = page.locator(".hud");
  await expect(hud).toContainText("Crystals 0", { timeout: 14000 });
  await page.keyboard.down("ArrowRight");
  await expect(hud).toContainText("Crystals 1");
  await page.keyboard.up("ArrowRight");
  await page.screenshot({ path: info.outputPath("village.png") });
});

test("the well blocks the player at the same base that Python reports", async ({
  page,
  isMobile,
}, info) => {
  const { press } = tools(page, isMobile);
  await page.goto("/?starter=farm");
  await press("Open level Little Farm");
  await press("Inspect Stone Well 1 in Little Farm");
  await page.screenshot({ path: info.outputPath("well.png") });
  await press("Type: Stone Well");
  await expect(page.getByLabel("Solid", { exact: true })).toBeChecked();
  await page.getByRole("heading", { name: "Ground area" }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath("size.png") });
  await press("Edit Code");
  await writeScript(
    page,
    `def on_start(self):
    if self.left == 224 and self.top == 128 and self.right == 240 and self.bottom == 144:
        game.coins = 1

def on_touch(self, other):
    if other is player and self.is_touching(player):
        game.coins = 2`,
  );
  await press("Play level");
  const hud = page.locator(".hud");
  await expect(hud).toContainText("Coins 1", { timeout: 10000 });
  await page.keyboard.down("ArrowRight");
  await expect(hud).toContainText("Coins 2");
  await page.keyboard.up("ArrowRight");
});
