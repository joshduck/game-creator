import { expect, type Page, test } from "@playwright/test";

function tools(page: Page, touch: boolean) {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const tap = (name: string) => (touch ? button(name).tap() : button(name).click());
  const panel = page.locator(".inspector");
  const field = (name: string) => panel.getByLabel(name, { exact: true });
  const fill = async (name: string, value: string) => {
    await field(name).fill(value);
    await field(name).press("Enter");
  };
  const stage = page.locator("[data-stage]");
  const hit = async (x: number, y: number) => {
    const rect = await stage.boundingBox();
    if (!rect) throw Error("No level canvas");
    const position = { x: (x * rect.width) / 384, y: (y * rect.height) / 216 };
    if (touch) await stage.tap({ position });
    else await stage.click({ position });
  };
  return { button, tap, panel, field, fill, stage, hit };
}

test("game and level panels edit independent properties and jump to their own Python", async ({
  page,
  isMobile,
}) => {
  const { button, tap, panel, field, stage } = tools(page, isMobile);
  await page.goto("/?classic=1&starter=outpost");
  await tap("Game");
  await expect(page.locator(".library")).toHaveCount(0);
  await expect(page.getByRole("navigation")).not.toContainText("Terrain");
  await expect(button("Map")).toBeVisible();
  const script = page.locator(".cm-content");
  for (const [title, scope, initial] of [
    ["Game", "Outpost Dash", "8"],
    ["Level", "Launch district", "3"],
  ] as const) {
    await expect(panel).toHaveAccessibleName(title + " settings");
    const canvas = await stage.boundingBox();
    const settings = await panel.boundingBox();
    if (!canvas || !settings) throw Error("Missing panel");
    expect(settings.x).toBeGreaterThanOrEqual(canvas.x + canvas.width);
    await tap("Add property");
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Property name").fill("stars");
    await dialog.getByLabel("Starting value").fill(initial);
    await expect(dialog.locator("p code")).toHaveText(title.toLowerCase() + ".stars");
    await tap("Create property");
    await expect(field("stars")).toHaveValue(initial);
    await tap("Open Python");
    await expect(page.locator(".scriptTitle")).toContainText(title + " · " + scope);
    await script.click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.insertText("# " + scope + "\n\ndef on_start(self):\n    log(self.stars)");
    await tap("Canvas");
    await expect(field("stars")).toHaveValue(initial);
    await panel.getByRole("button", { name: /When I start.*Line 3/ }).click();
    await expect(page.locator(".cm-activeLine")).toContainText("on_start");
    await expect(script).toContainText("# " + scope);
    await tap("Canvas");
    if (title === "Game") await tap("Levels");
  }
  await tap("Game");
  await expect(field("stars")).toHaveValue("8");
  await tap("Levels");
  await expect(field("stars")).toHaveValue("3");
  await tap("Map");
  await expect(button("Grass")).toBeVisible();
  await expect(panel).toHaveAccessibleName("Tile settings");
});

test("a map tap and the sidebar select the same copy and Edit Type preserves that selection", async ({
  page,
  isMobile,
}) => {
  const { button, tap, panel, hit, field, fill } = tools(page, isMobile);
  await page.goto("/?classic=1&starter=outpost");
  await tap("Security Bot");
  await hit(284, 169);
  await expect(button("Security Bot 1")).toHaveAttribute("aria-pressed", "true");
  await expect(panel.locator("h2")).toHaveText("Security Bot 1");
  await expect(panel.locator(".typeLink")).toContainText("Shared by 3 copies");
  await expect(panel.getByRole("heading", { name: "Object Type" })).toBeVisible();
  await expect(panel).not.toContainText(/This copy|All \(/);
  await tap("Security Bot 2");
  await fill("X", "683");
  await tap("Edit Type");
  await expect(panel.locator("h2")).toHaveText("Security Bot");
  await expect(field("X")).toHaveCount(0);
  await expect(panel.locator(".parts")).toContainText("Patrol");
  await page.keyboard.press("Delete");
  await tap("Back to Security Bot 2");
  await expect(field("X")).toHaveValue("683");
  await tap("Vanguard");
  await tap("Vanguard 1");
  await expect(field("Player look")).toHaveCount(0);
  await expect(field("speed")).toHaveCount(0);
  await tap("Edit Type");
  await expect(field("Player look")).toBeVisible();
  await fill("speed", "136");
  await tap("Back to Vanguard 1");
  await expect(field("speed")).toHaveCount(0);
  await tap("Edit Type");
  await expect(field("speed")).toHaveValue("136");
});
