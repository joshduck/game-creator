import { readFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import type { Game } from "../src/editor/model";

function tools(page: Page, touch: boolean) {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  const press = (name: string) => (touch ? b(name).tap() : b(name).click());
  const scope = page.locator(".scopeHead strong");
  const saved = page.locator(".gameTitle small");
  async function backup() {
    await press("Files");
    const pending = page.waitForEvent("download");
    await press("Export project");
    const files = unzipSync(await readFile(await (await pending).path()));
    const game: Game = JSON.parse(strFromU8(files["game.json"]!));
    return { files, game };
  }
  return { b, press, scope, saved, backup };
}

test("the live workspace edits behaviours on types and keeps numbered instances local", async ({
  page,
  isMobile,
}, info) => {
  const { b, press, scope, saved } = tools(page, isMobile);
  await page.goto("/?starter=outpost");
  await expect(scope).toHaveText("Outpost Dash");
  await expect(page.getByText("Studio Lab")).toHaveCount(0);
  await expect(b("Edit Code")).toBeVisible();
  await expect(b("Open level Launch district")).toBeVisible();
  await page.screenshot({ path: info.outputPath("live-game.png") });
  for (const name of ["Move", "Select"]) {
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
    await expect(b("Edit type")).toBeVisible();
  }
  await local(1);
  await page.screenshot({ path: info.outputPath("live-instance.png") });
  await press("Edit type");
  await press("Edit Code");
  await expect(scope).toHaveText("Security Bot");
  await expect(b("When the game runs")).toContainText("Patrol");
  await expect(b("When the player touches me")).toContainText("Hazard");
  await speed.fill("42");
  await speed.press("Enter");
  await press("When the player touches me");
  await press("Stomp");
  await expect(b("Stomp")).toHaveAttribute("aria-pressed", "false");
  await press("Close editor");
  await press("Object list");
  await press("Inspect Security Bot 2 in Launch district");
  await local(2);
  await press("Edit type");
  await press("Edit Code");
  await expect(speed).toHaveValue("42");
  await expect(b("When the player touches me")).not.toContainText("Stomp");
  await page.screenshot({ path: info.outputPath("live-type.png") });
  await press("Close editor");
  for (const action of ["Edit Pixels", "Edit Code"]) {
    await press(action);
    await expect(canvas).toBeHidden();
    await expect(scope).toHaveText("Security Bot");
    await expect(
      page.locator(action === "Edit Code" ? ".cm-content" : "[aria-label='Draw pixels']"),
    ).toBeVisible();
    await press("Close editor");
    await expect(canvas).toBeVisible();
  }
  await expect(saved).toHaveText("Saved on device");
  await page.reload();
  await press("Object list");
  await press("Edit Security Bot type in Launch district");
  await press("Edit Code");
  await expect(speed).toHaveValue("42");
});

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
  await page.getByLabel("Import project").setInputFiles({
    name: "previous.gamestudio",
    mimeType: "application/zip",
    buffer: Buffer.from(zipSync(files, { level: 0 })),
  });
  await expect(scope).toContainText("Outpost Dash copy");
  await press("Object list");
  await press("Inspect Security Bot 1 in Launch district");
  await expect(page.getByLabel("energy", { exact: true })).toHaveValue("6");
  await expect(page.getByLabel("Speed", { exact: true })).toHaveCount(0);
  await press("Edit type");
  await press("Edit Code");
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
