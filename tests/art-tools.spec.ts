import { readFile } from "node:fs/promises";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { strFromU8, unzipSync } from "fflate";
import type { Game } from "../src/editor/model";
import { pickSheet, writeScript } from "./code";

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
  await expect(page.locator(".gameTitle small")).toHaveText("Saved in this browser");
  await page.reload();
  await tap("Background");
  await expect(button("Dungeon")).toHaveAttribute("aria-pressed", "true");
  await tap("Close menu");
  await tap("Files");
  const pending = page.waitForEvent("download");
  await tap("Back up project");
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
  await page.getByLabel("Open project file").setInputFiles(zip);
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
      await expect(button("Brush 1")).toBeVisible();
      for (const [width, pixels] of [
        [1, 1],
        [3, 5],
        [5, 21],
        [7, 37],
      ]) {
        if (width !== 1) {
          await tap("Brush " + (Number(width) - 2));
          await tap("Brush size " + width + " pixels");
        }
        await point(art, 8, 8);
        await expect.poll(count).toBe(pixels);
      }
      await page.screenshot({ path: info.outputPath("brush.png") });
      await tap("Erase");
      await tap("Brush 7");
      await tap("Brush size 3 pixels");
      await point(art, 8, 8);
      await expect.poll(count).toBe(32);
      await tap("Undo");
      await expect.poll(count).toBe(37);
      await tap("Redo");
      await expect.poll(count).toBe(32);
      if (tile) {
        await expect(button("Clear")).toHaveCount(0);
        await tap("Brush 3");
        await tap("Brush size 7 pixels");
        await point(art, 8, 8);
        await expect.poll(count).toBe(0);
        await tap("Brush 7");
      } else {
        await tap("Options…");
        await tap("Clear");
        await tap("Brush 3");
      }
      await tap("Brush size 5 pixels");
      await tap("Draw");
      await point(art, 0, 0);
      await expect.poll(count).toBe(8);
      await tap("Fill");
      await expect(button("Brush 5")).toBeDisabled();
      await point(art, 8, 8);
      await expect.poll(count).toBe(tile ? 256 : 576);
      await tap("Close editor");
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

test(
  "choose ink, sample it from another frame and use the game toolbar for strokes",
  { tag: ["@stack"] },
  async ({ page, isMobile }, info) => {
    const { button, tap, art, point, count } = controls(page, isMobile);
    await page.goto("/");
    await tap("Object");
    await tap("Draw New");
    await page.getByLabel("Type name").fill("Plum");
    await expect(page.getByLabel("Artwork name")).toHaveCount(0);
    await expect(button("Undo")).toBeEnabled(); // Creating the type is a project edit.
    const colour = page.getByRole("button", { name: /^Colour/ });
    await expect(button("#ff91af")).toBeHidden();
    await colour.click();
    await expect(button("#ff91af")).toBeInViewport();
    await page.screenshot({ path: info.outputPath("colour-dropdown.png") });
    await tap("#ff91af");
    await expect(button("#ff91af")).toBeHidden();
    await point(art, 1, 1);
    await tap("Options…");
    await tap("Duplicate frame");
    await colour.click();
    await page.getByLabel("Custom ink").fill("#226633");
    await expect(colour).toContainText("#226633");
    await page.keyboard.press("Escape");
    await point(art, 2, 2);
    await tap("Pick");
    await point(art, 1, 1);
    await expect(colour).toContainText("#ff91af");
    await expect(button("Draw")).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("ControlOrMeta+z");
    await expect.poll(count).toBe(1);
    await page.keyboard.press("ControlOrMeta+Shift+z");
    await expect.poll(count).toBe(2);
    await point(art, 3, 3);
    expect(
      await art.evaluate((c: HTMLCanvasElement) =>
        Array.from(c.getContext("2d")!.getImageData(3, 3, 1, 1).data),
      ),
    ).toEqual([255, 145, 175, 255]);
    await tap("Close editor");
    await expect(page.locator(".scopeHead")).toContainText("Plum");
  },
);

