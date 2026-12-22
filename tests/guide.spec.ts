import { expect, test } from "@playwright/test";

test("a blank game becomes playable through Guide and earns a Python jump bonus", async ({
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
  await press("Guide");
  await press("Add grass floor");
  await press("Undo");
  await expect(page.getByText("Add grass floor")).toBeVisible();
  await press("Redo");
  const canvas = page.locator("[data-stage]");
  for (const [button, x] of [
    ["Place Cat", 60],
    ["Place Star", 250],
  ] as const) {
    await press(button);
    const position = { x, y: 100 };
    if (isMobile) await canvas.tap({ position });
    else await canvas.click({ position });
  }
  await press("Add hearts and score");
  await press("Player script");
  await expect(page.getByLabel("Script owner")).toHaveValue("Cat");
  await page.getByLabel("Try a recipe").selectOption({ label: "A jump bonus" });
  await press("Run");
  await expect(page.locator(".hud")).toContainText("♥ 3");
  await expect(async () => {
    await press("jump");
    await expect(page.locator(".hud")).toContainText("★ 2", { timeout: 300 });
  }).toPass({ timeout: 10000 });
  await press("Stop");
  await press("Close code");
  await expect(page.locator(".step svg")).toHaveCount(4);
});

test("control preferences survive a reload and keep directions in order", async ({ page }) => {
  await page.goto("/");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await b("Game").click();
  for (const name of ["Move on right", "Hide hearts", "Bigger buttons"])
    await page.getByLabel(name).check();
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
