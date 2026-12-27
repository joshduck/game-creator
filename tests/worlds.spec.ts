import { expect, type Locator, test } from "@playwright/test";

test("extend a blank map in both directions, paint below row 16 and save", async ({
  page,
  isMobile,
}) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/?classic=1");
  await b("Files").click();
  await b("Blank game").click();
  await b("Levels").click();
  for (const [label, value] of [
    ["Width", "768"],
    ["Height", "432"],
  ] as const) {
    const field = page.getByLabel(label, { exact: true });
    await field.fill(value);
    await field.press("Enter");
  }
  const x = page.getByLabel("Scroll level"),
    y = page.getByLabel("Scroll vertically");
  await x.press("End");
  await y.press("End");
  await expect(x).toHaveValue("384");
  await expect(y).toHaveValue("216");
  await b("Map").click();
  await b("Grass").click();
  const c = page.locator("[data-stage]");
  const paint = async (v: number) => {
    const r = await c.boundingBox();
    if (!r) throw Error("Stage missing");
    const position = { x: (r.width * 80) / 384, y: (r.height * v) / 216 };
    if (isMobile) await c.tap({ position });
    else await c.click({ position });
  };
  await paint(170);
  await b("Objects").click();
  await b("Add from library").click();
  await b("Cat").click();
  await paint(80);
  const field = page.getByLabel("Y", { exact: true });
  expect(Number(await field.inputValue())).toBeGreaterThan(260);
  await expect(page.locator(".saved")).toHaveText("Saved");
  await page.reload();
  await b("Play").click();
  await expect(b("jump")).toBeVisible();
  await expect(page.locator(".hud span")).toHaveCount(0);
  await page.waitForTimeout(900);
  await b("Pause").click();
  await page.getByText("See values and full log", { exact: true }).click();
  const paused = page.locator(".overlay pre");
  await expect(paused).toContainText('"y": 384');
  await expect(paused).toContainText('"y": 216');
  await expect(paused).toHaveText(/"camera":[^}]*"x": 3[12]\d/);
});

test("climb a two-axis world from the bottom up to its door", async ({ page }) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/?classic=1");
  await b("Levels").click();
  await b("3. Sunset Grove").click();
  await expect(page.getByLabel("Scroll vertically")).toHaveValue("216");
  await b("Play").click();
  await expect(page.locator(".hud")).toBeVisible();
  await page.keyboard.down("ArrowRight");
  await expect(page.locator(".playerBar strong")).toHaveText("Moonlit Pass", { timeout: 17000 });
  await page.keyboard.up("ArrowRight");
});

test("Garden Trail scrolls down and returns to the start", async ({ page }) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/?classic=1");
  await b("Files").click();
  await b("Garden Trail").click();
  await b("Play").click();
  await expect(b("down")).toBeVisible();
  await page.keyboard.down("ArrowDown");
  await expect(page.locator(".hud")).toContainText("★ 10", { timeout: 12000 });
  await page.keyboard.up("ArrowDown");
  await b("Pause").click();
  await page.getByText("See values and full log", { exact: true }).click();
  const data = await page.locator(".overlay pre").innerText();
  expect(Number(data.match(/"camera":[^}]*"y": (\d+)/)?.[1])).toBeGreaterThan(120);
  await b("Continue").click();
  await page.keyboard.down("ArrowUp");
  await expect(async () => {
    await b("Pause").click();
    await page.getByText("See values and full log", { exact: true }).click();
    const paused = await page.locator(".overlay pre").innerText();
    await b("Continue").click();
    await page.keyboard.up("ArrowUp");
    await page.keyboard.down("ArrowUp");
    expect(paused).toMatch(/"camera":[^}]*"y": 0/);
  }).toPass({ timeout: 12000, intervals: [600] });
  await page.keyboard.up("ArrowUp");
});

test("level settings follow the level on the right, with an edit-only grid", async ({ page }) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/?classic=1");
  await b("Levels").click();
  const settings = page.getByRole("complementary", { name: "Level settings" });
  await expect(page.locator(".library")).not.toContainText("Level settings");
  await expect(settings).not.toContainText("Music");
  await b("3. Sunset Grove").click();
  const name = settings.getByLabel("Name", { exact: true });
  await expect(name).toHaveValue("Sunset Grove");
  await b("New level").click();
  await name.fill("Deep space");
  await name.press("Enter");
  await expect(page.locator(".library .levelTab[aria-pressed=true]")).toContainText("Deep space");
  const edit = page.locator("[data-stage]");
  const positions = await Promise.all([edit.boundingBox(), settings.boundingBox()]);
  const [canvas, panel] = positions;
  if (!canvas || !panel) throw Error("Canvas or inspector missing");
  expect(panel.x).toBeGreaterThanOrEqual(canvas.x + canvas.width);
  // Sample two neighbouring tiles of clear sky, above the scenery.
  const pixels = (locator: Locator) =>
    locator.evaluate((c: HTMLCanvasElement) => {
      const g = c.getContext("2d");
      if (!g) throw Error("No canvas context");
      const rgb = (x: number, y: number) => g.getImageData(x, y, 1, 1).data.slice(0, 3).join(",");
      return [rgb(64, 5), rgb(65, 5), rgb(80, 5), rgb(65, 16), rgb(65, 17)];
    });
  await expect(b("Snap to grid")).toHaveAttribute("aria-pressed", "false");
  const [edge, inside, nextEdge, row, nextRow] = await pixels(edit);
  expect(edge).not.toEqual(inside);
  expect(edge).toEqual(nextEdge);
  expect(row).not.toEqual(nextRow);
  await b("Snap to grid").click();
  await expect.poll(async () => (await pixels(edit))[0]).not.toEqual(edge);
  await b("Play").click();
  await expect
    .poll(() => pixels(page.getByLabel("Game preview")))
    .toEqual([inside, inside, inside, nextRow, nextRow]);
});
