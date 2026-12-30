import { readFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { brushCell, stamp } from "../src/editor/grid";
import type { Game } from "../src/editor/model";
import { addEvent } from "./code";

function tools(page: Page, touch: boolean) {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  const press = (name: string) => (touch ? b(name).tap() : b(name).click());
  const scope = page.locator(".scopeHead strong");
  const saved = page.locator(".gameTitle small");
  async function backup() {
    await press("Files");
    const pending = page.waitForEvent("download");
    await press("Back up project");
    const files = unzipSync(await readFile(await (await pending).path()));
    const game: Game = JSON.parse(strFromU8(files["game.json"]!));
    return { files, game };
  }
  return { b, press, scope, saved, backup };
}

test(
  "the live workspace edits behaviours on types and keeps numbered instances local",
  { tag: ["@smoke"] },
  async ({ page, isMobile }, info) => {
    const { b, press, scope, saved } = tools(page, isMobile);
    await page.goto("/?starter=outpost");
    await expect(scope).toHaveText("Outpost Dash");
    await expect(page.getByText("Studio Lab")).toHaveCount(0);
    await expect(b("Edit Code")).toBeVisible();
    await expect(b("Open level Launch district")).toBeVisible();
    await page.screenshot({ path: info.outputPath("live-game.png") });
    for (const name of ["Pan", "Select"]) {
      await press(name);
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(b(name)).toHaveAttribute("aria-pressed", "true");
    }
    const canvas = page.getByLabel("Level canvas");
    const rect = await canvas.boundingBox();
    if (!rect) throw Error("Missing canvas");
    const position = { x: (284 * rect.width) / 384, y: (169 * rect.height) / 216 };
    if (isMobile) await canvas.tap({ position });
    else await canvas.click({ position });
    const speed = page.getByLabel("Speed", { exact: true });
    async function local(n: number) {
      await expect(scope).toHaveText("Security Bot " + n);
      for (const button of [
        "Edit Code",
        "Edit Pixels",
        "Copy",
        "Make unique",
        "When the game runs",
        "When the player touches me",
        "Edit shared movement",
        "Edit shared touch",
      ])
        await expect(b(button)).toHaveCount(0);
      await expect(speed).toHaveCount(0);
      await expect(page.getByLabel("Patrol distance")).toHaveCount(0);
      await expect(b("Duplicate")).toBeVisible();
      for (const name of ["Type: Security Bot", "Edit Type Code", "Edit Type Pixels"])
        await expect(b(name)).toBeVisible();
    }
    await local(1);
    const first = page.getByRole("region", { name: "Map tools" }).getByRole("button").first();
    await expect(first).toHaveAccessibleName("Game");
    await press("Game");
    await expect(scope).toHaveText("Outpost Dash");
    await press("Open level Launch district");
    await press("Inspect Security Bot 1 in Launch district");
    await page.screenshot({ path: info.outputPath("live-instance.png") });
    await expect(b("Edit Instance Code")).toHaveCount(0);
    await press("Edit Type Pixels");
    await expect(scope).toHaveText("Security Bot");
    await expect(page.locator(".overlayTitle strong")).toHaveText("Pixels · Security Bot");
    await press("Edit Code");
    await expect(page.locator(".sheetOwner .ownerName strong")).toHaveText("Security Bot");
    await expect(scope).toHaveText("Security Bot");
    await expect(page.locator(".ruleStack")).toContainText("Patrol");
    await expect(page.locator(".ruleStack")).toContainText("Hazard");
    await speed.fill("42");
    await speed.press("Enter");
    await press("Delete Stomp");
    await expect(b("Delete Stomp")).toHaveCount(0);
    await press("Close editor");
    await local(1);
    await press("Type: Security Bot");
    await press("Inspect Security Bot 2 in Launch district");
    await local(2);
    await press("Edit Type Code");
    await expect(speed).toHaveValue("42");
    await expect(b("Delete Stomp")).toHaveCount(0);
    await page.screenshot({ path: info.outputPath("live-type.png") });
    await press("Add Python event");
    await page.screenshot({ path: info.outputPath("live-events.png") });
    await page.keyboard.press("Escape");
    await press("Close editor");
    await local(2);
    await press("Type: Security Bot");
    for (const action of ["Edit Pixels", "Edit Code"]) {
      await press(action);
      await expect(canvas).toBeHidden();
      await expect(scope).toHaveText("Security Bot");
      await expect(
        page.locator(action === "Edit Code" ? ".newEventBlock" : "[aria-label='Draw pixels']"),
      ).toBeVisible();
      if (action === "Edit Pixels") {
        await press("Options…");
        await press("Copy frame");
        await expect(b("Paste as new frame")).toContainText("Security Bot · frame 1");
        await page.screenshot({ path: info.outputPath("copy-frame.png") });
        await press("Close");
        await press("Hitbox");
        await page.screenshot({ path: info.outputPath("hitbox.png") });
        await press("Pixels");
      }
      await press("Close editor");
      await expect(canvas).toBeVisible();
    }
    await expect(saved).toHaveText("Saved in this browser");
    await page.reload();
    await press("Open level Launch district");
    await press("Inspect Security Bot 1 in Launch district");
    await press("Edit Type Code");
    await expect(speed).toHaveValue("42");
    await press("Close editor");
    await press("Files");
    await expect(page.locator(".savedList")).toContainText("Outpost Dash");
    await page.screenshot({ path: info.outputPath("files-navigation.png") });
    await press("Little Farm");
    await expect(scope).toHaveText("Little Farm");
    await page.screenshot({ path: info.outputPath("isometric.png") });
    await press("Open level Little Farm");
    await expect(page.getByText("Map layout")).toHaveCount(0);
    await page.screenshot({ path: info.outputPath("level-properties.png") });
    await press("Inspect Hill Farmer 1 in Little Farm");
    await press("Edit Type Pixels");
    await press("Play animation");
    await page.screenshot({ path: info.outputPath("pixel-tools.png") });
  },
);

test("legacy instance settings survive opening and an undoable type edit replaces only the edited setting", async ({
  page,
  isMobile,
}) => {
  const { press, backup, scope } = tools(page, isMobile);
  await page.goto("/?starter=outpost");
  const { game, files } = await backup();
  const bot = game.levels[0]!.items.find((i) => i.object === "SecurityBot")!;
  bot.props = { speed: 8, range: 12, energy: 6 };
  game.objects.SecurityBot!.props.energy = 1;
  files["game.json"] = strToU8(JSON.stringify(game));
  await page.getByLabel("Open project file").setInputFiles({
    name: "previous.gamestudio",
    mimeType: "application/zip",
    buffer: Buffer.from(zipSync(files, { level: 0 })),
  });
  await expect(scope).toContainText("Outpost Dash copy");
  await press("Open level Launch district");
  await press("Inspect Security Bot 1 in Launch district");
  await expect(page.getByLabel("Energy", { exact: true })).toHaveValue("6");
  await expect(page.getByLabel("Speed", { exact: true })).toHaveCount(0);
  await press("Edit Type Code");
  await expect(page.getByText(/Some instances have older values/)).toBeVisible();
  const speed = page.getByLabel("Speed", { exact: true });
  await speed.fill("40");
  await speed.press("Enter");
  async function values() {
    const { game } = await backup();
    await press("Close");
    return game.levels[0]!.items.find((i) => i.object === "SecurityBot")!.props;
  }
  expect(await values()).toEqual({ range: 12, energy: 6 });
  await press("Undo");
  expect(await values()).toEqual({ speed: 8, range: 12, energy: 6 });
});

test("properties scroll past the level list on phones and tablets without moving the map", async ({
  page,
  isMobile,
}, info) => {
  await page.goto("/");
  const { press, scope } = tools(page, isMobile);
  const panel = page.getByRole("region", { name: "Selected item properties" });
  const last = page.getByLabel("Bigger buttons", { exact: true });
  const canvas = page.getByLabel("Level canvas");
  await expect(scope).toHaveText("Cozy Cats");
  for (const [width, height] of [
    [390, 844],
    [667, 375],
    [768, 1024],
    [1024, 768],
  ] as const) {
    await page.setViewportSize({ width, height });
    await panel.evaluate((el) => {
      el.scrollTop = 0;
    });
    const start = await canvas.boundingBox();
    await expect(panel).toHaveCSS("overflow-y", "auto");
    await expect(panel.locator(".flyList")).toHaveCSS("overflow-y", "visible");
    await panel.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    await expect(last).toBeInViewport({ ratio: 0.9 });
    expect(await panel.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    expect(await canvas.boundingBox()).toEqual(start);
    if (width === 390 || width === 768)
      await page.screenshot({ path: info.outputPath(`properties-${width}.png`) });
  }
  await press("Open level Sunset Grove");
  await expect(scope).toHaveText("Sunset Grove");
  await expect.poll(() => panel.evaluate((el) => el.scrollTop)).toBe(0);
});

test("Map removes painted tiles behind a bot and undo restores just the tile", async ({
  page,
  isMobile,
}, info) => {
  const { press, b, backup, scope } = tools(page, isMobile);
  await page.goto("/?starter=outpost");
  for (const name of ["Object list", "Levels", "Erase"]) await expect(b(name)).toHaveCount(0);
  const canvas = page.getByLabel("Level canvas");
  const paint = async () => {
    const box = await canvas.boundingBox();
    if (!box) throw Error("Missing map");
    const position = { x: (284 * box.width) / 384, y: (169 * box.height) / 216 };
    if (isMobile) await canvas.tap({ position });
    else await canvas.click({ position });
  };
  await press("Map");
  await press("Rock");
  await paint();
  await press("Done");
  await expect(scope).toHaveText("Outpost Dash");
  const read = async () => {
    const { game } = await backup();
    await press("Close");
    return game.levels[0]!;
  };
  const before = await read();
  const key = 17 * 16 + 10;
  expect(before.ground[key]).toBe("Rock");
  await press("Map");
  await page.screenshot({ path: info.outputPath("map-tools.png") });
  await press("Erase tiles");
  await paint();
  await press("Done");
  const after = await read();
  const ground = { ...before.ground };
  delete ground[key];
  const paintOrder = { ...before.paintOrder };
  delete paintOrder[key];
  expect(after).toEqual({ ...before, ground, paintOrder });
  await press("Undo");
  expect(await read()).toEqual(before);
  await paint();
  await expect(scope).toHaveText("Security Bot 1");
  await press("Edit Type Pixels");
  await expect(page.getByLabel("Draw pixels")).toBeVisible();
  await expect(scope).toHaveText("Security Bot");
});

test("behaviours and events share a single row of add controls", async ({
  page,
  isMobile,
}, info) => {
  const { press } = tools(page, isMobile);
  await page.goto("/?starter=outpost");
  await press("Open level Launch district");
  await page.screenshot({ path: info.outputPath("level-instances.png") });
  await press("Inspect Security Bot 1 in Launch district");
  await press("Edit Type Code");
  const behaviour = page.getByLabel("Add behaviour", { exact: true });
  const event = page.getByLabel("Add Python event", { exact: true });
  await event.scrollIntoViewIfNeeded();
  await expect(behaviour).toBeInViewport();
  expect((await behaviour.boundingBox())?.y).toBe((await event.boundingBox())?.y);
  await expect(page.locator(".source .cm-lineNumbers")).toBeHidden();
  await expect(page.locator(".ruleStack")).toContainText("Flash and ignore hits");
  await page.screenshot({ path: info.outputPath("sheet-footer.png") });
  await press("Add behaviour");
  const choices = page.getByRole("dialog", { name: "Add behaviour" });
  const first = choices.locator("[data-choice]").first();
  await expect(first).toBeVisible();
  expect((await first.boundingBox())!.width).toBeGreaterThan(
    (await choices.boundingBox())!.width * 0.8,
  );
  await page.screenshot({ path: info.outputPath("behaviour-flyout.png") });
  await page.keyboard.press("Escape");
  await expect(choices).toBeHidden();
  await expect(behaviour).toBeFocused();
  await press("Add Python event");
  await page.screenshot({ path: info.outputPath("python-flyout.png") });
  await page.getByRole("dialog").getByText("Start", { exact: true }).click();
  await expect(page.locator(".cm-content")).toContainText("def on_start(self)");
  await event.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath("mixed-sheet.png") });
});

