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
  await tap("Object");
  await tap("Add Security Bot");
  await tap("Done");
  await tap("Edit Code");
  await writeScript(
    page,
    'def on_start(self):\n    self.after(0.6, "freeze")\n\ndef on_message(self, message, value):\n    self.speed = 7\n    self.pause_patrol()\n    for i in range(6):\n        log(i)\n    show_message("Frozen")',
  );
  await tap("Play level");
  await expect(page.locator(".gameMessage")).toHaveText("Frozen", { timeout: 9000 });
  await tap("Stop");
  await tap("Replay");
  await expect(props).toHaveCount(0);
  await expect(page.locator(".replayTransport button")).toHaveCount(1);
  await expect(page.getByLabel("Find an event")).toHaveCount(0);
  const row = event("Security Bot 2 paused Patrol");
  await row.click();
  await expect(stage).not.toHaveAttribute("data-camera-x", "0");
  await expect(row).toHaveAttribute("aria-current", "time");
  await expect(props.locator("h3")).toHaveText("Security Bot 2");
  await expect(props.locator(".justChanged")).toHaveText("speed7");
  await expect(page.locator(".eventFlag")).toHaveText("pause_patrol()");
  const frame = Number(await time.inputValue());
  const pulse = page.locator(".eventPulse");
  const style = await pulse.getAttribute("style");
  await page.waitForTimeout(160);
  expect(await pulse.getAttribute("style")).toEqual(style);
  await time.press("ArrowLeft");
  await expect(time).toHaveValue(String(frame - 1));
  await expect(props).toContainText("speed26");
  await time.press("ArrowRight");
  await expect(props).toContainText("speed7");
  const canvas = page.getByLabel("Replay screen");
  if (isMobile) await canvas.tap();
  else await canvas.click();
  await expect(props).toHaveCount(0);
  await expect(stage).toHaveAttribute("data-camera-x", "0");
  await time.press("Home");
  await expect(time).toHaveValue("0");
  const control = page.locator(".replayTransport button");
  await control.click();
  await expect(time).not.toHaveValue("0");
  await expect(control).toHaveText("Pause");
  await control.click();
  await expect(control).toHaveText("Play");
});

test("rewind a pickup, inspect the game and see the copy before it disappeared", async ({
  page,
}) => {
  const { button, props, event, time } = controls(page);
  await page.goto("/?starter=outpost");
  await button("Play level").click();
  await expect(page.locator(".hud")).toContainText("⚡ 0");
  await page.keyboard.down("ArrowRight");
  await expect(page.locator(".hud")).toContainText("⚡ 1", { timeout: 12000 });
  await page.keyboard.up("ArrowRight");
  await button("Stop").click();
  await button("Replay").click();
  const group = page.locator(".eventGroup").filter({ hasText: "set cells = 1" });
  await expect(group).toContainText("Power Cell 1 disappeared");
  await expect(group).toContainText("Power Cell ran its touch code with Vanguard 1");
  await expect(group.locator(".participant")).toHaveCount(2);
  await group.locator(".eventRow").filter({ hasText: "touched" }).click();
  await expect(props).toHaveCount(2);
  await expect(props.locator("h3")).toContainText(["Power Cell 1", "Vanguard 1"]);
  await group.locator(".participant").filter({ hasText: "Power Cell 1" }).click();
  await expect(props).toHaveCount(1);
  await event("Power Cell 1 disappeared").click();
  await expect(props).toContainText("Removed at");
  await time.press("ArrowLeft");
  await expect(props).not.toContainText("Removed at");
  await event("set cells = 1").click();
  await expect(props).toContainText("cells1");
  await time.press("Home");
  await expect(props).toContainText("cells0");
  await button("Close editor").click();
  await button("Game properties").click();
  await page.getByLabel("Name", { exact: true }).fill("Changed project");
  await page.getByLabel("Name", { exact: true }).press("Enter");
  await button("Replay").click();
  await event("set cells = 1").click();
  await expect(props.locator("h3")).toHaveText("Outpost Dash");
});

