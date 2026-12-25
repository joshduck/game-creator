import { expect, test } from "@playwright/test";
import { pickSheet, writeScript } from "./code";

test("the Patrol card and converted Python turn at the same ledge and wall", async ({ page }) => {
  test.setTimeout(50000);
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await b("Edit Code").click();
  await pickSheet(page, "Mushroom");
  await page.getByLabel("New behaviour").selectOption("Patrol");
  const speed = page.getByLabel("Speed", { exact: true });
  expect((await speed.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await speed.fill("60");
  await speed.press("Enter");
  const distance = page.getByLabel("Patrol distance");
  await distance.fill("200");
  await distance.press("Enter");
  await pickSheet(page);
  await writeScript(
    page,
    `def on_start(self):
    global high, low
    high = level.create("Mushroom", 120, 144)
    low = level.create("Mushroom", 350, 176)
    self.ledge = 0
    self.wall = 0

def on_update(self):
    if high.flipped and self.ledge == 0:
        self.ledge = round(high.x)
    if low.flipped and self.wall == 0:
        self.wall = round(low.x)
    if self.ledge and self.wall:
        show_message(str(self.ledge) + " " + str(self.wall))`,
  );
  async function turn() {
    await b("Play level").click();
    const message = page.locator(".gameMessage");
    await expect(message).toHaveText(/^1[34]\d 3[67]\d$/, { timeout: 12000 });
    const coords = await message.innerText();
    await b("Stop").click();
    return coords;
  }
  const before = await turn();
  if (!(await page.locator(".sheetOwner").isVisible())) await b("Edit Code").click();
  await pickSheet(page, "Mushroom");
  await b("Convert to Python").click();
  expect(await turn()).toEqual(before);
});
