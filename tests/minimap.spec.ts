import { expect, test } from "@playwright/test";

test("navigate a two-axis world with the Hand mini-map, then edit through it", async ({
  page,
  isMobile,
}) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/?classic=1");
  const mini = page.locator(".miniMap");
  await expect(mini).toHaveCount(0);
  await b("Levels").click();
  await b("3. Sunset Grove").click();
  await b("Hand").click();
  const x = page.getByLabel("Scroll level"),
    y = page.getByLabel("Scroll vertically");
  const board = await page.locator(".board").boundingBox();
  const box = await mini.boundingBox();
  if (!box || !board) throw Error("Missing mini-map");
  expect(box.y - board.y).toBeLessThan(12);
  expect(board.x + board.width - (box.x + box.width)).toBeLessThan(12);
  const marker = mini.locator("span");
  for (const [right, bottom] of [
    [true, false],
    [true, true],
    [false, true],
    [false, false],
  ]) {
    const position = { x: right ? box.width - 8 : 8, y: bottom ? box.height - 8 : 8 };
    if (isMobile) await mini.tap({ position });
    else await mini.click({ position });
    await expect(x).toHaveValue(right ? "384" : "0");
    await expect(y).toHaveValue(bottom ? "216" : "0");
    const rect = await marker.boundingBox();
    expect(rect?.x).toBeCloseTo(box.x + (right ? box.width / 2 : 0), 0);
    expect(rect?.y).toBeCloseTo(box.y + (bottom ? box.height / 2 : 0), 0);
  }
  await mini.press("ArrowRight");
  await expect(x).toHaveValue("16");
  await b("Zoom in").click();
  expect((await marker.boundingBox())?.width).toBeCloseTo(box.width / 2 / 1.25, 0);
  await b("Select").click();
  await x.press("End");
  await expect(mini).toBeVisible();
  await expect(mini).toHaveCSS("pointer-events", "none");
  await expect(mini).toBeHidden();
  await y.press("End");
  await expect(mini).toBeVisible();
  await b("Python").click();
  await expect(mini).toHaveCount(0);
});

test("mini-map stays compact on a long level and can drag to the end", async ({ page }) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/?classic=1");
  await b("Levels").click();
  const width = page.getByLabel("Width", { exact: true });
  await width.fill("10000000");
  await width.press("Enter");
  await b("Hand").click();
  const mini = b("Mini-map");
  const box = await mini.boundingBox();
  if (!box) throw Error("Missing mini-map");
  expect(box.width).toBeLessThanOrEqual(144);
  expect(box.height).toBeGreaterThanOrEqual(44);
  await page.mouse.move(box.x + 6, box.y + 20);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width + 5, box.y + 20, { steps: 4 });
  await page.mouse.up();
  await expect(page.getByLabel("Scroll level")).toHaveValue("9999616");
  await expect(mini.locator("span")).toBeVisible();
});
