import { expect, test } from "@playwright/test";

test("flip and turn just one instance without changing the shared artwork", async ({
  page,
  isMobile,
}) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  const tap = (name: string) => (isMobile ? b(name).tap() : b(name).click());
  const thumb = page.locator(".scopeHead canvas");
  const pixels = () =>
    thumb.evaluate((c: HTMLCanvasElement) => {
      const data = c.getContext("2d")?.getImageData(0, 0, c.width, c.height).data;
      if (!data) throw Error("Missing preview");
      const values = Array.from(new Uint32Array(data.buffer));
      return Array.from({ length: c.height }, (_, i) =>
        values.slice(i * c.width, (i + 1) * c.width),
      );
    });
  await page.goto("/?starter=outpost");
  await tap("Open level Launch district");
  await tap("Inspect Security Bot 1 in Launch district");
  await tap("Type: Security Bot");
  await expect(b("Flip left to right")).toHaveCount(0);
  await expect(page.getByLabel("Draw layer")).toHaveCount(0);
  await expect(page.getByLabel("Solid", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Gravity", { exact: true })).toBeVisible();
  const original = await pixels();
  await tap("Inspect Security Bot 1 in Launch district");
  await expect(page.getByLabel("Pin to screen")).not.toBeChecked();
  await expect(page.getByText(/same spot as the map scrolls/)).toBeVisible();
  const flipped = original.map((row) => [...row].reverse());
  await tap("Flip left to right");
  await expect.poll(pixels).toEqual(flipped);
  await tap("Rotation dial");
  await tap("90°");
  const rotated = flipped[0]?.map((_, i) => flipped.map((row) => row[i]).reverse());
  await expect.poll(pixels).toEqual(rotated);
  await tap("Flip up and down");
  await expect.poll(pixels).toEqual(rotated?.slice().reverse());
  await tap("Undo");
  await expect.poll(pixels).toEqual(rotated);
  await expect(page.locator(".gameTitle small")).toHaveText("Saved in this browser");
  await page.reload();
  await tap("Open level Launch district");
  await tap("Inspect Security Bot 1 in Launch district");
  await tap("Type: Security Bot");
  await expect.poll(pixels).toEqual(original);
  await tap("Inspect Security Bot 1 in Launch district");
  await expect.poll(pixels).toEqual(rotated);
  await tap("Reset direction");
  await expect.poll(pixels).toEqual(original);
});

test("turned buttons use the taller hit area in play", async ({ page, isMobile }) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await b("Open level Title screen").click();
  await b("Inspect Level Button 1 in Title screen").click();
  await b("Rotation dial").click();
  await b("90°").click();
  await expect(page.getByRole("button", { name: /^Reset / })).toHaveCount(0);
  await b("Play game").click();
  const c = page.locator(".view canvas");
  const box = await c.boundingBox();
  if (!box) throw Error("No game screen");
  const position = { x: box.width / 2, y: (box.height * 94) / 216 };
  if (isMobile) await c.tap({ position });
  else await c.click({ position });
  await expect(b("jump")).toBeVisible();
});

test("hidden instances stay selectable at quarter opacity only on the map", async ({
  page,
  isMobile,
}, info) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/");
  const map = page.locator("[data-stage]");
  const pixel = (selector: string, y: number) =>
    page
      .locator(selector)
      .evaluate(
        (c: HTMLCanvasElement, y) =>
          Array.from(c.getContext("2d")!.getImageData(155, y, 1, 1).data),
        y,
      );
  const sample = () => pixel("[data-stage]", 115);
  await b("Open level Title screen").click();
  await b("Inspect Level Button 1 in Title screen").click();
  const full = await sample();
  await b("Delete").click();
  await expect.poll(sample).not.toEqual(full);
  const background = await sample();
  await b("Undo").click();
  await b("Level").click();
  await b("Inspect Level Button 1 in Title screen").click();
  const visible = page.getByLabel("Visible", { exact: true });
  await visible.uncheck();
  await b("Game").click();
  const faint = await sample();
  for (let channel = 0; channel < 3; channel++) {
    const expected = 0.25 * full[channel]! + 0.75 * background[channel]!;
    expect(Math.abs(faint[channel]! - expected)).toBeLessThanOrEqual(2);
  }
  const box = await map.boundingBox();
  if (!box) throw Error("No map");
  const position = { x: box.width / 2, y: (125 * box.height) / 216 };
  if (isMobile) await map.tap({ position });
  else await map.click({ position });
  await expect(visible).not.toBeChecked();
  await expect(page.locator(".scopeHead strong")).toHaveText("Level Button 1");
  await page.screenshot({ path: info.outputPath("hidden-instance.png") });
  await b("Play game").click();
  // The second button is still solid, so this compares a rendered frame.
  await expect.poll(() => pixel(".view canvas", 153), { timeout: 12000 }).toEqual(full);
  await expect.poll(() => pixel(".view canvas", 115)).toEqual(background);
  await page.screenshot({ path: info.outputPath("hidden-play.png") });
  await b("Stop").click();
  await expect(visible).not.toBeChecked();
  await visible.check();
  await expect.poll(sample).toEqual(full);
});
