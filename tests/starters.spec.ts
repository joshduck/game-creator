import { expect, type Page, test } from "@playwright/test";

function pilot(page: Page, isMobile: boolean) {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  const play = async (slug: string) => {
    await page.goto("/?starter=" + slug);
    await b("Play level").click();
    await expect(page.locator(".playerBar strong")).not.toHaveText("Starting…");
    await expect(page.locator(".player .view canvas")).toBeVisible();
  };
  const tap = async (x: number, y: number) => {
    const canvas = page.locator(".player .view canvas");
    const box = await canvas.boundingBox();
    if (!box) throw Error("Game not visible");
    const position = { x: (x * box.width) / 384, y: (y * box.height) / 216 };
    if (isMobile) await canvas.tap({ position });
    else await canvas.click({ position });
  };
  const history = async (text: string) => {
    await b("What happened?").click();
    await expect(page.locator(".historyPanel ol")).toContainText(text);
    await b("Continue").click();
  };
  return { b, play, tap, history };
}
test("solve the puzzle by touch after checking a locked square, duplicate and clear", async ({
  page,
  isMobile,
}) => {
  test.setTimeout(45000);
  const { play, tap, history } = pilot(page, isMobile);
  await play("sudoku");
  await expect(page.locator(".hud span")).toHaveCount(0);
  await tap(40, 48);
  await page.waitForTimeout(1000);
  await history("A locked clue");
  await tap(78, 48);
  await page.waitForTimeout(350);
  await history("Check row 1");
  for (let i = 0; i < 4; i++) await tap(78, 48);
  await page.waitForTimeout(350);
  await history("Looking good!");
  for (const [index, n] of [
    [1, 2],
    [3, 4],
    [4, 3],
    [6, 1],
    [9, 1],
    [11, 3],
    [12, 4],
    [14, 2],
  ] as const) {
    const col = index % 4,
      row = Math.floor(index / 4);
    for (let i = 0; i < n; i++)
      await tap(40 + col * 38 + (col > 1 ? 5 : 0), 48 + row * 38 + (row > 1 ? 5 : 0));
  }
  await expect(page.locator(".overlay h2")).toHaveText("Puzzle solved!");
});

test("a player-free screen accepts taps and keyboard events and resets mistakes", {
  tag: ["@stack"],
}, async ({ page, isMobile }) => {
  const { play, tap, history, b } = pilot(page, isMobile);
  await play("signals");
  await tap(244, 138);
  await page.waitForTimeout(1000);
  await history("Try again from A");
  await b("A").click();
  await tap(244, 138);
  await page.keyboard.press("x");
  await tap(140, 138);
  await b("B").click();
  await expect(page.locator(".overlay h2")).toHaveText("Signal sent!");
});

test("top-down crystal changes position and resets the clock", async ({ page, isMobile }) => {
  const { play, b } = pilot(page, isMobile);
  await play("relay");
  await expect(page.locator(".hud")).toContainText("◆ 0");
  await page.waitForTimeout(1700);
  await page.keyboard.down("ArrowRight");
  // The next crystal can land in the player's path between two HUD polls.
  // Check the first exact increment and clock reset in the recorded events.
  await expect(page.locator(".hud")).toContainText(/◆ [1-5]/, { timeout: 9000 });
  await page.keyboard.up("ArrowRight");
  await page.waitForTimeout(250);
  await b("What happened?").click();
  await page.getByText("See values and full log", { exact: true }).click();
  await expect(page.locator(".historyPanel pre")).toContainText(
    /set found = 1[\s\S]*on_message\("clock", 20\)/,
  );
});

test("outpost uses project counters, a configured bounce and a flying shot", async ({
  page,
  isMobile,
}) => {
  test.setTimeout(45000);
  const { play, b } = pilot(page, isMobile);
  await play("outpost");
  await expect(page.locator(".hud")).toContainText("HP 4");
  await b("A").click();
  await page.keyboard.down("ArrowRight");
  await expect(page.locator(".hud")).toContainText("⚡ 1", { timeout: 10000 });
  await expect(page.locator(".overlay h2")).toHaveText(/Dock reached/, { timeout: 25000 });
  await page.keyboard.up("ArrowRight");
  await page.getByText("See values and full log", { exact: true }).click();
  await expect(page.locator(".overlay pre")).toContainText("Bouncing Pad 1 used behaviour Bounce");
});
