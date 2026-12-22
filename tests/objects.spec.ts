import { expect, test } from "@playwright/test";

test("library opens settings, combines patrol with hazard, and keeps the event owner", async ({
  page,
  isMobile,
}) => {
  await page.goto("/");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  const choose = page.getByLabel("Add behavior");
  if (isMobile) await b("Mushroom").tap();
  else await b("Mushroom").click();
  await expect(choose).toBeVisible();
  await choose.selectOption("Patrol");
  await choose.selectOption("Hazard");
  await expect(b("Remove Patrol")).toBeVisible();
  await expect(b("Remove Hazard")).toBeVisible();
  await expect(page.getByLabel("range", { exact: true })).toHaveValue("30");
  await b("Remove Patrol").click();
  await expect(b("Remove Hazard")).toBeVisible();
  await b("Object events").click();
  await expect(page.getByLabel("Event object")).toHaveValue("Mushroom");
  await b("Python").click();
  await expect(page.getByLabel("Script owner")).toHaveValue("Mushroom");
  await b("Close code").click();
  await expect(page.locator(".saved")).toHaveText("Saved");
  await page.reload();
  await b("Mushroom").click();
  await expect(b("Remove Hazard")).toBeVisible();
  await expect(b("Remove Patrol")).toHaveCount(0);
  await b("Play").click();
  const counters = page.locator(".hud span");
  await expect(counters).toHaveCount(2);
  expect(
    await counters.evaluateAll(
      (nodes) => nodes[0]!.getBoundingClientRect().right < nodes[1]!.getBoundingClientRect().left,
    ),
  ).toBeTruthy();
});