test("Python holds and resumes different frames per instance, including replay", async ({
  page,
  isMobile,
}, info) => {
  const { tap, art, point } = controls(page, isMobile);
  await page.goto("/");
  await tap("Object");
  await tap("Draw New");
  await page.getByLabel("Type name").fill("Lamp");
  await tap("Fill");
  await point(art, 0, 0);
  await tap("Options…");
  await tap("Duplicate frame");
  await page.getByRole("button", { name: /^Colour/ }).click();
  await tap("#ff91af");
  await point(art, 0, 0);
  await tap("Close editor");
  await tap("Done");
  await tap("Edit Code");
  await writeScript(
    page,
    `def on_key_down(self, key):
    if self.x == 100:
        if key == "a":
            self.play_animation()
        if key == "b":
            self.pause_animation()
            show_message("Paused")`,
  );
  await pickSheet(page);
  await writeScript(
    page,
    `def on_start(self):
    first = level.create("Lamp", 100, 80)
    first.go_to_frame(2)
    second = level.create("Lamp", 170, 80)
    second.go_to_frame(1)
    show_message("Ready")`,
  );
  await tap("Play level");
  await expect(page.locator(".gameMessage")).toHaveText("Ready", { timeout: 12000 });
  const colours = (name = "Game preview") =>
    page
      .getByLabel(name)
      .evaluate((c: HTMLCanvasElement) =>
        [100, 170].map((x) =>
          Array.from(c.getContext("2d")!.getImageData(x, 70, 1, 1).data).slice(0, 3),
        ),
      );
  const orange = [252, 148, 72],
    pink = [255, 145, 175];
  await expect.poll(() => colours()).toEqual([pink, orange]);
  await page.waitForTimeout(200);
  expect(await colours()).toEqual([pink, orange]);
  await tap("A");
  await expect.poll(() => colours(), { intervals: [50] }).toEqual([orange, orange]);
  await tap("B");
  await expect(page.locator(".gameMessage")).toHaveText("Paused");
  const still = await colours();
  await page.waitForTimeout(200);
  expect(await colours()).toEqual(still);
  await tap("Stop");
  await tap("Replay");
  const history = page.locator(".replayEvents");
  await expect(history).toContainText("pause_animation()");
  await expect(history).toContainText("play_animation()");
  await expect(history).toContainText("go_to_frame(2)");
  await page.getByLabel("Replay time").press("Home");
  await expect.poll(() => colours("Replay screen")).toEqual([pink, orange]);
  await page.screenshot({ path: info.outputPath("animation-replay.png") });
});

test("a missing frame explains the available numbers", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Edit Code", exact: true }).click();
  await writeScript(page, "def on_start(self):\n    player.go_to_frame(0)");
  await page.getByRole("button", { name: "Play level", exact: true }).click();
  await expect(page.locator(".player .overlay")).toContainText(/frame from 1 to|only frame 1/, {
    timeout: 10000,
  });
});

function pixels(canvas: HTMLCanvasElement) {
  const { width, height } = canvas;
  const rgba = canvas.getContext("2d")!.getImageData(0, 0, width, height).data;
  // Compare each non-empty pixel relative to the bottom centre, at native resolution.
  const ink: string[] = [];
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const pos = (y * width + x) * 4;
      if (rgba[pos + 3])
        ink.push([x - Math.ceil(width / 2), y - height, ...rgba.slice(pos, pos + 4)].join(","));
    }
  return ink;
}

