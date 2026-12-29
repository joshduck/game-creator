import { readFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";
import { strFromU8, unzipSync } from "fflate";

function map(page: Page, isMobile: boolean) {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  const tap = (name: string) => (isMobile ? b(name).tap() : b(name).click());
  const stage = page.locator("[data-stage]");
  const point = async (x: number, y: number) => {
    const rect = await stage.boundingBox();
    if (!rect) throw Error("No map");
    const position = { x: (x * rect.width) / 384, y: (y * rect.height) / 216 };
    if (isMobile) await stage.tap({ position });
    else await stage.click({ position });
  };
  const choice = (name: string) => page.locator(".tileOptions button").filter({ hasText: name });
  return { b, tap, point, choice, stage };
}

test("edit built-in tiles, copy art, paint a custom tile and reopen its project", async ({
  page,
  isMobile,
}) => {
  const { b, tap, point, choice, stage } = map(page, isMobile);
  await page.goto("/?classic=1&starter=outpost");
  await tap("Map");
  for (const name of ["Grass", "Wood", "Cloud", "Rock"]) {
    await tap(name);
    await expect(page.locator(".inspector h2")).toHaveText(name);
    await expect(choice(name === "Rock" ? "Solid" : "Platform")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  }
  await choice("Scenery").click();
  await tap("Copy tile");
  await expect(page.getByLabel("Draw pixels")).toHaveAttribute("width", "16");
  await expect(b("Copy frame")).toHaveCount(0);
  await expect(b("Clear")).toHaveCount(0);
  // The copy keeps the Rock pattern. Aim inside pixel (8, 8) instead of at
  // the boundary between four differently coloured pixels.
  async function paintCentre() {
    const pixels = page.getByLabel("Draw pixels");
    const box = await pixels.boundingBox();
    if (!box) throw Error("No tile canvas");
    const position = { x: (8.5 * box.width) / 16, y: (8.5 * box.height) / 16 };
    if (isMobile) await pixels.tap({ position });
    else await pixels.click({ position });
  }
  await page.getByLabel("Tile name").fill("Copper");
  await tap("Fill");
  await paintCentre();
  await tap("Save tile");
  await expect(choice("Scenery")).toHaveAttribute("aria-pressed", "true");
  await point(88, 72);
  const pixel = () =>
    stage.evaluate((canvas: HTMLCanvasElement) =>
      Array.from(canvas.getContext("2d")?.getImageData(88, 72, 1, 1).data ?? []),
    );
  await expect.poll(pixel).toEqual([252, 148, 72, 255]);
  await tap("Rock");
  await tap("Reset tile");
  await expect(choice("Solid")).toHaveAttribute("aria-pressed", "true");
  await tap("Select");
  await point(88, 72);
  await expect(b("Copper")).toHaveAttribute("aria-pressed", "true");
  await tap("Edit artwork");
  await tap("#ee525f");
  await tap("Fill");
  await paintCentre();
  await tap("Save tile");
  await expect.poll(pixel).toEqual([238, 82, 95, 255]);
  await tap("Files");
  const pending = page.waitForEvent("download");
  await tap("Back up project");
  const file = await (await pending).path();
  const json = unzipSync(await readFile(file))["game.json"];
  if (!json) throw Error("Missing game");
  const game = JSON.parse(strFromU8(json));
  expect(Object.keys(game.tileTypes)).toHaveLength(1);
  const id = game.levels[0].ground[5 * 16 + 4];
  expect(game.tileTypes[id].pixels).toHaveLength(256);
  await page.getByLabel("Open project file").setInputFiles(file);
  await expect(page.locator(".projectName")).toContainText("Outpost Dash copy");
  await tap("Map");
  await tap("Copper");
  await expect(choice("Scenery")).toHaveAttribute("aria-pressed", "true");
  await expect.poll(pixel).toEqual([238, 82, 95, 255]);
  page.once("dialog", (d) => d.accept());
  await tap("Delete tile");
  await expect(b("Copper")).toHaveCount(0);
  await expect.poll(pixel).not.toEqual([238, 82, 95, 255]);
  await tap("Undo");
  await expect.poll(pixel).toEqual([238, 82, 95, 255]);
});
test("a new tile supports the player after reload, scenery lets them fall through", async ({
  page,
  isMobile,
}) => {
  const { tap, point, choice } = map(page, isMobile);
  await page.goto("/?classic=1");
  await tap("Files");
  await tap("Blank game");
  await tap("Add from library");
  await tap("Cat");
  await point(88, 56);
  await tap("Add grass floor");
  await tap("Map");
  await tap("Create new");
  await page.getByLabel("Tile name").fill("Ice");
  await tap("Fill");
  await page.getByLabel("Draw pixels").click();
  await tap("Save tile");
  await point(88, 120);
  await expect(page.locator(".saved")).toHaveText("Saved");
  await page.reload();
  async function feet() {
    await tap("Play");
    await expect(page.getByRole("button", { name: "jump", exact: true })).toBeVisible();
    await page.waitForTimeout(950);
    await tap("Pause");
    await page.getByText("See values and full log", { exact: true }).click();
    const snapshot = await page.locator(".overlay pre").innerText();
    await tap("Stop");
    return snapshot;
  }
  expect(await feet()).toContain('"y": 112');
  await tap("Map");
  await tap("Ice");
  await choice("Scenery").click();
  expect(await feet()).toContain('"y": 176');
});

test(
  "paint order, visible pixel picking and erasing work across both palettes",
  { tag: ["@stack"] },
  async ({ page, isMobile }, info) => {
    const { tap, point, b } = map(page, isMobile);
    await page.goto("/?starter=room");
    async function paint(grid: string, name: string, x: number) {
      await tap("Map");
      await tap(grid);
      await tap(name);
      await point(x, 40);
      await tap("Done");
    }
    await paint("Diamond", "Slate", 34);
    await paint("Square", "Rock", 36);
    await expect(page.locator(".gameTitle small")).toHaveText("Saved in this browser");
    await page.reload();
    await tap("Select");
    await point(36, 40);
    const title = page.locator(".scopeHead");
    await expect(title).toContainText("Tile instance");
    await expect(title).toContainText("Rock");
    await page.screenshot({ path: info.outputPath("instance.png") });
    await expect(b("Edit Type Pixels")).toHaveCount(0);
    await tap("Type: Rock");
    await expect(title).toContainText("Tile type");
    await expect(page.getByText("Changes apply to all Rock tiles.")).toBeVisible();
    await tap("Edit Pixels");
    await expect(b("Clear")).toHaveCount(0);
    await expect(page.getByLabel("Import tile")).toHaveCount(1);
    await tap("Close editor");
    await expect(title).toContainText("Tile type");
    await page.screenshot({ path: info.outputPath("type.png") });
    await tap("Map");
    await tap("Diamond");
    await tap("Erase tiles");
    await point(36, 40);
    await tap("Done");
    await tap("Select");
    await point(36, 40);
    await expect(title).toContainText("Slate");
    await paint("Square", "Rock", 36);
    await paint("Square", "Rock", 22);
    await tap("Files");
    const wait = page.waitForEvent("download");
    await tap("Back up project");
    const files = unzipSync(await readFile(await (await wait).path()));
    const l = JSON.parse(strFromU8(files["game.json"]!)).levels[0];
    expect(Object.values(l.ground)).toHaveLength(102);
    await tap("Close");
    await paint("Diamond", "Slate", 34);
    await tap("Select");
    await point(46, 34);
    await expect(title).toContainText("Rock");
    await point(36, 40);
    await expect(title).toContainText("Slate");
    await tap("Delete tile instance");
    await point(36, 40);
    await expect(title).toContainText("Rock");
    await expect(b("Type: Rock")).toBeVisible();
  },
);
