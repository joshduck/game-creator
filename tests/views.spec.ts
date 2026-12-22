import { expect, test } from "@playwright/test";

test("four workspaces preserve the object, drawing and script across switches", async ({
  page,
  isMobile,
}) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  const choose = (name: string) => (isMobile ? b(name).tap() : b(name).click());
  await page.goto("/?starter=outpost");
  await expect(page.locator(".viewTabs button")).toHaveCount(4);
  await choose("Power Cell");
  await choose("Pixels");
  await expect(page.getByLabel("Artwork name")).toHaveValue("Power Cell");
  await choose("Copy frame");
  await choose("Python");
  await expect(page.getByLabel("Script owner")).toHaveValue("PowerCell");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const script = page.locator(".cm-content");
  await script.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText("def on_collision(other):\n    game.cells += 10");
  await choose("Log");
  await expect(page.locator(".emptyLog")).toContainText("Play");
  await choose("Pixels");
  await expect(page.getByText("Frame 3 / 3")).toBeVisible();
  await choose("Save artwork");
  await expect(b("Power Cell")).toHaveAttribute("aria-pressed", "true");
  await choose("Python");
  await expect(script).toContainText("game.cells += 10");
  await choose("Run");
  await expect(page.locator(".hud")).toContainText("⚡ 0");
  await page.keyboard.down("ArrowRight");
  await expect(page.locator(".hud")).toContainText("⚡ 10");
  await page.keyboard.up("ArrowRight");
  await choose("What happened?");
  await choose("Stop & open log");
  await expect(page.locator(".runLog")).toContainText("cells → 10");
  await page.getByLabel("Find an event").fill("collision");
  await expect(page.locator(".runLog ol")).toContainText("Power Cell");
  await expect(page.locator(".runLog ol")).not.toContainText("key_press");
  await choose("Canvas");
  await expect(page.locator(".viewTabs button")).toHaveCount(4);
});

test("after stopping, the log can reopen a failed line and clears on a new project", async ({
  page,
}) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/?starter=signals");
  await b("Python").click();
  await page.locator(".cm-content").click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText("def on_start():\n    missing()");
  await b("Run").click();
  await expect(b("Fix line 2")).toBeVisible();
  await b("Stop").click();
  await b("Log").click();
  await expect(page.locator(".logFault")).toContainText("NameError");
  await b("Open Signal Shift · line 2").click();
  await expect(page.locator(".codeTools")).toContainText("line 2");
  await b("Files").click();
  await b("Blank game").click();
  await b("Log").click();
  await expect(page.locator(".emptyLog")).toBeVisible();
});
