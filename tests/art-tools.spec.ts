import { readFile } from "node:fs/promises";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { strFromU8, unzipSync } from "fflate";
import type { Game } from "../src/editor/model";

function controls(page: Page, touch: boolean) {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const tap = (name: string) => (touch ? button(name).tap() : button(name).click());
  async function point(canvas: Locator, x: number, y: number) {
    const size = await canvas.boundingBox();
    if (!size) throw Error("Canvas missing");
    const position = {
      x: ((x + 0.5) * size.width) / Number(await canvas.getAttribute("width")),
      y: ((y + 0.5) * size.height) / Number(await canvas.getAttribute("height")),
    };
    if (touch) await canvas.tap({ position });
    else await canvas.click({ position });
  }
  const art = page.getByLabel("Draw pixels");
  const count = () =>
    art.evaluate((c: HTMLCanvasElement) => {
      const rgba = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
      return rgba.filter((value, i) => i % 4 === 3 && value === 255).length;
    });
  return { button, tap, point, art, count };
}

test("one background list and 24 editable tiles round-trip with artwork and collisions", async ({
  page,
  isMobile,
}, info) => {
  const { button, tap, point } = controls(page, isMobile);
  await page.goto("/?starter=garden");
  const stage = page.getByLabel("Level canvas");
  await tap("Background");
  const previews = page.locator(".sceneGrid canvas");
  await expect(previews).toHaveCount(24);
  expect(
    await previews.evaluateAll(
      (nodes) => new Set(nodes.map((n) => (n as HTMLCanvasElement).toDataURL())).size,
    ),
  ).toBe(24);
  await expect(button("Garden grass")).toHaveAttribute("aria-pressed", "true");
  await page.screenshot({ path: info.outputPath("backgrounds.png") });
  await tap("Twilight");
  await tap("Background");
  await tap("Dungeon");
  await tap("Map");
  const tiles = page.getByRole("region", { name: "Tiles" }).locator("canvas");
  await expect(tiles).toHaveCount(24);
  expect(
    await tiles.evaluateAll(
      (nodes) => new Set(nodes.map((n) => (n as HTMLCanvasElement).toDataURL())).size,
    ),
  ).toBe(24);
  await page.screenshot({ path: info.outputPath("map-tiles.png") });
  await tap("Path");
  await expect(page.locator('.tileOptions [aria-pressed="true"]')).toContainText("Scenery");
  await point(stage, 136, 88);
  await tap("Map");
  await tap("Hedge");
  await expect(page.locator('.tileOptions [aria-pressed="true"]')).toContainText("Solid");
  await point(stage, 152, 88);
  await expect(page.locator(".gameTitle small")).toHaveText("Saved on device");
  await page.reload();
  await tap("Background");
  await expect(button("Dungeon")).toHaveAttribute("aria-pressed", "true");
  await tap("Close menu");
  await tap("Files");
  const pending = page.waitForEvent("download");
  await tap("Export project");
  const zip = await (await pending).path();
  const files = unzipSync(await readFile(zip));
  const game: Game = JSON.parse(strFromU8(files["game.json"]!));
  const level = game.levels[0]!;
  expect(level.backdrop?.floor).toBe("Dungeon");
  const settings = game.tileTypes!;
  for (const [col, name, kind] of [
    [8, "Path", "scenery"],
    [9, "Hedge", "wall"],
  ] as const) {
    const id = level.ground[col * 16 + 5]!;
    expect(id).toMatch(/^tile-/);
    expect(settings[id]).toMatchObject({ name, collision: kind });
    expect(settings[id]?.pixels).toHaveLength(256);
  }
  await page.getByLabel("Import project").setInputFiles(zip);
  await expect(page.locator(".scopeHead strong")).toContainText("Garden Trail copy");
  await tap("Play level");
  await expect(page.getByLabel("Game preview")).toBeVisible();
  await tap("Stop");
});

for (const tile of [true, false])
  test(
    "round brush clips at edges and erases on a " + (tile ? "tile" : "sprite"),
    async ({ page, isMobile }, info) => {
      const { button, tap, art, point, count } = controls(page, isMobile);
      await page.goto("/");
      await tap(tile ? "Map" : "Object");
      await tap("Draw New");
      await expect(button("Brush size 1 pixel")).toHaveAttribute("aria-pressed", "true");
      for (const [width, pixels] of [
        [1, 1],
        [3, 5],
        [5, 21],
        [7, 37],
      ]) {
        if (width !== 1) await tap("Brush size " + width + " pixels");
        await point(art, 8, 8);
        await expect.poll(count).toBe(pixels);
      }
      await page.screenshot({ path: info.outputPath("brush.png") });
      await tap("Erase");
      await tap("Brush size 3 pixels");
      await point(art, 8, 8);
      await expect.poll(count).toBe(32);
      await tap("Undo stroke");
      await expect.poll(count).toBe(37);
      await tap("Redo stroke");
      await expect.poll(count).toBe(32);
      await tap("Clear");
      await tap("Draw");
      await tap("Brush size 5 pixels");
      await point(art, 0, 0);
      await expect.poll(count).toBe(8);
      await tap("Fill");
      await expect(button("Brush size 5 pixels")).toBeDisabled();
      await point(art, 8, 8);
      await expect.poll(count).toBe(tile ? 256 : 576);
      await tap(tile ? "Save tile" : "Save artwork");
      await expect(page.getByLabel("Level canvas")).toBeVisible();
    },
  );

test("top-down floors stay aligned when the camera crosses both repeat boundaries", async ({
  page,
}) => {
  const { tap } = controls(page, false);
  await page.goto("/?classic=1");
  await tap("Files");
  await tap("Blank game");
  await tap("Levels");
  for (const [name, value] of [
    ["Width", "800"],
    ["Height", "480"],
  ] as const) {
    const field = page.getByLabel(name, { exact: true });
    await field.fill(value);
    await field.press("Enter");
  }
  await tap("Backdrops");
  await tap("Shallows");
  const stage = page.locator("[data-stage]");
  const pixels = () => stage.evaluate((c: HTMLCanvasElement) => c.toDataURL());
  const initial = await pixels();
  const horizontal = page.getByLabel("Scroll level");
  const vertical = page.getByLabel("Scroll vertically");
  await horizontal.fill("13");
  await expect.poll(pixels).not.toEqual(initial);
  await horizontal.fill("384");
  await expect.poll(pixels).toEqual(initial);
  await vertical.fill("17");
  await expect.poll(pixels).not.toEqual(initial);
  await vertical.fill("224");
  await expect.poll(pixels).toEqual(initial);
});
