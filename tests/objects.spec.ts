import { expect, test } from "@playwright/test";

test("library opens settings, combines patrol with hazard, and keeps the event owner", async ({
  page,
  isMobile,
}) => {
  await page.goto("/");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  const tap = (name: string) => (isMobile ? b(name).tap() : b(name).click());
  await tap("Object");
  await tap("Add Mushroom");
  await tap("Done");
  await tap("Edit Code");
  await tap("When the game runs");
  await tap("Patrol");
  await tap("When the player touches me");
  await tap("Hazard");
  await expect(b("When the game runs")).toContainText("Patrol");
  await expect(b("Hazard")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Patrol distance", { exact: true })).toHaveValue("30");
  await tap("When the game runs");
  await tap("Still");
  await expect(b("When the player touches me")).toContainText("Hazard");
  await expect(page.locator(".sheetOwner option:checked")).toContainText("Mushroom");
  await tap("Close editor");
  await expect(page.locator(".gameTitle small")).toHaveText("Saved on device");
  await page.reload();
  await tap("Object");
  await tap("Add Mushroom");
  await tap("Done");
  await tap("Edit Code");
  await expect(b("When the player touches me")).toContainText("Hazard");
  await expect(b("When the game runs")).toContainText("Stay still");
  await tap("Play level");
  const counters = page.locator(".hud span");
  await expect(counters).toHaveCount(2);
  expect(
    await counters.evaluateAll(
      (nodes) => nodes[0]!.getBoundingClientRect().right < nodes[1]!.getBoundingClientRect().left,
    ),
  ).toBeTruthy();
});
