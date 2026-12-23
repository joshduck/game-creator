import { expect, test } from "@playwright/test";
import { writeScript } from "./code";

test("an enemy follows the player on foot or in the air and still triggers collision code", async ({
  page,
  isMobile,
}) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  const tap = (name: string) => (isMobile ? b(name).tap() : b(name).click());
  const point = async (x: number, y: number) => {
    const canvas = page.locator("[data-stage]");
    const rect = await canvas.boundingBox();
    if (!rect) throw Error("Missing level canvas");
    const position = { x: (rect.width * x) / 384, y: (rect.height * y) / 216 };
    if (isMobile) await canvas.tap({ position });
    else await canvas.click({ position });
  };
  await page.goto("/?classic=1");
  await tap("Files");
  await tap("Blank game");
  await tap("Add from library");
  await tap("Cat");
  await point(56, 120);
  await tap("Add grass floor");
  await tap("Add from library");
  await tap("Slime");
  await point(248, 124);
  await tap("Map");
  await tap("Create new");
  await page.getByLabel("Tile name").fill("Barrier");
  await tap("Fill");
  await page.getByLabel("Draw pixels").click();
  await tap("Save tile");
  await point(152, 168);
  await tap("Objects");
  await tap("Slime");
  const add = page.getByLabel("Add behavior");
  await add.selectOption("Walk towards player");
  await expect(b("Remove Hazard")).toBeVisible();
  await expect(b("Remove Patrol")).toHaveCount(0);
  const speed = page.getByLabel("speed", { exact: true });
  await speed.fill("180");
  await speed.press("Enter");
  await tap("Python");
  await writeScript(
    page,
    'def on_second(self):\n    if 160 < self.x < 186 and self.y == 176:\n        show_message("At the wall")\n\ndef on_collision(self, other):\n    if other is player:\n        show_message("Caught!")',
  );
  await page.getByLabel("Search methods").fill("speed");
  await expect(page.locator(".lesson").first()).toContainText("From Walk towards player");
  await page.keyboard.press("Escape");
  await tap("Run");
  await expect(page.locator(".gameMessage")).toHaveText("At the wall", { timeout: 9500 });
  await tap("Stop");
  await tap("Log");
  await expect(
    page.locator(".runLog li").filter({ hasText: "Slime 1 stopped at a wall" }),
  ).toHaveCount(1);
  await tap("Python");
  await add.selectOption("Fly towards player");
  await expect(b("Remove Hazard")).toBeVisible();
  await expect(b("Remove Stomp")).toBeVisible();
  await expect(speed).toHaveValue("180");
  await expect(page.locator(".saved")).toHaveText("Saved");
  await page.reload();
  await tap("Play");
  await expect(page.locator(".gameMessage")).toHaveText("Caught!", { timeout: 9500 });
  await tap("Stop");
  await tap("Log");
  await expect(page.locator(".runLog")).toContainText("Slime 1 added behaviour Fly towards player");
});
