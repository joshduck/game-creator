import { expect, test } from "@playwright/test";
import { addEvent, writeScript } from "./code";

test("a blank game becomes playable from its objects and earns a Python jump bonus", async ({
  page,
  isMobile,
}) => {
  await page.goto("/");
  const press = async (name: string) => {
    const button = page.getByRole("button", { name, exact: true });
    if (isMobile) await button.tap();
    else await button.click();
  };
  await press("Files");
  await press("Blank game");
  const canvas = page.locator("[data-stage]");
  for (const [button, x] of [
    ["Cat", 60],
    ["Star", 250],
  ] as const) {
    await press("Object");
    await press("Library");
    await press(button);
    const position = { x, y: 100 };
    if (isMobile) await canvas.tap({ position });
    else await canvas.click({ position });
    await press("Done");
    if (button === "Cat") {
      await press("Object list");
      await press("Inspect Cat 1 in Level 1");
      await press("Add grass floor");
      await press("Undo");
      await expect(page.getByText("Add grass floor")).toBeVisible();
      await press("Redo");
    }
  }
  await press("Game properties");
  await expect(page.getByText("Counters", { exact: true })).toHaveCount(0);
  await press("Add property");
  await page.getByLabel("Property name").fill("stars");
  await expect(page.getByRole("dialog").getByRole("checkbox")).toHaveCount(0);
  await press("Create property");
  await press("Object list");
  await press("Edit Cat type in Level 1");
  await press("Edit Code");
  await expect(page.locator(".sheetOwner option:checked")).toContainText("Cat");
  await addEvent(page, "jump");
  await expect(page.locator(".cm-content")).toContainText("on_jump(self)");
  await writeScript(page, "def on_jump(self):\n    game.stars += 2");
  await press("Play level");
  await expect(page.locator(".hud")).toContainText("★ 0");
  await expect(async () => {
    await press("jump");
    await expect(page.locator(".hud")).toContainText("★ 2", { timeout: 300 });
  }).toPass({ timeout: 10000 });
  await press("Stop");
  await press("Close editor");
  await expect(page.getByLabel("Map tools")).not.toContainText(/Guide|Events/);
});

test("control preferences survive a reload and keep directions in order", async ({ page }) => {
  await page.goto("/");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.getByText("Touch controls", { exact: true }).click();
  for (const name of ["Move buttons on the right", "Bigger buttons"])
    await page.getByLabel(name).check();
  await b("Edit property shields").click();
  await page.getByLabel("Starting value").fill("8");
  await b("Save property").click();
  await expect(page.locator(".gameTitle small")).toHaveText("Saved on device");
  await page.reload();
  await b("Play level").click();
  await expect(page.locator(".hud")).toContainText("Shields 8");
  const [left, right, jump] = await Promise.all(
    ["left", "right", "jump"].map((name) => b(name).boundingBox()),
  );
  if (!left || !right || !jump) throw Error("Controls missing");
  expect(left.x).toBeLessThan(right.x);
  expect(jump.x).toBeLessThan(left.x);
  expect(left.height).toBeGreaterThan(60);
});
