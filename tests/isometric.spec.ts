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
  await press("Replay");
  await expect(page.locator(".replayEvents ol")).toContainText("Shipping Box ran its tap code");
  await expect(page.locator(".replayEvents ol")).toContainText("Carrot Bed");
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
  const style = library.getByLabel("Game style");
  await expect(style).toHaveValue("Isometric");
  await style.selectOption("Platform");
  await expect(b("Stone Well")).toHaveCount(0);
  await style.selectOption("Top down");
  await expect(b("Stone Well")).toHaveCount(0);
  await style.selectOption("Isometric");
  await page.screenshot({ path: info.outputPath("library.png") });
  await press("Stone Well");
  await point(80, 104, "[data-stage]");
  await press("Done");
  await press("Map");
  await press("Rock");
  await point(240, 152, "[data-stage]");
  await press("Done");
  await expect(page.locator(".gameTitle small")).toHaveText("Saved in this browser");
  await page.reload();
  await press("Files");
  const download = page.waitForEvent("download");
  await press("Back up project");
  const zip = unzipSync(await readFile(await (await download).path()));
  const saved = JSON.parse(strFromU8(zip["game.json"]!));
  expect(saved.levels[0].grid).toBe("Diamond");
  expect(saved.levels[0].drawingOrder).toBe("Automatic");
  expect(saved.levels[0].perspective).toBeUndefined();
  const rock = Object.values(saved.levels[0].ground as Record<string, string>)
    .map((id) => saved.tileTypes[id])
    .find((t) => t.name === "Rock");
  expect(rock.name).toBe("Rock");
  expect(rock.pixels).toHaveLength(512);
  await press("Close");
  await press("Open level Dream Room");
  await expect(page.getByRole("button", { name: /Show more/ })).toHaveCount(0);
  await press("Inspect Stone Well 1 in Dream Room");
  expect(
    Math.abs(Number(await page.getByLabel("X", { exact: true }).inputValue()) - 80),
  ).toBeLessThanOrEqual(1);
  expect(
    Math.abs(Number(await page.getByLabel("Y", { exact: true }).inputValue()) - 104),
  ).toBeLessThanOrEqual(1);
  await page.screenshot({ path: info.outputPath("placed.png") });
  await press("Game");
  await press("Open level Dream Room");
  await expect(page.getByText("Map layout")).toHaveCount(0);
  await press("Map");
  await press("Square");
  await press("Diamond");
  await expect(b("Diamond")).toHaveAttribute("aria-pressed", "true");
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
  await page.getByRole("heading", { name: "Physics" }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath("size.png") });
  await press("Edit Code");
  await writeScript(
    page,
    `def on_start(self):
    if self.left == 336 and self.top == 128 and self.right == 368 and self.bottom == 144:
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

test(
  "edit a shared hitbox by touch, undo, save and switch map views",
  { tag: "@stack" },
  async ({ page, isMobile }, info) => {
    const { press, b } = tools(page, isMobile);
    await page.goto("/?starter=farm");
    await press("Open level Little Farm");
    await press("Inspect Stone Well 1 in Little Farm");
    const z = page.getByLabel("Depth", { exact: true });
    const scale = page.getByLabel("Scale", { exact: true });
    await scale.fill("150");
    await scale.press("Enter");
    await z.fill("9");
    await z.press("Enter");
    await press("Edit Type Pixels");
    await press("Hitbox");
    await expect(b("Box")).toHaveCount(0);
    await expect(b("Diamond")).toHaveCount(0);
    const area = page.locator(".hitArea");
    const path = area.locator("path").first();
    const preset = await path.getAttribute("d");
    await press("Clear");
    const rect = (await area.boundingBox())!;
    async function dot(x: number, y: number) {
      const position = { x: ((x + 0.5) * rect.width) / 42, y: ((y + 0.5) * rect.height) / 45 };
      if (isMobile) await area.tap({ position });
      else await area.click({ position });
    }
    await dot(21, 6);
    await expect(path).toHaveAttribute("d", "M21,6h1v1h-1Z");
    await press("Undo");
    await expect(path).toHaveAttribute("d", "");
    await press("Undo");
    await expect(path).toHaveAttribute("d", preset!);
    await press("Redo");
    await press("Redo");
    await dot(23, 6);
    await press("Erase");
    await dot(21, 6);
    await expect(path).toHaveAttribute("d", "M23,6h1v1h-1Z");
    await press("Paint");
    await dot(1, 2);
    const savedMask = await path.getAttribute("d");
    await page.screenshot({ path: info.outputPath("painted-hitbox.png") });
    await press("Close editor");
    await expect(page.locator(".gameTitle small")).toHaveText("Saved in this browser");
    await page.reload();
    await press("Open level Little Farm");
    await press("Map");
    await press("Square");
    await expect(b("Grass")).toBeVisible();
    await expect(b("Slate")).toHaveCount(0);
    await press("Close menu");
    await press("Game");
    await press("Open level Little Farm");
    await press("Inspect Stone Well 1 in Little Farm");
    await expect(scale).toHaveValue("150");
    await expect(page.getByLabel("Depth", { exact: true })).toHaveValue("9");
    await press("Edit Type Pixels");
    await press("Hitbox");
    await expect(path).toHaveAttribute("d", savedMask!);
    await press("Close editor");
    await press("Game");
    await press("Open level Little Farm");
    await press("Map");
    await press("Diamond");
    await expect(b("Grass")).toHaveCount(0);
    await expect(b("Slate")).toHaveCount(1);
  },
);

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
  await press("Edit Type Code");
  await expect(
    page.locator(".cm-content").filter({ hasText: "go_to_frame(4)" }).first(),
  ).toBeVisible();
  await page.screenshot({ path: info.outputPath("frames-code.png") });
});

test("object placement stays free on both maps", async ({ page, isMobile }, info) => {
  const { press, point, b } = tools(page, isMobile);
  await page.goto("/?starter=room");
  await press("Object");
  await expect(b("Snap to grid Off")).toHaveCount(0);
  await page.screenshot({ path: info.outputPath("snapping.png") });
  await press("Add Planter");
  await point(54, 89, "[data-stage]");
  await press("Done");
  await press("Game");
  await press("Open level Dream Room");
  await press("Map");
  await press("Square");
  await press("Close menu");
  await press("Object");
  await expect(b("Snap to map Off")).toHaveCount(0);
  await press("Add Planter");
  await point(307, 82, "[data-stage]");
  await press("Done");
  await press("Files");
  const download = page.waitForEvent("download");
  await press("Back up project");
  const files = unzipSync(await readFile(await (await download).path()));
  const l = JSON.parse(strFromU8(files["game.json"]!)).levels[0];
  expect(Math.abs(l.items.at(-2).x - 54)).toBeLessThanOrEqual(1);
  expect(Math.abs(l.items.at(-2).y - 89)).toBeLessThanOrEqual(1);
  expect(Math.abs(l.items.at(-1).x - 307)).toBeLessThanOrEqual(1);
  expect(Math.abs(l.items.at(-1).y - 82)).toBeLessThanOrEqual(1);
  expect(Object.keys(l.ground)).toHaveLength(100);
  expect(l.otherGround).toBeUndefined();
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
    if self.is_touching_point(352, 136) and not self.is_touching_point(337, 129):
        game.coins = self.z

def on_tap(self):
    self.z += 2
    game.coins = self.z`,
  );
  await press("Play level");
  await expect(page.locator(".hud")).toContainText("Coins 15", { timeout: 11000 });
});

