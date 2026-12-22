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
    await press("Add from library");
    await press(button);
    const position = { x, y: 100 };
    if (isMobile) await canvas.tap({ position });
    else await canvas.click({ position });
    if (button === "Cat") {
      await press("Add grass floor");
      await press("Undo");
      await expect(page.getByText("Add grass floor")).toBeVisible();
      await press("Redo");
    }
  }
  await press("Game");
  await expect(page.getByText("Counters", { exact: true })).toHaveCount(0);
  await press("Add property");
  await page.getByLabel("Property name").fill("gems");
  await page.getByLabel("Show during play").check();
  await page.getByLabel("Label or symbol").fill("◆");
  await page.getByLabel("Add points from objects").check();
  await press("Create property");
  await press("Objects");
  await press("Cat");
  await press("Python");
  await expect(page.locator(".scriptTitle")).toHaveText("Cat");
  await addEvent(page, "jump");
  await expect(page.locator(".cm-content")).toContainText("on_jump()");
  await writeScript(page, "def on_jump():\n    game.gems += 2");
  await press("Run");
  await expect(page.locator(".hud")).toContainText("◆ 0");
  await expect(async () => {
    await press("jump");
    await expect(page.locator(".hud")).toContainText("◆ 2", { timeout: 300 });
  }).toPass({ timeout: 10000 });
  await press("Stop");
  await press("Canvas");
  await expect(page.getByRole("navigation")).not.toContainText(/Guide|Events/);
});

test("control preferences survive a reload and keep directions in order", async ({ page }) => {
  await page.goto("/");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await b("Game").click();
  await page.getByText("Touch controls", { exact: true }).click();
  for (const name of ["Move buttons on the right", "Bigger buttons"])
    await page.getByLabel(name).check();
  await b("Objects").click();
  await b("Cat").click();
  await b("Edit property hearts").click();
  await page.getByLabel("Show during play").uncheck();
  await b("Save property").click();
  await expect(page.locator(".saved")).toHaveText("Saved");
  await page.reload();
  await b("Play").click();
  await expect(page.locator(".hud")).toHaveText("★ 0");
  const [left, right, jump] = await Promise.all(
    ["left", "right", "jump"].map((name) => b(name).boundingBox()),
  );
  if (!left || !right || !jump) throw Error("Controls missing");
  expect(left.x).toBeLessThan(right.x);
  expect(jump.x).toBeLessThan(left.x);
  expect(left.height).toBeGreaterThan(60);
});
