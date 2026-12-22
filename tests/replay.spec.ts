import { expect, type Page, test } from "@playwright/test";
import { writeScript } from "./code";

function controls(page: Page) {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  return {
    button,
    time: page.getByLabel("Replay time"),
    props: page.getByLabel("Recorded properties"),
    stage: page.locator(".replayStage"),
    event: (text: string) => page.locator(".replayEvents button").filter({ hasText: text }),
  };
}

test("a copy, its camera, properties and call animation share a pause point", async ({
  page,
  isMobile,
}) => {
  const { button, time, props, stage, event } = controls(page);
  const tap = (name: string) => (isMobile ? button(name).tap() : button(name).click());
  await page.goto("/?starter=outpost");
  await tap("Security Bot");
  await tap("Python");
  await writeScript(
    page,
    'def on_start():\n    self.after(0.6, "freeze")\n\ndef on_freeze():\n    self.speed = 7\n    self.pause_patrol()\n    for i in range(6):\n        log(i)\n    game.show_message("Frozen")',
  );
  await tap("Run");
  await expect(page.locator(".gameMessage")).toHaveText("Frozen", { timeout: 9000 });
  await tap("Stop");
  await tap("Log");
  await tap("Security Bot 2");
  await expect(stage).not.toHaveAttribute("data-camera-x", "0");
  const row = event("Security Bot 2 paused Patrol");
  await row.click();
  await expect(row).toHaveAttribute("aria-current", "time");
  await expect(props.locator("h3")).toHaveText("Security Bot 2");
  await expect(props.locator(".justChanged")).toHaveText("speed7");
  await expect(page.locator(".eventFlag")).toHaveText("pause_patrol()");
  const frame = Number(await time.inputValue());
  const pulse = page.locator(".eventPulse");
  const style = await pulse.getAttribute("style");
  await page.waitForTimeout(160);
  expect(await pulse.getAttribute("style")).toEqual(style);
  await tap("Previous frame");
  await expect(time).toHaveValue(String(frame - 1));
  await expect(props).toContainText("speed26");
  await tap("Next frame");
  await expect(props).toContainText("speed7");
  await tap("Hide properties");
  await expect(props).toHaveCount(0);
  await tap("Show properties");
  await tap("Go to start");
  await expect(time).toHaveValue("0");
  await page.getByLabel("Replay speed").selectOption("0.25");
  await tap("Replay");
  await expect(time).not.toHaveValue("0");
  await tap("Pause");
  await tap("Game camera");
  await expect(stage).toHaveAttribute("data-camera-x", "0");
  const canvas = page.getByLabel("Replay screen");
  const box = await canvas.boundingBox();
  if (!box) throw Error("Missing replay");
  const position = { x: (box.width * 32) / 384, y: (box.height * 164) / 216 };
  if (isMobile) await canvas.tap({ position });
  else await canvas.click({ position });
  await expect(props.locator("h3")).toHaveText("Vanguard 1");
});

test("rewind a pickup, inspect the game and see the copy before it disappeared", async ({
  page,
}) => {
  const { button, props, event } = controls(page);
  await page.goto("/?starter=outpost");
  await button("Play").click();
  await expect(page.locator(".hud")).toContainText("⚡ 0");
  await page.keyboard.down("ArrowRight");
  await expect(page.locator(".hud")).toContainText("⚡ 1");
  await page.keyboard.up("ArrowRight");
  await button("Stop").click();
  await button("Log").click();
  await event("Power Cell 1 disappeared").click();
  await expect(props).toContainText("Removed at");
  await button("Before removal").click();
  await expect(props).not.toContainText("Removed at");
  await event("changed cells → 1").click();
  await expect(props).toContainText("cells1");
  await button("Go to start").click();
  await expect(props).toContainText("cells0");
  await button("Canvas").click();
  await button("Game").click();
  await page.getByLabel("Name", { exact: true }).fill("Changed project");
  await page.getByLabel("Name", { exact: true }).press("Enter");
  await button("Log").click();
  await event("changed cells → 1").click();
  await expect(props.locator("h3")).toHaveText("Outpost Dash");
});

test("one timeline can rewind across level changes without running the game again", async ({
  page,
}) => {
  const { button, time } = controls(page);
  await page.goto("/");
  await button("Play from start").click();
  const canvas = page.locator(".view canvas");
  await expect(page.locator(".playerBar strong")).toHaveText("Title screen");
  const box = await canvas.boundingBox();
  if (!box) throw Error("Missing game canvas");
  await canvas.click({ position: { x: box.width / 2, y: (box.height * 125) / 216 } });
  await expect(page.locator(".playerBar strong")).toHaveText("Sunny Meadow");
  await button("Stop").click();
  await button("Log").click();
  await expect(page.locator(".replayTitle h2")).toHaveText("Sunny Meadow");
  await time.press("Home");
  await expect(page.locator(".replayTitle h2")).toHaveText("Title screen");
  await time.press("End");
  await expect(page.locator(".replayTitle h2")).toHaveText("Sunny Meadow");
});
