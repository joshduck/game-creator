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
  await expect(page.locator(".ruleChip")).toHaveCount(0);
});
test("behavior choices distinguish contact effects, and a new behavior runs", async ({
  page,
  isMobile,
}) => {
  const { script, tap, replace, choose } = useStudio(page, isMobile);
  await page.goto("/?starter=outpost");
  await tap("Power Cell");
  await tap("Code");
  await replace('def on_collision(other):\n    self.run_behavior("Hazard", "');
  const menu = page.getByLabel("Choose behavior");
  await expect(menu).toContainText("Bounce");
  await expect(menu).not.toContainText("Patrol");
  await choose("Bounce");
  await expect(script).toContainText('self.run_behavior("Hazard", "Bounce")');
  await replace("def on_start():\n    self.add_behavior(");
  await expect(menu).toContainText("Patrol");
  await menu.selectOption("Patrol");
  await expect(script).toContainText('self.add_behavior("Patrol")');
  await tap("Run");
  await expect(page.locator(".hud")).toBeVisible();
  await page.waitForTimeout(900);
  await tap("Stop");
  await tap("Log");
  await expect(page.locator(".runLog")).toContainText("Power Cell 1 added behaviour Patrol");
});
test("changing numeric Python settings in the inspector preserves comments and expressions", async ({
  page,
  isMobile,
}) => {
  const { script, tap, replace } = useStudio(page, isMobile);
  await page.goto("/?starter=outpost");
  await tap("Security Bot");
  const parts = page.locator(".scriptParts");
  await expect(parts).toContainText("Adds Hazard");
  await parts.getByLabel("speed").fill("53");
  await parts.getByLabel("speed").press("Enter");
  await parts.getByRole("button").filter({ hasText: "Patrol" }).click();
  await expect(script).toContainText("speed=53, range=23");
  await expect(page.locator(".codeTools")).toContainText("line 2");
  await replace(
    '# self.add_behavior("Hazard")\ndef on_start():\n    self.add_behavior("Patrol", speed=20+5, range=30) # walk\n\ndef on_tap():\n    if self.has_behavior("Patrol"):\n        self.remove_behavior("Patrol")',
  );
  await tap("Canvas");
  await expect(parts.getByLabel("speed")).toHaveCount(0);
  await expect(parts).not.toContainText("Hazard");
  await expect(parts).toContainText("May remove Patrol");
  await parts.getByLabel("range").fill("65");
  await parts.getByLabel("range").press("Enter");
  await tap("Python");
  await expect(script).toContainText("speed=20+5, range=65) # walk");
  await tap("Undo");
  await expect(script).toContainText("range=30) # walk");
  await tap("Redo");
  await expect(script).toContainText("range=65) # walk");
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
test("the collision warning explains a duplicate and switches to one reaction", async ({
  page,
  isMobile,
}) => {
  const { tap, replace } = useStudio(page, isMobile);
  await page.goto("/");
  await tap("Spring");
  await tap("Code");
  await replace(
    'def on_collision(other):\n    if other is player:\n        self.run_behavior("Bounce")',
  );
  await expect(page.locator(".note")).toContainText("Bounce can run twice");
  await tap("Use Python only");
  await expect(page.locator(".note")).toHaveCount(0);
  await tap("Canvas");
  await tap("Object events");
  await expect(page.getByLabel("On contact")).toHaveValue("Script");
});

test("following a behavior link and inserting two sounds keeps all three statements", async ({
  page,
  isMobile,
}) => {
  const { tap, script } = useStudio(page, isMobile);
  await page.goto("/?starter=outpost");
  await tap("Security Bot");
  const patrol = page.locator(".scriptParts").getByRole("button").filter({ hasText: "Patrol" });
  if (isMobile) await patrol.tap();
  else await patrol.click();
  await expect(page.locator(".cm-activeLine")).toContainText("Patrol");
  await tap("Show tools");
  const sound = page.locator(".reference .lesson").filter({ hasText: /^play_sound/ });
  for (const name of ["jump", "collect"]) {
    if (isMobile) await sound.tap();
    else await sound.click();
    await page.getByLabel("Choose sound").selectOption(name);
  }
  expect(await script.innerText()).toContain(
    '    self.add_behavior("Patrol", speed=26, range=23)\n    play_sound("jump")\n    play_sound("collect")\n    self.add_behavior("Hazard")',
  );
  await tap("Run");
  await expect(page.locator(".hud")).toContainText("HP 4");
  await page.keyboard.down("ArrowRight");
  await expect(page.locator(".hud")).toContainText("⚡ 1");
  await page.keyboard.up("ArrowRight");
  await tap("Stop");
  await tap("Log");
  const log = page.locator(".runLog");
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