test("deleting a property clears its instance values and Undo restores them", async ({
  page,
  isMobile,
}, info) => {
  const { press, backup, b } = tools(page, isMobile);
  await page.goto("/?starter=outpost");
  const dialog = page.getByRole("dialog");
  const add = async () => {
    await press("Add property");
    await page.getByLabel("Property name").fill("gems");
    await press("Create property");
  };
  const remove = async () => {
    await press("Edit property gems");
    await dialog.getByRole("button", { name: "Delete", exact: true }).click();
    await press("Delete property");
    await expect(b("Edit property gems")).toHaveCount(0);
  };
  await add();
  await press("Open level Launch district");
  await add();
  await press("Inspect Security Bot 1 in Launch district");
  await press("Type: Security Bot");
  await add();
  await press("Inspect Security Bot 1 in Launch district");
  const gems = page.getByLabel("Gems", { exact: true });
  await gems.fill("9");
  await gems.press("Enter");
  await press("Type: Security Bot");
  await press("Edit property gems");
  await page.screenshot({ path: info.outputPath("edit-property.png") });
  await dialog.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(dialog).toContainText("all its instances");
  await press("Cancel");
  await press("Save property");
  await expect(b("Edit property gems")).toBeVisible();
  await remove();
  const { game } = await backup();
  await press("Close");
  expect(game.props.gems).toBe(0);
  expect(game.levels[0]!.props.gems).toBe(0);
  expect(game.objects.SecurityBot!.props.gems).toBeUndefined();
  expect(game.levels[0]!.items.some((i) => i.props.gems !== undefined)).toBe(false);
  await press("Undo");
  await press("Inspect Security Bot 1 in Launch district");
  await expect(gems).toHaveValue("9");
  await press("Game");
  await press("Open level Launch district");
  await remove();
  await press("Game");
  await remove();
  await expect(page.locator(".gameTitle small")).toHaveText("Saved in this browser");
  await page.reload();
  await expect(b("Edit property gems")).toHaveCount(0);
  await press("Open level Launch district");
  await expect(b("Edit property gems")).toHaveCount(0);
});