test("mix both palettes and keep a solid diamond after reload", async ({
  page,
  isMobile,
}, info) => {
  const { b, press, point } = tools(page, isMobile);
  await page.goto("/?starter=farm");
  await press("Map");
  await press("Square");
  await expect(b("Grass")).toBeVisible();
  await press("Diamond");
  await press("Slate");
  await point(240, 120, "[data-stage]");
  await page.getByRole("button", { name: /^Solid Block/ }).click();
  await page.screenshot({ path: info.outputPath("solid.png") });
  await press("Done");
  await expect(page.locator(".gameTitle small")).toHaveText("Saved in this browser");
  await page.reload();
  await press("Edit Code");
  await writeScript(
    page,
    `def on_start(self):
    if player.can_move_by(8, 0) and not player.can_move_by(50, 0):
        game.coins = 1

def on_update(self):
    if player.x > 289:
        game.coins = 3
    elif player.x > 274 and game.coins == 1:
        game.coins = 2`,
  );
  await press("Play level");
  const hud = page.locator(".hud");
  await expect(hud).toContainText("Coins 1", { timeout: 10000 });
  await page.keyboard.down("ArrowRight");
  await expect(hud).toContainText("Coins 2");
  await page.waitForTimeout(700);
  await page.keyboard.up("ArrowRight");
  await expect(hud).toContainText("Coins 2");
});

test("a tile shape copy keeps its source and changes the paint grid", async ({
  page,
  isMobile,
}) => {
  const { press, point } = tools(page, isMobile);
  await page.goto("/?starter=farm");
  await press("Map");
  await press("Slate");
  await press("Square");
  await expect(page.getByText("Slate square").first()).toBeVisible();
  await point(70, 68, "[data-stage]");
  await press("Done");
  await press("Map");
  await expect(page.getByRole("button", { name: "Slate square", exact: true })).toBeVisible();
  await press("Diamond");
  await expect(page.getByRole("button", { name: "Slate", exact: true })).toBeVisible();
});

test("a free-moving player can slide along the stone well's diamond base", async ({
  page,
  isMobile,
}) => {
  const { press } = tools(page, isMobile);
  await page.goto("/?starter=farm");
  await press("Edit Code");
  await writeScript(
    page,
    `def on_start(self):
    player.slide_around_obstacles()

def on_update(self):
    if player.x > 374 and player.y != 144:
        game.coins = 1`,
  );
  await press("Play level");
  const hud = page.locator(".hud");
  await expect(hud).toContainText("Coins 0", { timeout: 10000 });
  await page.keyboard.down("ArrowRight");
  await expect(hud).toContainText("Coins 1", { timeout: 10000 });
  await page.keyboard.up("ArrowRight");
});

test("a player placed inside a solid well eases out without input or a slide card", async ({
  page,
  isMobile,
}) => {
  const { press } = tools(page, isMobile);
  await page.goto("/?starter=farm");
  await press("Edit Code");
  await writeScript(
    page,
    `def on_start(self):
    player.move_to(352, 144)
    self.last_x = 352
    self.last_y = 144

def on_update(self):
    dx = player.x - self.last_x
    dy = player.y - self.last_y
    assert dx * dx + dy * dy <= 1.001
    self.last_x = player.x
    self.last_y = player.y
    if level.time > 0.5 and dx == 0 and dy == 0:
        if player.x != 352 or player.y != 144:
            game.coins = 1`,
  );
  await press("Play level");
  await expect(page.locator(".hud")).toContainText("Coins 1", { timeout: 12000 });
});