test("copy a selected frame to another object without changing the source", async ({
  page,
  isMobile,
}, info) => {
  const { tap, button, art, point } = controls(page, isMobile);
  await page.goto("/");
  await tap("Object");
  await tap("Draw New");
  await page.getByLabel("Type name").fill("Plum");
  await tap("Options…");
  await expect(button("Paste as new frame")).toBeDisabled();
  await tap("Close");
  await point(art, 0, 0);
  await tap("Options…");
  await tap("Duplicate frame");
  await page.getByRole("button", { name: /^Colour/ }).click();
  await tap("#ff91af");
  await point(art, 23, 23);
  await tap("Play animation");
  const preview = page.getByLabel("Animation at double size");
  await expect(preview).toHaveCSS("width", "48px");
  await expect(preview).toHaveCSS("height", "48px");
  await expect.poll(() => preview.evaluate(pixels).then((p) => p.length)).toBe(2);
  await expect.poll(() => preview.evaluate(pixels).then((p) => p.length)).toBe(1);
  await page.screenshot({ path: info.outputPath("animation.png") });
  await tap("Stop animation");
  await expect(preview).toHaveCount(0);
  const source = await art.evaluate(pixels);
  expect(source).toHaveLength(2);
  await tap("Options…");
  await tap("Copy frame");
  await expect(page.locator(".frameHeader")).toHaveText(/Frame 2 \/ 2/);
  await expect(button("Paste as new frame")).toContainText("Plum · frame 2");
  await tap("Close");
  await point(art, 4, 4);
  await tap("Close editor");
  await tap("Done");
  await tap("Object");
  await tap("Add Pine");
  await tap("Done");
  await tap("Edit Pixels");
  const original = await art.evaluate(pixels);
  const count = await page.locator(".frameStrip button").count();
  await tap("Options…");
  await page.screenshot({ path: info.outputPath("copy.png") });
  await tap("Paste as new frame");
  await expect(page.locator(".frameStrip button")).toHaveCount(count + 1);
  await expect.poll(() => art.evaluate(pixels)).toEqual(source);
  await tap("Undo");
  await expect.poll(() => art.evaluate(pixels)).toEqual(original);
  await tap("Redo");
  await expect.poll(() => art.evaluate(pixels)).toEqual(source);
  await tap("Close editor");
  await expect(page.locator(".gameTitle small")).toHaveText("Saved in this browser");
  await page.reload();
  await tap("Object");
  await tap("Add Pine");
  await tap("Done");
  await tap("Edit Pixels");
  await tap("Options…");
  await expect(button("Paste as new frame")).toBeDisabled();
  await tap("Close");
  await expect.poll(() => art.evaluate(pixels)).toEqual(original);
  await tap(String(count + 1));
  await expect.poll(() => art.evaluate(pixels)).toEqual(source);
});

test("paste larger artwork at full resolution and undo the canvas growth", async ({
  page,
  isMobile,
}, info) => {
  const { tap, button, art, point } = controls(page, isMobile);
  await page.goto("/");
  await tap("Object");
  await tap("Add Pine");
  await tap("Done");
  await tap("Edit Pixels");
  const source = await art.evaluate(pixels);
  const size = () => art.evaluate((c: HTMLCanvasElement) => [c.width, c.height]);
  const native = await size();
  expect(native[1]).toBeGreaterThan(24);
  await tap("Options…");
  await tap("Copy frame");
  await tap("Close");
  await expect(button("Undo")).toBeDisabled();
  await tap("Close editor");
  await tap("Object");
  await tap("Draw New");
  await page.getByLabel("Type name").fill("Sprout");
  await point(art, 3, 5);
  const first = await art.evaluate(pixels);
  await tap("Options…");
  await expect(button("Paste as new frame")).toContainText("Grows canvas");
  await tap("Paste as new frame");
  expect(await size()).toEqual(native);
  await expect.poll(() => art.evaluate(pixels)).toEqual(source);
  await tap("Undo");
  expect(await size()).toEqual([24, 24]);
  await expect.poll(() => art.evaluate(pixels)).toEqual(first);
  await tap("Redo");
  await expect.poll(() => art.evaluate(pixels)).toEqual(source);
  await tap("1");
  await expect.poll(() => art.evaluate(pixels)).toEqual(first);
  await page.setViewportSize({ width: 844, height: 390 });
  await tap("Options…");
  await tap("Paste as new frame");
  await expect(page.locator(".frameStrip button")).toHaveCount(3);
  await expect.poll(() => art.evaluate(pixels)).toEqual(source);
  await page.screenshot({ path: info.outputPath("small-paste.png") });
  await tap("Close editor");
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(page.locator(".gameTitle small")).toHaveText("Saved in this browser");
  await page.reload();
  await tap("Object");
  await tap("Add Sprout");
  await tap("Done");
  await tap("Edit Pixels");
  expect(await size()).toEqual(native);
  await expect.poll(() => art.evaluate(pixels)).toEqual(first);
  await tap("3");
  await expect.poll(() => art.evaluate(pixels)).toEqual(source);
});
