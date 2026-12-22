import { expect, test } from "@playwright/test";

test("moving levels keeps the selection, supports undo and starts play at the saved first level", async ({
  page,
  isMobile,
}) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  const tap = (name: string) => (isMobile ? b(name).tap() : b(name).click());
  await page.goto("/");
  await tap("Game");
  await expect(page.getByLabel("Start level", { exact: true })).toHaveCount(0);
  await tap("Levels");
  await tap("2. Sunny Meadow");
  await tap("Move up");
  await expect(b("Move up")).toBeDisabled();
  await expect(b("1. Sunny Meadow")).toHaveAttribute("aria-pressed", "true");
  await tap("Move down");
  await expect(b("2. Sunny Meadow")).toHaveAttribute("aria-pressed", "true");
  await tap("Undo");
  await expect(b("1. Sunny Meadow")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".saved")).toHaveText("Saved");
  await page.reload();
  await tap("Levels");
  await tap("2. Title screen");
  await tap("Play from start");
  await expect(page.locator(".playerBar strong")).toHaveText("Sunny Meadow");
});
