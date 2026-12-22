import { expect, test } from "@playwright/test";

test("inspect all scripts, infer the touching player and insert a real method call", async ({
  page,
}) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await b("Python").click();
  await b("Bunny").click();
  await expect(page.locator(".cm-content")).toContainText("game.score += 5");
  const script = page.locator(".cm-content");
  await script.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText("def on_collision(other):\n    if other is player:\n        ");
  await b("other.").click();
  const list = page.locator(".cm-tooltip-autocomplete");
  await expect(list).toContainText("hearts");
  await expect(list).toContainText("Cat · number");
  await expect(list).toContainText("Launch a platform player");
  await list.locator("li").filter({ hasText: "Launch a platform player" }).click();
  await expect(script).toContainText("other.jump(400)");
  await b("Show tools").click();
  await expect(page.locator(".reference")).toContainText("Remove this copy");
});
test("adding a collision event leaves configured reactions enabled", async ({ page }) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await b("Slime").click();
  await b("Python").click();
  await page.getByLabel("Add event").selectOption("collision");
  await expect(page.locator(".cm-content")).toContainText("on_collision(other)");
  await expect(page.locator(".cm-content")).not.toContainText("run_behavior");
  await b("Edit behaviours").click();
  await expect(page.getByLabel("On contact")).toHaveValue("Auto");
  await expect(page.getByLabel("On contact").locator("option:checked")).toHaveText(
    "Behaviours + Python",
  );
  await expect(b("Remove Hazard")).toBeVisible();
  await expect(b("Remove Stomp")).toBeVisible();
  await b("Python").click();
  await page.getByLabel("Add event").selectOption("key_press");
  await expect(page.locator(".cm-content")).toContainText("def on_key_press(key)");
});
