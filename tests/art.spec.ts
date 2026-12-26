import { expect, test } from "@playwright/test";

test("draw a sprite, add a second frame, place it and reload", async ({ page, isMobile }) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/?classic=1");
  await b("Create new").click();
  await page.getByLabel("Artwork name").fill("Peach");
  const canvas = page.getByLabel("Draw pixels");
  if (isMobile) await canvas.tap({ position: { x: 70, y: 70 } });
  else await canvas.click({ position: { x: 70, y: 70 } });
  await expect(b("Undo stroke")).toBeEnabled();
  await b("Duplicate frame").click();
  await b("Fill").click();
  await b("#ff91af").click();
  await canvas.click();
  await expect(page.getByText("Frame 2 / 2")).toBeVisible();
  await b("Save artwork").click();
  await expect(b("Peach")).toHaveAttribute("aria-pressed", "true");
  await page.locator("[data-stage]").click({ position: { x: 100, y: 100 } });
  await b("Edit Type").click();
  await expect(page.locator(".saved")).toHaveText("Saved");
  await page.reload();
  await expect(b("Peach")).toBeAttached();
  await b("Files").click();
  await b("Garden Trail").click();
  await b("Play").click();
  await expect(b("down")).toBeVisible();
  await expect(b("up")).toBeVisible();
});

test("browse a new family, keep its native grid and recover animation frames", async ({
  page,
  isMobile,
}) => {
  await page.goto("/?classic=1");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await b("Add from library").click();
  await page.getByLabel("Category").selectOption("Cats");
  await expect(
    page.getByRole("dialog").getByRole("button", { name: "Slime", exact: true }),
  ).toHaveCount(0);
  const source = b("Wizard").locator("canvas");
  const pixels = (node: HTMLCanvasElement) =>
    Array.from(node.getContext("2d")?.getImageData(0, 0, node.width, node.height).data ?? []);
  const data = await source.evaluate(pixels);
  expect(data.length).toBe(24 * 28 * 4);
  expect(data.filter((_, i) => i % 4 === 3).every((v) => v === 0 || v === 255)).toBe(true);
  await b("Wizard").click();
  const canvas = page.locator("[data-stage]");
  const position = { x: 180, y: 150 };
  if (isMobile) await canvas.tap({ position });
  else await canvas.click({ position });
  await b("Edit Type").click();
  await b("Edit artwork").click();
  await expect(page.getByText("Frame 1 / 4")).toBeVisible();
  expect(await page.getByLabel("Draw pixels").evaluate(pixels)).toEqual(data);
  await b("Save artwork").click();
  await expect(page.locator(".saved")).toHaveText("Saved");
  await page.reload();
  await expect(page.getByPlaceholder("Search objects")).toHaveCount(0);
  expect(await b("Wizard").locator("canvas").evaluate(pixels)).toEqual(data);
});
