import { expect, test } from "@playwright/test";
import { addBehaviour } from "./code";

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
  await addBehaviour(page, "Patrol - Side to side");
  await addBehaviour(page, "Hazard");
  await expect(page.locator(".ruleStack")).toContainText("Patrol");
  await expect(b("Delete Hazard")).toBeVisible();
  await expect(page.getByLabel("Patrol distance", { exact: true })).toHaveValue("30");
  await tap("Delete Patrol - Side to side");
  await expect(page.locator(".ruleStack")).toContainText("Hazard");
  await expect(page.locator(".sheetOwner")).toContainText("Mushroom");
  await tap("Close editor");
  await expect(page.locator(".gameTitle small")).toHaveText("Saved in this browser");
  await page.reload();
  await tap("Object");
  await tap("Add Mushroom");
  await tap("Done");
  await tap("Edit Code");
  await expect(page.locator(".ruleStack")).toContainText("Hazard");
  await expect(b("Delete Patrol - Side to side")).toHaveCount(0);
  await tap("Play level");
  const counters = page.locator(".hud span");
  await expect(counters).toHaveCount(2);
  expect(
    await counters.evaluateAll(
      (nodes) => nodes[0]!.getBoundingClientRect().right < nodes[1]!.getBoundingClientRect().left,
    ),
  ).toBeTruthy();
});
