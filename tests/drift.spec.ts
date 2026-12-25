import { expect, test } from "@playwright/test";
import { writeScript } from "./code";

test("Star Sweep fires on Z, drops rocks, wraps the satellite and catches a star", async ({
  page,
  isMobile,
}) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  const tap = (name: string) => (isMobile ? b(name).tap() : b(name).click());
  await page.goto("/");
  await tap("Files");
  await tap("Star Sweep");
  await tap("Play level");
  await tap("action");
  await expect(page.locator(".hud")).toContainText("★ 1", { timeout: 10000 });
  await tap("What happened?");
  const history = page.locator(".historyPanel ol");
  await expect(history).toContainText("Satellite 1 wrapped around");
  await expect(history).toContainText("Spark 1 appeared");
  await expect(history).toContainText("Asteroid 2 appeared");
  await expect(history).toContainText("Star 1 ran its collision code with Shuttle 1");
  await tap("Stop");
  await tap("Replay");
  await expect(page.locator(".replayEvents")).toContainText('called every(1.5, "drop")');
});

test("a stopped drifter changes direction in on_edge and replays its velocity", async ({
  page,
}) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/?starter=outpost");
  await b("Object").click();
  await b("Add Security Bot").click();
  await b("Done").click();
  await b("Edit Code").click();
  await b("When the game runs").click();
  await b("Drift").click();
  await expect(b("When the player touches me")).toContainText("Hazard");
  await page.getByLabel("At the edge").selectOption("Stop");
  const field = page.getByLabel("Right (speed_x)", { exact: true });
  await field.fill("-220");
  await field.press("Enter");
  await expect(page.locator(".gameTitle small")).toHaveText("Saved on device");
  await page.reload();
  await b("Object").click();
  await b("Add Security Bot").click();
  await b("Done").click();
  await b("Edit Code").click();
  await expect(page.getByLabel("At the edge")).toHaveValue("Stop");
  await expect(field).toHaveValue("-220");
  await page.keyboard.press("ControlOrMeta+Shift+f");
  await page.getByLabel("Search methods").fill("set_velocity");
  await expect(page.locator(".lesson").first()).toContainText("From Drift");
  await page.keyboard.press("Escape");
  await writeScript(
    page,
    `def on_edge(self, side):
    if side == "left" and self.vx == 0:
        self.set_velocity(63, 0)
        show_message("Turning!")`,
  );
  await b("Play level").click();
  await expect(page.locator(".gameMessage")).toHaveText("Turning!", { timeout: 10000 });
  await b("Stop").click();
  await b("Replay").click();
  await page
    .locator(".replayEvents button")
    .filter({ hasText: "called set_velocity(63, 0)" })
    .first()
    .click();
  const props = page.getByLabel("Recorded properties");
  await expect(props).toContainText("vx63");
  await page.getByLabel("Replay time").press("ArrowLeft");
  await expect(props).toContainText("vx-220");
});

test("timer choices filter arguments, repeat once per name, cancel and explain missing code", async ({
  page,
}) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/?starter=sweep");
  await b("Open level Catch 3 stars · Z blasts rocks").click();
  await b("Edit Code").click();
  for (const call of ["every(1, ", "cancel_timer("]) {
    await writeScript(
      page,
      "def on_message(self, message, value):\n    if message == 'rain':\n        pass\n\ndef on_color(x):\n    pass\n\ndef on_start(self):\n    self." +
        call +
        '"',
    );
    const timer = page.getByLabel("Choose timer");
    await expect(timer).toContainText("rain");
    await expect(timer).not.toContainText("color");
    await timer.selectOption("rain");
  }
  await writeScript(
    page,
    `def on_start(self):
    self.every(0.1, "pulse")
    self.every(0.1, "pulse")
    self.after(0.6, "done")

def on_message(self, message, value):
    if message == "pulse":
        game.shields += 1
        if game.shields == 5:
            self.cancel_timer("pulse")
    if message == "done":
        show_message(str(game.shields))`,
  );
  await b("Play level").click();
  await expect(page.locator(".gameMessage")).toHaveText("5");
  await b("Stop").click();
  await writeScript(page, 'def on_start(self):\n    self.every(0.1, "pulse")');
  await b("Play level").click();
  await expect(page.locator(".player")).toContainText("Add def on_message(self, message, value)");
});

test("a copy spawned on the right edge can choose its speed in on_start before it disappears", async ({
  page,
}) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/?starter=sweep");
  await b("Object").click();
  await b("Add Spark").click();
  await b("Done").click();
  await b("Edit Code").click();
  const field = page.getByLabel("Right (speed_x)", { exact: true });
  await field.fill("60");
  await field.press("Enter");
  await writeScript(
    page,
    `import random

def on_start(self):
    self.set_velocity(-random.randint(90, 110), 0)

def on_update(self):
    if self.x < 330:
        show_message("Moving left")
        self.destroy()`,
  );
  await b("Close editor").click();
  await b("Game properties").click();
  await b("Open level Catch 3 stars · Z blasts rocks").click();
  await b("Edit Code").click();
  await writeScript(
    page,
    `def on_start(self):
    self.every(0.5, "drop")

def on_message(self, message, value):
    level.create("Spark", 384, 180)`,
  );
  await b("Play level").click();
  await expect(page.locator(".gameMessage")).toHaveText("Moving left", { timeout: 10000 });
  await b("What happened?").click();
  await expect(page.locator(".historyPanel ol")).not.toContainText("disappeared at the right edge");
});
