import { expect, test } from "@playwright/test";

test("extend a blank map in both directions, paint below row 16 and save", async ({
  page,
  isMobile,
}) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await b("Files").click();
  await b("Blank game").click();
  await b("Levels").click();
  await b("Wider +384").click();
  await b("Taller +216").click();
  const x = page.getByLabel("Scroll level"),
    y = page.getByLabel("Scroll vertically");
  await x.press("End");
  await y.press("End");
  await expect(x).toHaveValue("384");
  await expect(y).toHaveValue("216");
  await b("Terrain").click();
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
  await page.locator(".historyPanel summary").click();
  const paused = page.locator(".overlay pre");
  await expect(paused).toContainText('"y": 384');
  await expect(paused).toContainText('"y": 216');
  await expect(paused).toHaveText(/"camera":[^}]*"x": 3[12]\d/);
});

test("climb a two-axis world from the bottom up to its door", async ({ page }) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await b("Levels").click();
  await b("2. Sunset Grove").click();
  await expect(page.getByLabel("Scroll vertically")).toHaveValue("216");
  await b("Play").click();
  await expect(page.locator(".hud")).toBeVisible();
  await page.keyboard.down("ArrowRight");
  await expect(page.locator(".playerBar strong")).toHaveText("Moonlit Pass", { timeout: 17000 });
  await page.keyboard.up("ArrowRight");
});

test("Garden Trail scrolls down and returns to the start", async ({ page }) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await b("Files").click();
  await b("Garden Trail").click();
  await b("Play").click();
  await expect(b("down")).toBeVisible();
  await page.keyboard.down("ArrowDown");
  await expect(page.locator(".hud")).toContainText("★ 10", { timeout: 12000 });
  await page.keyboard.up("ArrowDown");
  await b("Pause").click();
  await page.locator(".historyPanel summary").click();
  const data = await page.locator(".overlay pre").innerText();
  expect(Number(data.match(/"camera":[^}]*"y": (\d+)/)?.[1])).toBeGreaterThan(120);
  await b("Continue").click();
  await page.keyboard.down("ArrowUp");
  await expect(async () => {
    await b("Pause").click();
    await page.locator(".historyPanel summary").click();
    const paused = await page.locator(".overlay pre").innerText();
    await b("Continue").click();
    await page.keyboard.up("ArrowUp");
    await page.keyboard.down("ArrowUp");
    expect(paused).toMatch(/"camera":[^}]*"y": 0/);
  }).toPass({ timeout: 12000, intervals: [600] });
  await page.keyboard.up("ArrowUp");
});
