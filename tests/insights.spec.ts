import { expect, type Page, test } from "@playwright/test";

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
  await page.goto("/?starter=outpost");
  await tap("Python");
  await replace("def on_start():\n    play_sound");
  await page.keyboard.type('("ju');
  await choose("jump");
  await expect(script).toContainText('play_sound("jump")');
  await replace("def on_start():\n    level.spawn('Pow");
  await choose("Power Cell");
  await expect(script).toContainText("level.spawn('Power Cell', 120, 80)");
  await replace('def on_start():\n    level.spawn("No such object", 23, 45)');
  await page.locator(".note").filter({ hasText: "Unknown object" }).click();
  await page.getByLabel("Choose object").selectOption("Security Bot");
  await expect(script).toContainText('level.spawn("Security Bot", 23, 45)');
  await expect(page.locator(".note")).toHaveCount(0);
  await replace('def on_start():\n    level.spawn("Star", ');
  await expect(page.locator(".choiceBar")).toHaveCount(0);
  await replace('# self.add_behavior("Hazard")');
  await expect(page.locator(".note")).toHaveCount(0);
});
test("removed behaviour calls point back to settings and cannot change new games", async ({
  page,
  isMobile,
}) => {
  const { tap, replace } = useStudio(page, isMobile);
  await page.goto("/?starter=outpost");
  await tap("Power Cell");
  await tap("Python");
  await replace('def on_start():\n    self.add_behavior("Patrol")');
  await expect(page.locator(".note")).toContainText("Edit behaviours");
  await expect(page.getByLabel("Choose behavior")).toHaveCount(0);
  await tap("Run");
  await expect(page.locator(".overlay h2")).toContainText("Edit behaviours");
  await tap("Stop");
  await tap("Edit behaviours");
  await expect(page.getByRole("button", { name: "Remove Patrol" })).toHaveCount(0);
});
test("changing Patrol values does not rewrite an object script", async ({ page, isMobile }) => {
  const { tap, script, replace } = useStudio(page, isMobile);
  await page.goto("/?starter=outpost");
  await tap("Security Bot");
  await tap("Python");
  const text = 'def on_tap():\n    log("Still here", self.speed)';
  await replace(text);
  await tap("Edit behaviours");
  const parts = page.locator(".parts");
  await expect(parts).toContainText("Hazard");
  const speed = parts.getByLabel("speed", { exact: true });
  await speed.fill("53");
  await speed.press("Enter");
  await tap("Undo");
  await expect(speed).toHaveValue("26");
  await tap("Redo");
  await expect(speed).toHaveValue("53");
  await tap("Open Python");
  await expect(script).toContainText("Still here");
  await expect(script).not.toContainText("53");
  await expect(script).not.toContainText("_behavior");
});
test("discover active custom events, jump to one and avoid duplicate handlers", async ({
  page,
  isMobile,
}) => {
  const { script, tap, replace } = useStudio(page, isMobile);
  await page.goto("/?starter=signals");
  await tap("Python");
  const handlers = page.locator(".written");
  await expect(handlers).toHaveCount(3);
  await expect(page.locator(".reference")).toContainText("on_answer(letter)");
  await handlers.filter({ hasText: "on_answer" }).click();
  await expect(page.locator(".cm-activeLine")).toContainText("on_answer");
  await page.getByLabel("Add event").selectOption("key_press");
  await expect(page.locator(".cm-activeLine")).toContainText("on_key_press");
  await expect(handlers).toHaveCount(3);
  await replace(
    '# def on_tap():\ndef on_start():\n    log("def on_missing():")\n\ndef on_start():\n    pass',
  );
  await expect(handlers).toHaveCount(2);
  await expect(page.locator(".note")).toContainText("Two functions named on_start");
  await replace("def on_second(mistake):\n    pass");
  await expect(page.locator(".note")).toContainText("Try on_second()");
  await expect(script).toContainText("mistake");
});

