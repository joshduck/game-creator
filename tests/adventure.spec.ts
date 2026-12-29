import { expect, test } from "@playwright/test";

import { writeScript } from "./code";

test("start screen opens the playable project and crossing the door loads another level", async ({
  page,
  isMobile,
}) => {
  await page.goto("/");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await b("Play game").click();
  const bar = page.locator(".playerBar strong");
  await expect(bar).toHaveText("Title screen");
  const canvas = page.locator(".view canvas");
  const box = await canvas.boundingBox();
  if (!box) throw Error("Game preview is missing");
  const position = { x: box.width / 2, y: (box.height * 125) / 216 };
  if (isMobile) await canvas.tap({ position });
  else await canvas.click({ position });
  await expect(bar).toHaveText("Sunny Meadow");
  await page.keyboard.down("ArrowRight");
  await expect(page.locator(".hud")).toContainText("★ 1");
  await expect(bar).toHaveText("Sunset Grove", { timeout: 10000 });
  await page.keyboard.up("ArrowRight");
  await b("Stop").click();
  await b("Play level").click();
  await expect(bar).toHaveText("Sunny Meadow");
  await expect(page.locator(".hud")).toContainText("★ 0");
  await expect(page.locator(".hud")).toContainText("Shields 3");
  await b("Stop").click();
  await expect(b("Undo")).toBeDisabled();
});

test("a custom level uses edited player properties", async ({ page }) => {
  await page.goto("/");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await b("Files").click();
  await b("Blank game").click();
  await b("Object").click();
  await b("Library").click();
  await b("Cat").click();
  await b("Add property").click();
  await page.getByLabel("Property name").fill("hearts");
  await page.getByLabel("Starting value").fill("3");
  await expect(page.getByLabel("Show during play")).toHaveCount(0);
  await b("Create property").click();
  await page.locator("[data-stage]").click({ position: { x: 50, y: 60 } });
  await b("Done").click();
  await b("Inspect Cat 1 in Level 1").click();
  await page.getByLabel("Hearts", { exact: true }).fill("8");
  await page.getByLabel("Hearts", { exact: true }).press("Enter");
  await b("Edit Type Code").click();
  await expect(page.locator(".cm-content")).toBeHidden();
  await writeScript(page, "def on_start(self):\n    show_message(str(self.hearts))");
  await b("Play level").click();
  await expect(page.locator(".gameMessage")).toHaveText("8");
  await expect(page.locator(".hud")).toBeEmpty();
  await b("Replay").click();
  await expect(page.locator(".player")).toHaveCount(0);
  await expect(page.getByLabel("Replay screen")).toBeVisible();
});
