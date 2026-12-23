import { expect, test } from "@playwright/test";

test("place, override and persist a shared object across levels", async ({ page }) => {
  await page.goto("/");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await b("Files").click();
  await b("Blank game").click();
  await b("Object").click();
  await b("Library").click();
  await b("Cat").click();
  const canvas = page.locator("[data-stage]");
  await canvas.click({ position: { x: 60, y: 70 } });
  await b("Done").click();
  await b("Add property").click();
  await page.getByLabel("Property name").fill("lives");
  await page.getByLabel("Starting value").fill("3");
  await b("Create property").click();
  await b("Close properties").click();
  await b("Inspect Cat 1 in Level 1").click();
  const lives = page.getByLabel("lives", { exact: true });
  await lives.fill("7");
  await lives.press("Enter");
  await b("Duplicate").click();
  await expect(lives).toHaveValue("7");
  await page.keyboard.press("ControlOrMeta+c");
  await b("Levels").click();
  await b("New level").click();
  await page.keyboard.press("ControlOrMeta+v");
  await expect(lives).toHaveValue("7");
  await b("Reset lives").click();
  await expect(lives).toHaveValue("3");
  await b("Undo").click();
  await expect(lives).toHaveValue("7");
  await expect(page.locator(".gameTitle small")).toHaveText("Saved on device");
  await page.reload();
  await expect(b("Open level Level 2")).toBeVisible();
});

test("paints, exports and restores an independent project", async ({ page, isMobile }) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await b("Map").click();
  await b("Rock").click();
  const canvas = page.locator("[data-stage]");
  const position = { x: 40, y: 40 };
  if (isMobile) await canvas.tap({ position });
  else await canvas.click({ position });
  await expect(b("Undo")).toBeEnabled();
  await b("Files").click();
  const pending = page.waitForEvent("download");
  await b("Export project").click();
  const file = await pending;
  expect(file.suggestedFilename()).toMatch(/gamestudio$/);
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles(await file.path());
  await expect(page.locator(".gameTitle")).toContainText("Cozy Cats copy");
  await b("Files").click();
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles({
      name: "broken.gamestudio",
      mimeType: "application/zip",
      buffer: Buffer.from("invalid"),
    });
  await expect(page.getByRole("alert")).toContainText("safe");
  await b("Close").click();
  await expect(page.locator(".gameTitle")).toContainText("Cozy Cats copy");
});
