import { expect, test } from "@playwright/test";

test("place, override and persist a shared object across levels", async ({ page }) => {
  await page.goto("/");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await b("Files").click();
  await b("Blank game").click();
  await b("Add from library").click();
  await b("Cat").click();
  const canvas = page.locator("[data-stage]");
  await canvas.click({ position: { x: 60, y: 70 } });
  await expect(page.getByLabel("speed", { exact: true })).toHaveValue("120");
  await page.getByLabel("speed", { exact: true }).fill("7");
  await page.getByLabel("speed", { exact: true }).press("Enter");
  await b("Copy").click();
  await b("Levels").click();
  await b("New level").click();
  await b("Paste").click();
  await expect(page.locator(".typeCount")).toHaveText("Shared by 2 copies");
  await expect(page.getByLabel("speed", { exact: true })).toHaveValue("7");
  await b("Reset speed").click();
  await expect(page.getByLabel("speed", { exact: true })).toHaveValue("120");
  await b("Make unique").click();
  await expect(page.locator(".typeCount")).toHaveText("Used by 1 copy");
  await b("Undo").click();
  await expect(page.locator(".typeCount")).toHaveText("Shared by 2 copies");
  await expect(page.locator(".saved")).toHaveText("Saved");
  await page.reload();
  await b("Levels").click();
  await expect(b("2. Level 2")).toBeVisible();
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
  await expect(page.locator(".projectName")).toContainText("Cozy Cats copy");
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
  await expect(page.locator(".projectName")).toContainText("Cozy Cats copy");
});
