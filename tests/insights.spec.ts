import { expect, type Page, test } from "@playwright/test";
import { addEvent } from "./code";

function useStudio(page: Page, isMobile: boolean) {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  const tap = async (name: string) => (isMobile ? b(name).tap() : b(name).click());
  const script = page.locator(".cm-content");
  const replace = async (text: string) => {
    await script.click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.insertText(text);
  };
  const choose = async (name: string) => {
    const option = page.locator(".cm-tooltip-autocomplete li").filter({ hasText: name }).first();
    if (isMobile) await option.tap();
    else await option.click();
  };
  return { script, tap, replace, choose };
}
test("complete strings while typing, including a partial name and an existing closing quote", async ({
  page,
  isMobile,
}) => {
  const { script, tap, replace, choose } = useStudio(page, isMobile);
  await page.goto("/?classic=1&starter=outpost");
  await tap("Game");
  await tap("Python");
  await replace("def on_start(self):\n    play_sound");
  await page.keyboard.type('("ju');
  await choose("jump");
  await expect(script).toContainText('play_sound("jump")');
  await replace("def on_start(self):\n    level.create('Pow");
  await choose("Power Cell");
  await expect(script).toContainText("level.create('Power Cell', 120, 80)");
  await replace('def on_start(self):\n    level.create("No such object", 23, 45)');
  await page.locator(".note").filter({ hasText: "Unknown object" }).click();
  await page.getByLabel("Choose object").selectOption("Security Bot");
  await expect(script).toContainText('level.create("Security Bot", 23, 45)');
  await expect(page.locator(".note")).toHaveCount(0);
  await replace('def on_start(self):\n    level.create("Star", ');
  await expect(page.locator(".choiceBar")).toHaveCount(0);
  await replace('# self.add_behavior("Hazard")');
  await expect(page.locator(".note")).toHaveCount(0);
});
test("removed behaviour calls point back to settings and cannot change new games", async ({
  page,
  isMobile,
}) => {
  const { tap, replace } = useStudio(page, isMobile);
  await page.goto("/?classic=1&starter=outpost");
  await tap("Power Cell");
  await tap("Python");
  await replace('def on_start(self):\n    self.add_behavior("Patrol")');
  await expect(page.locator(".note")).toContainText("Add behaviour");
  await expect(page.getByLabel("Choose behavior")).toHaveCount(0);
  await tap("Run");
  await expect(page.locator(".overlay h2")).toContainText("Add behaviour");
  await tap("Stop");
  await expect(page.getByRole("button", { name: "Remove Patrol" })).toHaveCount(0);
});
test("changing Patrol values does not rewrite an object script", async ({ page, isMobile }) => {
  const { tap, script, replace } = useStudio(page, isMobile);
  await page.goto("/?classic=1&starter=outpost");
  await tap("Security Bot");
  await tap("Python");
  const text = 'def on_tap(self):\n    log("Still here", self.speed)';
  await replace(text);
  const parts = page.locator(".parts");
  await expect(parts).toContainText("Hazard");
  const speed = parts.getByLabel("speed", { exact: true });
  await speed.fill("53");
  await speed.press("Enter");
  await tap("Undo");
  await expect(speed).toHaveValue("26");
  await tap("Redo");
  await expect(speed).toHaveValue("53");
  await expect(script).toContainText("Still here");
  await expect(script).not.toContainText("53");
  await expect(script).not.toContainText("_behavior");
});
test("jump to an existing key event and allow separate Start handlers", async ({
  page,
  isMobile,
}) => {
  const { script, tap, replace } = useStudio(page, isMobile);
  await page.goto("/?classic=1&starter=signals");
  await tap("Game");
  await tap("Python");
  const handlers = page.locator(".inspector .eventLink");
  await expect(handlers).toHaveCount(2);
  await expect(handlers.filter({ hasText: "on_message" })).toContainText(
    "on_message(self, message, value)",
  );
  await handlers.filter({ hasText: "on_message" }).click();
  await expect(page.locator(".cm-activeLine")).toContainText("on_message");
  await addEvent(page, "key_down");
  await expect(page.locator(".cm-activeLine")).toContainText("on_key_down");
  await expect(handlers).toHaveCount(2);
  await replace(
    '# def on_tap(self):\ndef on_start(self):\n    log("def on_missing():")\n\ndef on_start(self):\n    pass',
  );
  await expect(handlers).toHaveCount(2);
  await expect(page.locator(".note")).toHaveCount(0);
  await replace("def on_second(mistake):\n    pass");
  await expect(page.locator(".note")).toContainText("Try on_second(self)");
  await expect(script).toContainText("mistake");
});

