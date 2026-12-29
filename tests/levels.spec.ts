import { expect, test } from "@playwright/test";

test("moving levels keeps the selection, supports undo and starts play at the saved first level", async ({
  page,
  isMobile,
}) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  const tap = (name: string) => (isMobile ? b(name).tap() : b(name).click());
  await page.goto("/");
  await expect(page.getByLabel("Start level", { exact: true })).toHaveCount(0);
  const meadow = b("Open level Sunny Meadow");
  await expect(meadow).toHaveAttribute("aria-pressed", "true");
  await tap("Move Sunny Meadow up");
  await expect(b("Move Sunny Meadow up")).toBeDisabled();
  await expect(meadow).toContainText("1 · Sunny Meadow");
  await tap("Move Sunny Meadow down");
  await expect(meadow).toContainText("2 · Sunny Meadow");
  await tap("Undo");
  await expect(meadow).toHaveAttribute("aria-pressed", "true");
  await expect(meadow).toContainText("1 · Sunny Meadow");
  await expect(page.locator(".gameTitle small")).toHaveText("Saved in this browser");
  await page.reload();
  await tap("Open level Title screen");
  await tap("Play game");
  await expect(page.locator(".playerBar strong")).toHaveText("Sunny Meadow");
});