test("Duplicate type makes an independent type without moving any instances", async ({
  page,
  isMobile,
}, info) => {
  const { press, b, scope, backup } = tools(page, isMobile);
  await page.goto("/?starter=outpost");
  await press("Object");
  await press("Add Security Bot");
  await press("Done");
  await press("Edit Pixels");
  await press("Options…");
  await press("Duplicate frame");
  await press("Close editor");
  await press("Edit Code");
  const script = page.locator(".cm-content");
  await addEvent(page, "start");
  await script.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText('def on_start(self):\n    log("Ready")');
  await press("Close editor");
  await press("Duplicate type");
  await expect(scope).toHaveText("Security Bot copy");
  await expect(page.getByRole("button", { name: /^Inspect Security Bot/ })).toHaveCount(0);
  await press("Undo");
  await press("Object");
  await expect(b("Add Security Bot copy")).toHaveCount(0);
  await press("Close menu");
  await press("Redo");
  await press("Object");
  await press("Add Security Bot");
  await press("Done");
  await press("Duplicate type");
  await expect(scope).toHaveText("Security Bot copy 2");
  await press("Edit Code");
  await expect(script).toContainText('log("Ready")');
  await expect(page.locator(".ruleStack")).toContainText("Patrol");
  await press("Delete Stomp");
  await press("Close editor");
  await b("Duplicate type").scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath("duplicate-type.png") });
  const { game } = await backup();
  const first = game.objects.SecurityBot!;
  const copy = Object.values(game.objects).find((d) => d.name === "Security Bot copy")!;
  const second = Object.values(game.objects).find((d) => d.name === "Security Bot copy 2")!;
  expect(copy.id).not.toBe(first.id);
  expect(copy.code).toEqual(first.code);
  expect(copy.props).toEqual(first.props);
  expect(copy.frames).toEqual(first.frames);
  expect(copy.frames?.length).toBeGreaterThan(0);
  expect(copy.effects).toContain("Stomp");
  expect(second.effects).not.toContain("Stomp");
  const all = game.levels.flatMap((l) => l.items);
  expect(all.filter((i) => i.object === first.id).length).toBeGreaterThanOrEqual(3);
  expect(all.filter((i) => i.object === copy.id || i.object === second.id)).toHaveLength(0);
});

