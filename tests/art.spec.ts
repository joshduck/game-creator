import { expect, test } from "@playwright/test";

test("draw a sprite, add a second frame, place it and reload", async ({ page, isMobile }) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await b("Draw new").click();
  await page.getByLabel("Artwork name").fill("Peach");
  const canvas = page.getByLabel("Draw pixels");
  if (isMobile) await canvas.tap({ position: { x: 70, y: 70 } });
  else await canvas.click({ position: { x: 70, y: 70 } });
  await expect(b("Undo stroke")).toBeEnabled();
  await b("Copy frame").click();
  await b("Fill").click();
  await b("#ff91af").click();
  await canvas.click();
  await expect(page.getByText("Frame 2 / 2")).toBeVisible();
  await b("Save artwork").click();
  await expect(b("Peach")).toHaveAttribute("aria-pressed", "true");
  await page.locator("[data-stage]").click({ position: { x: 100, y: 100 } });
  await b("All (1)").click();
  await expect(page.locator(".saved")).toHaveText("Saved");
  await page.reload();
  await expect(b("Peach")).toBeAttached();
  await b("Files").click();
  await b("Garden Trail").click();
  await b("Play").click();
  await expect(b("down")).toBeVisible();
  await expect(b("up")).toBeVisible();
});