test("keys, level names and comparison strings keep surrounding Python intact", async ({
  page,
  isMobile,
}) => {
  const { script, tap, replace } = useStudio(page, isMobile);
  await page.goto("/");
  await tap("Python");
  await replace('def on_key_press(key):\n    if key == "');
  await page.getByLabel("Choose key").selectOption("extra");
  await expect(script).toContainText('if key == "extra"');
  await replace('def on_collect(other):\n    if other.name == "');
  await page.getByLabel("Choose object").selectOption("Bunny");
  await expect(script).toContainText('other.name == "Bunny"');
  await replace('def on_start():\n    game.load_level("');
  const levels = page.getByLabel("Choose level", { exact: true });
  await expect(levels).toContainText("Sunny Meadow");
  await levels.selectOption("Sunset Grove");
  await expect(script).toContainText('game.load_level("Sunset Grove")');
  await tap("Run");
  await expect(page.locator(".playerBar strong")).toContainText("Sunset Grove", { timeout: 9000 });
});
test("message choices follow the receiver and timer callbacks take no arguments", async ({
  page,
  isMobile,
}) => {
  const { tap, replace, script } = useStudio(page, isMobile);
  await page.goto("/?starter=signals");
  await tap("Python");
  await replace('def on_start():\n    level.broadcast("');
  const msg = page.getByLabel("Choose message");
  await expect(msg).toContainText("pattern");
  await expect(msg).toContainText("status");
  await msg.selectOption("pattern");
  await expect(script).toContainText('level.broadcast("pattern")');
  await replace(
    "def on_ping():\n    pass\n\ndef on_answer(x):\n    pass\n\ndef on_start():\n    self.after(2, '",
  );
  const timer = page.getByLabel("Choose timer");
  await expect(timer).toContainText("ping");
  await expect(timer).not.toContainText("answer");
  await timer.selectOption("ping");
  await expect(script).toContainText("self.after(2, 'ping')");
});
test("a disabled collision links back to the visual contact setting", async ({
  page,
  isMobile,
}) => {
  const { tap, replace } = useStudio(page, isMobile);
  await page.goto("/");
  await tap("Spring");
  await page.getByLabel("On contact").selectOption("Ignore");
  await tap("Python");
  await replace("def on_collision(other):\n    log(other.name)");
  await expect(page.locator(".note")).toContainText("Edit behaviours");
  await tap("Edit behaviours");
  await page.getByLabel("On contact").selectOption("Auto");
  await tap("Python");
  await expect(page.locator(".note")).toHaveCount(0);
});
test("opening a configured patrol and inserting sounds keeps its settings and trace", async ({
  page,
  isMobile,
}) => {
  const { tap, script, replace } = useStudio(page, isMobile);
  await page.goto("/?starter=outpost");
  await tap("Security Bot");
  await tap("Open Python");
  await replace('def on_start():\n    log("hello")');
  await tap("Show tools");
  const sound = page.locator(".reference .lesson").filter({ hasText: /^play_sound/ });
  for (const name of ["jump", "collect"]) {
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
  await page.getByLabel("Find an event").fill("walk back");
  await expect(log.locator("li")).toHaveCount(3);
  await expect(log.locator("li canvas")).toHaveCount(3);
  await expect(log).toContainText("speed 26, range 23");
});

test("insert a sound from Tools by touch, change it, then work in a short viewport", async ({
  page,
  isMobile,
}) => {
  const { tap, script, choose, replace } = useStudio(page, isMobile);
  await page.goto("/?starter=outpost");
  await tap("Python");
  await tap("Show tools");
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
  await replace("def on_start():\n    level.spa");
  await choose("spawn");
  await expect(page.getByLabel("Choose object")).toBeInViewport();
  await page.getByLabel("Choose object").selectOption("Power Cell");
  await expect(script).toContainText('level.spawn("Power Cell", 120, 80)');
  await expect(page.locator(".codeKeys")).toBeInViewport({ ratio: 0.95 });
  await expect(page.locator(".source")).toBeInViewport({ ratio: 0.95 });
});