test("compact screens keep both toolbars short and touch targets usable", async ({
  page,
}, info) => {
  await page.goto("/?starter=outpost");
  for (const [width, height] of [
    [1024, 768],
    [844, 390],
    [375, 670],
    [320, 640],
  ] as const) {
    await page.setViewportSize({ width, height });
    const header = page.locator(".labTop");
    await expect(header).toBeVisible();
    expect((await header.boundingBox())?.height).toBeLessThanOrEqual(51);
    expect(await header.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    const tools = page.getByRole("region", { name: "Map tools" });
    expect((await tools.boundingBox())?.height).toBeLessThanOrEqual(width < 375 ? 110 : 55);
    expect(await tools.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    expect(
      await page
        .locator(".labTop button, .quickTools button")
        .evaluateAll((nodes) => nodes.every((el) => el.getBoundingClientRect().height >= 44)),
    ).toBe(true);
    await page.screenshot({ path: info.outputPath("compact-" + width + ".png") });
  }
});

test("a legacy isometric project upgrades the artwork once and keeps custom code", async ({
  page,
  isMobile,
}) => {
  const { press, backup, scope } = tools(page, isMobile);
  await page.goto("/?starter=farm");
  const { game, files } = await backup();
  const well = game.objects.StoneWell!;
  delete well.hitbox;
  well.footWidth = 1;
  well.footDepth = 1;
  game.objects.HillFarmer!.directional = true;
  files["scripts/HillFarmer.py"] = strToU8("def on_start(self):\n    self.go_to_frame(3)");
  const level = game.levels[0]!;
  const tile = Object.values(level.ground)[0]!;
  level.perspective = "Isometric";
  delete level.grid;
  delete level.drawingOrder;
  level.ground = { 0: tile };
  level.otherGround = { 0: "Grass" };
  const oldX = level.items[0]!.x,
    oldY = level.items[0]!.y;
  const legacy = game.tileTypes![tile]!;
  legacy.name = "Original pond";
  legacy.pixels = Array<string>(256).fill("#143fac");
  files["game.json"] = strToU8(JSON.stringify(game));
  await page.getByLabel("Open project file").setInputFiles({
    name: "farm.gamestudio",
    mimeType: "application/zip",
    buffer: Buffer.from(zipSync(files, { level: 0 })),
  });
  await expect(scope).toContainText("Little Farm copy");
  const result = await backup();
  const d = result.game.objects.StoneWell!;
  expect(d.hitbox).toEqual([
    [21, 29],
    [37, 37],
    [21, 45],
    [5, 37],
  ]);
  expect(d.footWidth).toBeUndefined();
  expect(result.game.objects.HillFarmer!.directional).toBeUndefined();
  expect(strFromU8(result.files["scripts/HillFarmer.py"]!)).toContain("go_to_frame(3)");
  const [converted, other] = result.game.levels;
  expect(converted!.grid).toBe("Diamond");
  expect(converted!.items[0]!.x).toBe(level.height + oldX - oldY);
  expect(converted!.items[0]!.y).toBe(48 + (oldX + oldY) / 2);
  expect(other!.ground).toEqual({ "0": "Grass" });
  expect(other!.items[0]!.x).toBe(oldX);
  expect(other!.controller).not.toBe(converted!.controller);
  const migrated = Object.values(result.game.levels[0]!.ground)[0]!;
  expect(result.game.tileTypes![migrated]!.pixels).toHaveLength(512);
  expect(result.game.tileTypes![migrated]!.pixels!.filter(Boolean)).toEqual(legacy.pixels);
  await press("Close");
});

test("automatic order uses the bottom of the hitbox then responds to Python Z on either grid", async ({
  page,
  isMobile,
}, info) => {
  const { press, backup, scope } = tools(page, isMobile);
  await page.goto("/?starter=farm");
  const { game, files } = await backup();
  const level = game.levels[0]!;
  level.width = 384;
  level.height = 216;
  // Paint opaque stamps out of order. The lower row must cover the higher one.
  // The upper tip spans exactly two pixels on the first row.
  expect(brushCell(level, 79, 56)).toBe(stamp(80, 56));
  expect(brushCell(level, 80, 56)).toBe(stamp(80, 56));
  expect(brushCell(level, 78, 56)).toBe(stamp(64, 48));
  const [front, back] = new Set(Object.values(level.ground));
  game.tileTypes![front!]!.pixels!.fill("#ffaa00");
  game.tileTypes![back!]!.pixels!.fill("#bb33bb");
  level.ground = { [stamp(80, 56)]: front!, [stamp(64, 48)]: back! };
  delete level.controller;
  // Red has a lower anchor but a higher bottom. Blue must cover red.
  level.items = [];
  for (const [id, y, edge, color] of [
    ["Red", 104, 8, "#eb2020"],
    ["Blue", 100, 16, "#3366ff"],
  ] as const) {
    game.objects[id] = {
      id,
      name: id,
      behavior: "Still",
      art: "Box",
      code: "",
      props: {},
      pixelWidth: 16,
      pixelHeight: 16,
      pixels: Array<string>(256).fill(color),
      hitbox: [
        [0, 0],
        [16, 0],
        [16, edge],
        [0, edge],
      ],
    };
    level.items.push({
      id: id + "1",
      object: id,
      x: 140,
      y,
      screen: false,
      props: {},
      stack: id === "Red" ? 1 : 0,
    });
  }
  files["scripts/Blue.py"] = strToU8(
    "def on_tap(self):\n    game.coins = self.bottom\n    self.z = -1",
  );
  files["scripts/Red.py"] = strToU8("def on_tap(self):\n    game.coins = self.bottom");
  files["game.json"] = strToU8(JSON.stringify(game));
  await page.getByLabel("Open project file").setInputFiles({
    name: "order.gamestudio",
    mimeType: "application/zip",
    buffer: Buffer.from(zipSync(files, { level: 0 })),
  });
  await expect(scope).toContainText("Little Farm copy");
  const sample = (selector: string, x = 140, y = 94) =>
    page
      .locator(selector)
      .evaluate(
        (canvas: HTMLCanvasElement, { x, y }) =>
          Array.from(canvas.getContext("2d")!.getImageData(x, y, 1, 1).data),
        { x, y },
      );
  await expect.poll(() => sample("[data-stage]")).toEqual([51, 102, 255, 255]);
  await press("Open level Little Farm");
  await press("Map");
  await press("Square");
  await press("Close menu");
  await expect.poll(() => sample("[data-stage]")).toEqual([51, 102, 255, 255]);
  await page.screenshot({ path: info.outputPath("drawing-order.png") });
  await press("Play level");
  const canvas = page.locator(".view canvas");
  await expect.poll(() => sample(".view canvas")).toEqual([51, 102, 255, 255]);
  expect(await sample(".view canvas", 70, 53)).toEqual([187, 51, 187, 255]);
  expect(await sample(".view canvas", 70, 59)).toEqual([255, 170, 0, 255]);
  const box = await canvas.boundingBox();
  const position = { x: (box!.width * 140) / 384, y: (box!.height * 94) / 216 };
  const tap = () => (isMobile ? canvas.tap({ position }) : canvas.click({ position }));
  await tap();
  await expect(page.locator(".hud")).toContainText("Coins 100");
  await expect.poll(() => sample(".view canvas")).toEqual([235, 32, 32, 255]);
  await tap();
  await expect(page.locator(".hud")).toContainText("Coins 96");
});

test("both sloping walls hide a character behind the cottage but not in front", async ({
  page,
  isMobile,
}, info) => {
  const { press, backup, scope } = tools(page, isMobile);
  await page.goto("/?starter=village");
  const { game, files } = await backup();
  const l = game.levels[0]!;
  const cottage = l.items.find((i) => i.object === "HillCottage")!;
  const guide = l.items.find((i) => i.object === "FieldGuide")!;
  l.width = 384;
  l.height = 216;
  l.items = [];
  l.ground = {};
  delete l.controller;
  l.noPlayer = true;
  const actor = game.objects.FieldGuide!;
  actor.pixels = Array<string>(22 * 31).fill("#ff00ff");
  actor.pixelWidth = 22;
  actor.pixelHeight = 31;
  files["scripts/FieldGuide.py"] = strToU8("");
  for (const [n, x] of [50, 144, 238, 332].entries()) {
    l.items.push(
      { ...cottage, id: "house" + n, x, y: 140 },
      { ...guide, id: "guide" + n, x: x + (n % 2 === 0 ? -28 : 28), y: n < 2 ? 136 : 109 },
    );
  }
  files["game.json"] = strToU8(JSON.stringify(game));
  await page.getByLabel("Open project file").setInputFiles({
    name: "houses.gamestudio",
    mimeType: "application/zip",
    buffer: Buffer.from(zipSync(files, { level: 0 })),
  });
  await expect(scope).toContainText("Crystal Village copy");
  await press("Play level");
  const canvas = page.locator(".view canvas");
  const visible = () =>
    canvas.evaluate((c: HTMLCanvasElement) =>
      [
        [22, 119],
        [172, 119],
        [210, 92],
        [360, 92],
      ].map(([x, y]) => {
        const p = c.getContext("2d")!.getImageData(x!, y!, 1, 1).data;
        return p[0] === 255 && p[1] === 0 && p[2] === 255;
      }),
    );
  await expect.poll(visible).toEqual([true, true, false, false]);
  await page.screenshot({ path: info.outputPath("walls.png") });
});

test("Files shortcuts show saves, playable exports and storage on touch", async ({
  page,
  isMobile,
}, info) => {
  const { press, saved, b } = tools(page, isMobile);
  await page.goto("/?starter=outpost");
  await expect(saved).toHaveText("Saved in this browser");
  await press("Files");
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator(".savedList")).toContainText("Outpost Dash");
  await page.screenshot({ path: info.outputPath("files-shortcuts.png") });
  await press("Keep a copy");
  await expect(dialog.getByRole("heading", { name: "Keep a copy" })).toBeInViewport();
  await expect(b("Back up project")).toBeInViewport();
  await b("Storage").scrollIntoViewIfNeeded();
  await press("Storage");
  await expect(dialog.getByRole("heading", { name: "Storage" })).toBeInViewport();
});
test("duplicate names and empty numbers keep the previous value", async ({ page, isMobile }) => {
  const { press } = tools(page, isMobile);
  await page.goto("/");
  await press("Open level Sunny Meadow");
  const field = (name: string) => page.getByLabel(name, { exact: true });
  await field("Name").fill("Sunset Grove");
  await field("Name").press("Enter");
  await expect(page.getByRole("alert")).toContainText("Another level");
  await expect(field("Name")).toHaveValue("Sunny Meadow");
  await field("Name").fill("Cancel this");
  await field("Name").press("Escape");
  await expect(field("Name")).toHaveValue("Sunny Meadow");
  await press("Inspect Cat 1 in Sunny Meadow");
  const x = field("X");
  const before = await x.inputValue();
  await x.fill("13.5");
  await x.press("Enter");
  await expect(x).toHaveValue(before);
  await expect(page.getByRole("alert")).toContainText("whole number");
  await x.fill("");
  await x.press("Enter");
  await expect(x).toHaveValue(before);
  await expect(page.getByRole("alert")).toContainText("Enter a number");
});
test(
  "short landscape gives the map and code room to work",
  { tag: ["@quick", "@stack"] },
  async ({ page, isMobile }, info) => {
    const { press } = tools(page, isMobile);
    await page.setViewportSize({ width: 667, height: 375 });
    await page.goto("/?starter=outpost");
    const map = page.getByLabel("Level canvas");
    await expect(map).toBeVisible();
    expect((await map.boundingBox())?.width).toBeGreaterThan(310);
    await page.screenshot({ path: info.outputPath("landscape-map.png") });
    await press("Edit Code");
    await expect(page.getByLabel("Add Python event", { exact: true })).toBeVisible();
    await expect(page.locator(".itemProperties")).toBeHidden();
    await press("Close editor");
    await expect(map).toBeVisible();
  },
);

test("painted gaps and doubled size agree with Python points and touch events", {
  tag: "@stack",
}, async ({ page, isMobile }) => {
  const { backup, press, scope } = tools(page, isMobile);
  await page.goto("/?starter=farm");
  const { game, files } = await backup();
  const l = game.levels[0]!;
  l.items = [];
  l.ground = {};
  delete l.controller;
  l.width = 384;
  l.height = 216;
  for (const [id, x] of [
    ["Gate", 120],
    ["Pass", 120],
    ["Stop", 106],
  ] as const) {
    const gate = id === "Gate",
      size = gate ? 16 : 2;
    game.objects[id] = {
      id,
      name: id,
      behavior: "Still",
      art: "Box",
      props: {},
      code: "",
      pixelWidth: size,
      pixelHeight: size,
      pixels: Array(size * size).fill("#3366ff"),
      mask: gate ? Array(16).fill("1111000000001111") : undefined,
    };
    l.items.push({
      id: id + "1",
      object: id,
      x,
      y: gate ? 100 : 93,
      screen: false,
      props: gate ? { scale: 2 } : {},
    });
  }
  files["scripts/Gate.py"] = strToU8(`def on_start(self):
    game.coins = 0
    if self.is_touching_point(106, 90) and not self.is_touching_point(120, 90):
        game.coins = 10

def on_touch(self, other):
    if self.is_touching(other):
        game.coins += 1
`);
  files["game.json"] = strToU8(JSON.stringify(game));
  await page.getByLabel("Open project file").setInputFiles({
    name: "painted.gamestudio",
    mimeType: "application/zip",
    buffer: Buffer.from(zipSync(files, { level: 0 })),
  });
  await expect(scope).toContainText("Little Farm copy");
  await press("Play level");
  await expect(page.locator(".hud")).toContainText("Coins 11");
});

test("compact phone layouts keep menus, drawing, play and replay within reach", async ({
  page,
  isMobile,
}, info) => {
  const { press } = tools(page, isMobile);
  await page.goto("/?starter=outpost");
  await press("Background");
  const menu = page.getByRole("dialog", { name: "Background" });
  for (const [width, height] of [
    [667, 375],
    [390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expect(menu).toBeInViewport({ ratio: 0.99 });
  }
  await press("Close menu");
  await press("Open level Launch district");
  await press("Inspect Security Bot 1 in Launch district");
  await press("Edit Type Pixels");
  await page.setViewportSize({ width: 667, height: 375 });
  const draw = page.getByLabel("Draw pixels");
  await expect(draw).toBeVisible();
  expect((await draw.boundingBox())!.height).toBeGreaterThan(100);
  await page.screenshot({ path: info.outputPath("compact-pixels.png") });
  await page.setViewportSize({ width: 320, height: 568 });
  await expect(draw).toBeInViewport({ ratio: 0.99 });
  await press("Close editor");
  await press("Play level");
  await expect(page.locator(".hud")).toBeVisible();
  const keys = page.locator(".keys .key");
  await expect(keys).toHaveCount(6);
  for (const key of await keys.all()) await expect(key).toBeInViewport({ ratio: 0.99 });
  await page.setViewportSize({ width: 667, height: 375 });
  await press("Replay");
  await expect(page.locator(".replayTransport input")).toBeInViewport({ ratio: 0.95 });
  await page.screenshot({ path: info.outputPath("compact-replay.png") });
});
