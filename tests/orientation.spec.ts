import { expect, test } from "@playwright/test";

test("turn and mirror the type or just one copy without changing its source pixels", async ({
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
  const original = await pixels();
  const flipped = original.map((row) => [...row].reverse());
  await tap("Flip left to right");
  await expect.poll(pixels).toEqual(flipped);
  await tap("Inspect Security Bot 1 in Launch district");
  await expect.poll(pixels).toEqual(flipped);
  await tap("Rotate clockwise 90 degrees");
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
  await expect.poll(pixels).toEqual(flipped);
  await tap("Inspect Security Bot 1 in Launch district");
  await expect.poll(pixels).toEqual(rotated);
  await tap("Use type’s direction");
  await expect.poll(pixels).toEqual(flipped);
  await tap("Type: Security Bot");
  await tap("Reset direction");
  await expect.poll(pixels).toEqual(original);
});

test("turned buttons use the taller hit area in play", async ({ page, isMobile }) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await b("Open level Title screen").click();
  await b("Object").click();
  await b("Add Level Button").click();
  await b("Done").click();
  await b("Rotate clockwise 90 degrees").click();
  await b("Play game").click();
  const c = page.locator(".view canvas");
  const box = await c.boundingBox();
  if (!box) throw Error("No game screen");
  const position = { x: box.width / 2, y: (box.height * 94) / 216 };
  if (isMobile) await c.tap({ position });
  else await c.click({ position });
  await expect(b("jump")).toBeVisible();
});