test("one timeline can rewind across level changes without running the game again", async ({
  page,
}) => {
  const { button, time } = controls(page);
  await page.goto("/");
  await button("Play game").click();
  const canvas = page.locator(".view canvas");
  await expect(page.locator(".playerBar strong")).toHaveText("Title screen");
  const box = await canvas.boundingBox();
  if (!box) throw Error("Missing game canvas");
  await canvas.click({ position: { x: box.width / 2, y: (box.height * 125) / 216 } });
  await expect(page.locator(".playerBar strong")).toHaveText("Sunny Meadow");
  await button("Stop").click();
  await button("Replay").click();
  await expect(page.locator(".replayTitle h2")).toHaveText("Sunny Meadow");
  await time.press("Home");
  await expect(page.locator(".replayTitle h2")).toHaveText("Title screen");
  await time.press("End");
  await expect(page.locator(".replayTitle h2")).toHaveText("Sunny Meadow");
});

test("two pickups in the same tick each keep their own touch, Collect and score", async ({
  page,
}, info) => {
  const { button } = controls(page);
  await page.goto("/");
  for (const n of [1, 2]) {
    if (n === 1) await button("Open level Sunny Meadow").click();
    else await button("Type: Star").click();
    await button("Inspect Star " + n + " in Sunny Meadow").click();
    for (const [axis, value] of [
      ["X", "48"],
      ["Y", "176"],
    ] as const) {
      const field = page.getByLabel(axis, { exact: true });
      await field.fill(value);
      await field.press("Enter");
    }
  }
  await button("Play level").click();
  await expect(page.locator(".hud")).toContainText("★ 2");
  await button("Stop").click();
  await button("Replay").click();
  const startup = page.locator(".replayEvents .startupEvents");
  await expect(startup).toHaveCount(1);
  const collect = startup
    .locator(".eventRow")
    .filter({ hasText: "Star 1 added behaviour Collect" });
  await expect(collect).toBeHidden();
  await startup.locator("summary").click();
  await expect(collect).toBeVisible();
  await collect.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath("startup.png") });
  await startup.locator("summary").click();
  for (const n of [1, 2]) {
    const group = page.locator(".eventGroup").filter({ hasText: "Cat 1 touched Star " + n });
    await expect(group.locator(".eventRow")).toContainText([
      "Cat 1 touched Star " + n,
      "Star " + n + " used behaviour Collect",
      "Cozy Cats set stars = " + n,
    ]);
    await expect(group.locator(".eventRow")).toHaveCount(3);
    await expect(group.locator("time")).toHaveText("0.0s");
  }
});

test("Python paints grid and exact pixel tiles during play and folds repeated logs", async ({
  page,
  isMobile,
}, info) => {
  const { button } = controls(page);
  const tap = (s: string) => (isMobile ? button(s).tap() : button(s).click());
  await page.goto("/?starter=room");
  await tap("Edit Code");
  await writeScript(
    page,
    `def on_start(self):
    level.draw_tile("Rock", 39, 23)
    level.draw_tile("Wood", 77, 33, snap_to_pixel=True)
    for i in range(12):
        log("Hello")`,
  );
  await tap("Play level");
  const sample = (selector: string, x: number, y: number) =>
    page
      .locator(selector)
      .evaluate(
        (c: HTMLCanvasElement, [x, y]) => [...c.getContext("2d")!.getImageData(x!, y!, 1, 1).data],
        [x, y],
      );
  await expect
    .poll(() => sample(".view canvas", 32, 16), { timeout: 8500 })
    .toEqual([201, 192, 193, 255]);
  await expect.poll(() => sample(".view canvas", 77, 33)).toEqual([255, 213, 132, 255]);
  await tap("What happened?");
  await expect(page.locator(".historyPanel ol")).toContainText("12 times");
  await tap("Stop");
  await tap("Replay");
  await expect(page.locator(".replayEvents")).toContainText("12 times");
  await expect.poll(() => sample(".replayStage canvas", 77, 33)).toEqual([255, 213, 132, 255]);
  await page.screenshot({ path: info.outputPath("draw-tile.png") });
});

test("rewinding restores the player before control was cleared", { tag: ["@stack"] }, async ({
  page,
}) => {
  const { button, stage, time } = controls(page);
  await page.goto("/");
  await button("Edit Code").click();
  await writeScript(
    page,
    `def on_update(self):
    if level.time > 0.25 and player:
        level.player = None
        show_message("No player")`,
  );
  await button("Play level").click();
  await expect(page.locator(".gameMessage")).toHaveText("No player", { timeout: 10000 });
  await button("Stop").click();
  await button("Replay").click();
  await time.press("Home");
  await expect(stage).toHaveAttribute("data-player", /.+/);
  await time.press("End");
  await expect(stage).not.toHaveAttribute("data-player", /.+/);
});
