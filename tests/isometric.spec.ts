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
  await press("Snap to grid Off");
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
  const rock = saved.tileTypes[saved.levels[0].ground[14 * 16 + 11]];
  expect(rock.name).toBe("Rock");
  expect(rock.pixels).toHaveLength(512);
  await press("Close");
  await press("Open level Dream Room");
  await page.getByRole("button", { name: /Show more/ }).click();
  await press("Inspect Stone Well 1 in Dream Room");
  await expect(page.getByLabel("X", { exact: true })).toHaveValue("112");
  await expect(page.getByLabel("Y", { exact: true })).toHaveValue("224");
  await page.screenshot({ path: info.outputPath("placed.png") });
  await press("Game");
  await press("Open level Dream Room");
  await press("2D");
  await press("Isometric");
  await expect(page.getByRole("combobox", { name: "Placement", exact: true })).toHaveCount(0);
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
  await page.getByRole("heading", { name: "Collisions and layers" }).scrollIntoViewIfNeeded();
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

test("edit a shared hitbox by touch, undo, save and switch map views", async ({
  page,
  isMobile,
}, info) => {
  const { press, b } = tools(page, isMobile);
  await page.goto("/?starter=farm");
  await press("Open level Little Farm");
  await press("Inspect Stone Well 1 in Little Farm");
  const z = page.getByLabel("Z · Height in pixels", { exact: true });
  await z.fill("9");
  await z.press("Enter");
  await press("Edit Type Pixels");
  await press("Hitbox");
  await press("Box");
  await press("Diamond");
  const handle = await b("Drag corner 4").boundingBox();
  expect(handle!.x).toBeGreaterThan(0);
  if (!isMobile) {
    await page.mouse.move(handle!.x + 22, handle!.y + 22);
    await page.mouse.down();
    await page.mouse.move(handle!.x + 58, handle!.y + 22, { steps: 5 });
    await page.mouse.up();
    await expect(page.locator(".hitTools")).not.toContainText("X 0 ·");
    await press("Undo");
    await press("Select corner 1");
  }
  await press("Move corner down");
  await expect(page.locator(".hitTools")).toContainText("X 21 · Y 1");
  await press("Undo");
  await expect(page.locator(".hitTools")).toContainText("X 21 · Y 0");
  await press("Redo");
  await press("Select corner 2");
  await press("Move corner left");
  await page.screenshot({ path: info.outputPath("corners.png") });
  await press("Save artwork");
  await expect(page.locator(".gameTitle small")).toHaveText("Saved on device");
  await page.reload();
  await press("Open level Little Farm");
  await press("2D");
  await press("Map");
  await expect(b("Grass")).toBeVisible();
  await expect(b("Slate")).toHaveCount(0);
  await press("Close menu");
  await press("Game");
  await press("Open level Little Farm");
  await press("Inspect Stone Well 1 in Little Farm");
  await expect(page.getByLabel("Z · Stacking order", { exact: true })).toHaveValue("9");
  await press("Edit Type Pixels");
  await press("Hitbox");
  await expect(page.locator(".hitTools")).toContainText("X 21 · Y 1");
  await press("Select corner 2");
  await expect(page.locator(".hitTools")).toContainText("X 41 · Y 22.5");
  await press("Close editor");
  await press("Game");
  await press("Open level Little Farm");
  await press("Isometric");
  await press("Map");
  await expect(b("Grass")).toHaveCount(0);
  await expect(b("Slate")).toHaveCount(1);
});

test("the numbered frames in the sample are selected by editable Python", async ({
  page,
  isMobile,
}, info) => {
  const { press } = tools(page, isMobile);
  await page.goto("/?starter=farm");
  await press("Open level Little Farm");
  await press("Inspect Hill Farmer 1 in Little Farm");
  await press("Edit Type Pixels");
  await expect(page.locator(".frameStrip button")).toHaveText(["1", "2", "3", "4"]);
  await page.screenshot({ path: info.outputPath("numbered.png") });
  await press("Close editor");
  await press("Edit Code");
  await expect(
    page.locator(".cm-content").filter({ hasText: "go_to_frame(4)" }).first(),
  ).toBeVisible();
  await page.screenshot({ path: info.outputPath("frames-code.png") });
});

test("free placement is the default and Object can snap to either map", async ({
  page,
  isMobile,
}, info) => {
  const { press, point, b } = tools(page, isMobile);
  await page.goto("/?starter=room");
  await press("Object");
  await expect(b("Snap to grid Off")).toHaveAttribute("aria-pressed", "false");
  await page.screenshot({ path: info.outputPath("snapping.png") });
  await press("Add Planter");
  await point(54, 89, "[data-stage]");
  await press("Done");
  await press("Game");
  await press("Open level Dream Room");
  await press("2D");
  await press("Object");
  await press("Snap to map Off");
  await press("Add Planter");
  await point(54, 89, "[data-stage]");
  await press("Done");
  await press("Files");
  const download = page.waitForEvent("download");
  await press("Export project");
  const files = unzipSync(await readFile(await (await download).path()));
  const l = JSON.parse(strFromU8(files["game.json"]!)).levels[0];
  expect(l.items.at(-2).x % 16 || l.items.at(-2).y % 16).toBeTruthy();
  expect(l.items.at(-1).x % 16).toBe(0);
  expect(l.items.at(-1).y % 16).toBe(0);
  expect(Object.keys(l.ground)).toHaveLength(0);
  expect(Object.keys(l.otherGround)).toHaveLength(100);
});
test("Python sees the four corners and changing z never changes the ground", async ({
  page,
  isMobile,
}) => {
  const { press } = tools(page, isMobile);
  await page.goto("/?starter=farm");
  await press("Open level Little Farm");
  await press("Inspect Stone Well 1 in Little Farm");
  await press("Edit Type Code");
  await writeScript(
    page,
    `def on_start(self):
    self.z = 15
    if self.is_touching_point(230, 140) and not self.is_touching_point(220, 140):
        game.coins = self.z

def on_tap(self):
    self.z += 2
    game.coins = self.z`,
  );
  await press("Play level");
  await expect(page.locator(".hud")).toContainText("Coins 15", { timeout: 11000 });
});
