import { expect, test } from "@playwright/test";
import { addEvent } from "./code";

test("inspect all scripts, infer the touching player and insert a real method call", async ({
  page,
}) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/?classic=1");
  await b("Bunny").click();
  await b("Python").click();
  await expect(page.locator(".cm-content")).toContainText("game.stars += 5");
  const script = page.locator(".cm-content");
  await script.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(
    "def on_collision(self, other):\n    if other is player:\n        ",
  );
  await b("other.").click();
  const list = page.locator(".cm-tooltip-autocomplete");
  await expect(list).toContainText("jump_strength");
  await expect(list).toContainText("Cat · number");
  await expect(list).toContainText("Make the player jump");
  await list.locator("li").filter({ hasText: "Make the player jump" }).click();
  await expect(script).toContainText("other.jump(400)");
  await page.getByLabel("Search methods").click();
  await expect(page.locator(".reference")).toContainText("Remove this copy");
});
test("adding a collision event leaves configured reactions enabled", async ({ page }) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/?classic=1");
  await b("Slime").click();
  await b("Python").click();
  await addEvent(page, "collision");
  await expect(page.locator(".cm-content")).toContainText("on_collision(self, other)");
  await expect(page.locator(".cm-content")).not.toContainText("run_behavior");
  await expect(page.getByLabel("On contact")).toHaveCount(0);
  await expect(b("Remove Hazard")).toBeVisible();
  await expect(b("Remove Stomp")).toBeVisible();
  await b("Python").click();
  await addEvent(page, "key_press");
  await expect(page.locator(".cm-content")).toContainText("def on_key_press(self, key)");
});