test("keys, level names and comparison strings keep surrounding Python intact", async ({
  page,
  isMobile,
}) => {
  const { script, tap, replace } = useStudio(page, isMobile);
  await page.goto("/?classic=1");
  await tap("Game");
  await tap("Python");
  await replace('def on_key_press(self, key):\n    if key == "');
  await page.getByLabel("Choose key").selectOption("b");
  await expect(script).toContainText('if key == "b"');
  await replace('def on_collision(self, other):\n    if other.name == "');
  await page.getByLabel("Choose object").selectOption("Bunny");
  await expect(script).toContainText('other.name == "Bunny"');
  await replace('def on_start(self):\n    game.load_level("');
  const levels = page.getByLabel("Choose level", { exact: true });
  await expect(levels).toContainText("Sunny Meadow");
  await levels.selectOption("Sunset Grove");
  await expect(script).toContainText('game.load_level("Sunset Grove")');
  await tap("Run");
  await expect(page.locator(".playerBar strong")).toContainText("Sunset Grove", { timeout: 9000 });
});
test("message choices follow the receiver and timers use the same messages", async ({
  page,
  isMobile,
}) => {
  const { tap, replace, script } = useStudio(page, isMobile);
  await page.goto("/?classic=1&starter=signals");
  await tap("Game");
  await tap("Python");
  await replace('def on_start(self):\n    level.broadcast("');
  const msg = page.getByLabel("Choose message");
  await expect(msg).toContainText("pattern");
  await expect(msg).toContainText("status");
  await msg.selectOption("pattern");
  await expect(script).toContainText('level.broadcast("pattern")');
  await replace(
    "def on_message(self, message, value):\n    if message == 'ping':\n        pass\n\ndef on_answer(x):\n    pass\n\ndef on_start(self):\n    self.after(2, '",
  );
  const timer = page.getByLabel("Choose timer");
  await expect(timer).toContainText("ping");
  await expect(timer).not.toContainText("answer");
  await timer.selectOption("ping");
  await expect(script).toContainText("self.after(2, 'ping')");
});
test("collision code needs no separate contact setting", async ({ page, isMobile }) => {
  const { tap, replace } = useStudio(page, isMobile);
  await page.goto("/?classic=1");
  await tap("Spring");
  await expect(page.getByLabel("On contact")).toHaveCount(0);
  await tap("Python");
  await replace("def on_collision(self, other):\n    log(other.name)");
  await expect(page.locator(".note")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Remove Bounce" })).toBeVisible();
});
test("opening a configured patrol and inserting sounds keeps its settings and trace", async ({
  page,
  isMobile,
}) => {
  const { tap, script, replace } = useStudio(page, isMobile);
  await page.goto("/?classic=1&starter=outpost");
  await tap("Security Bot");
  await tap("Open Python");
  await replace('def on_start(self):\n    log("hello")');
  const sound = page.locator(".reference .lesson").filter({ hasText: /^play_sound/ });
  for (const name of ["jump", "collect"]) {
    await page.getByLabel("Search methods").click();
    if (isMobile) await sound.tap();
    else await sound.click();
    await page.getByLabel("Choose sound").selectOption(name);
  }
  expect(await script.innerText()).toContain(
    '    log("hello")\n    play_sound("jump")\n    play_sound("collect")',
  );
  await tap("Run");
  await expect(page.locator(".hud")).toContainText("HP 4");
  await page.keyboard.down("ArrowRight");
  await expect(page.locator(".hud")).toContainText("⚡ 1");
  await page.keyboard.up("ArrowRight");
  await tap("Stop");
  await tap("Log");
  const log = page.locator(".runLog");
  await expect(log).toContainText("Bouncing Pad 1 added behaviour Bounce");
  await expect(log).toContainText("Security Bot 1 added behaviour Patrol");
  await expect(log).toContainText("Security Bot 3 added behaviour Patrol");
  const patrols = log.locator(".eventGroup").filter({ hasText: "added behaviour Patrol" });
  await expect(patrols).toHaveCount(1);
  await expect(patrols.locator("summary")).toContainText("Behaviours at start");
  await patrols.locator("summary").click();
  const bots = patrols.locator(".eventRow").filter({ hasText: "added behaviour Patrol" });
  await expect(bots.locator("canvas")).toHaveCount(3);
  await expect(bots.first()).toBeVisible();
  await expect(log).toContainText("speed 26, range 23");
});

test("insert a sound from Tools by touch, change it, then work in a short viewport", async ({
  page,
  isMobile,
}) => {
  const { tap, script, choose, replace } = useStudio(page, isMobile);
  await page.goto("/?classic=1&starter=outpost");
  await tap("Game");
  await tap("Python");
  await page.getByLabel("Search methods").click();
  const tool = page.locator(".reference .lesson").filter({ hasText: /^play_sound/ });
  if (isMobile) await tool.tap();
  else await tool.click();
  const picker = page.getByLabel("Choose sound");
  await picker.selectOption("jump");
  await expect(script).toContainText('play_sound("jump")');
  await tap("Run");
  await expect(page.locator(".hud")).toContainText("HP 4");
  await tap("Stop");
  await page.setViewportSize({ width: 1024, height: 410 });
  await replace("def on_start(self):\n    level.cre");
  await choose("create");
  await expect(page.getByLabel("Choose object")).toBeInViewport();
  await page.getByLabel("Choose object").selectOption("Power Cell");
  await expect(script).toContainText('level.create("Power Cell", 120, 80)');
  await expect(page.locator(".codeKeys")).toBeInViewport({ ratio: 0.95 });
  await expect(page.locator(".source")).toBeInViewport({ ratio: 0.95 });
});
