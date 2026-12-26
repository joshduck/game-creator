import { expect, type Page, test } from "@playwright/test";
import { pickSheet, writeScript } from "./code";

const options = (page: Page) => page.locator(".cm-tooltip-autocomplete li");
const suggest = (page: Page) => page.getByRole("button", { name: "Suggest", exact: true }).click();
const start = "def on_start(self):\n    ";

test("method suggestions and argument help follow the caret through nested calls", async ({
  page,
}, info) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Edit Code", exact: true }).click();
  await pickSheet(page, "Cat");
  await writeScript(page, start + "self.can_mov");
  await suggest(page);
  await expect(options(page).first()).toContainText("can_move_by(x, y)");
  await page.screenshot({ path: info.outputPath("function-suggestions.png") });
  await page.keyboard.press("Escape");
  await writeScript(page, start + "self.can_move_by");
  await page.keyboard.type("(");
  const hint = page.locator(".argumentHint");
  const active = hint.locator("mark");
  await expect(active).toHaveText("x");
  await expect(hint).toContainText("Pixels across");
  await expect(hint).toContainText("self.can_move_by(2, 0)");
  await page.keyboard.insertText("random.randint(-2, ");
  await expect(active).toHaveText("b");
  await page.keyboard.insertText("2), ");
  await expect(active).toHaveText("y");
  await page.screenshot({ path: info.outputPath("active-argument.png") });
  await page.keyboard.insertText("0");
  await page.keyboard.press("ArrowRight");
  await expect(hint).toHaveCount(0);
  await page.keyboard.press("ArrowLeft");
  await expect(active).toHaveText("y");
  await writeScript(page, start + 'log("a, b", ');
  await expect(active).toHaveText("*values");
  await writeScript(page, start + "# self.can_move_by(");
  await expect(hint).toHaveCount(0);
});

test("completing random and math adds imports once and runs the generated code", async ({
  page,
  isMobile,
}, info) => {
  await page.goto("/");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await b("Edit Code").click();
  const script = page.locator(".cm-content");
  const choose = async (text: string) => {
    await suggest(page);
    const row = options(page).filter({ hasText: text }).first();
    if (isMobile) await row.tap();
    else await row.click();
  };
  await writeScript(page, start + "roll = random.ran");
  await choose("randint(a, b)");
  await expect(script).toContainText("import random");
  await expect(script).toContainText("roll = random.randint(1, 6)");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(script).not.toContainText("import random");
  await expect(script).toContainText("roll = random.ran");
  await page.keyboard.press("ControlOrMeta+y");
  await expect(script).toContainText("roll = random.randint(1, 6)");
  await page.keyboard.insertText("\n    roll = random.ran");
  await choose("randint(a, b)");
  await expect(script.locator(".cm-line").filter({ hasText: "import random" })).toHaveCount(1);
  await expect(script.locator(".cm-line").filter({ hasText: "random.randint(1, 6)" })).toHaveCount(
    2,
  );
  await page.keyboard.insertText("\n    size = sqr");
  await choose("math.sqrt(x)");
  await expect(script).toContainText("size = math.sqrt(25)");
  await page.keyboard.insertText(
    '\n    if size == 5 and 1 <= roll <= 6:\n        show_message("Worked")',
  );
  await expect(script).toContainText("import math");
  await page.screenshot({ path: info.outputPath("auto-import.png") });
  await b("Play level").click();
  await expect(page.locator(".gameMessage")).toHaveText("Worked", { timeout: 10000 });
  await b("Stop").click();
  await writeScript(page, "import random as dice\n" + start + "number = dice.ran");
  await choose("randint(a, b)");
  await expect(script).toContainText("dice.randint(1, 6)");
  await expect(script.locator(".cm-line").filter({ hasText: "import random" })).toHaveCount(1);
});

test("module picker, direct imports and keyword hints keep the right scope", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Edit Code", exact: true }).click();
  await writeScript(page, start + "n = rand");
  await suggest(page);
  await options(page).filter({ hasText: "Pick numbers or items by chance." }).click();
  await expect(options(page).filter({ hasText: "randint(a, b)" })).toBeVisible();
  await page.keyboard.press("Escape");
  await writeScript(page, "from random import randint as dice\n" + start + "n = dic");
  await suggest(page);
  await options(page).filter({ hasText: "dice(a, b)" }).click();
  await expect(page.locator(".cm-content")).toContainText("n = dice(1, 6)");
  await expect(page.locator(".cm-line").filter({ hasText: /^import random$/ })).toHaveCount(0);
  await writeScript(page, start + "player.can_move_by(y=");
  await expect(page.locator(".argumentHint mark")).toHaveText("y");
  await writeScript(page, start + 'random = level.create("Star", 20, 20)\n    random.');
  await suggest(page);
  await expect(page.locator(".cm-tooltip-autocomplete")).toContainText("points");
  await expect(page.locator(".cm-tooltip-autocomplete")).not.toContainText("randint");
});

test("wrong calls point out what to fix before Play, without running the script", async ({
  page,
}, info) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Edit Code", exact: true }).click();
  await pickSheet(page, "Cat");
  const warning = page.locator(".sheetFeedback .note");
  for (const [call, reason] of [
    ["self.can_move_by(4)", "value for y"],
    ["self.pause_animation(1)", "takes no arguments"],
    ["self.go_to_frame(0)", "start at 1"],
    ["self.go_to_frame(9999)", "Edit Pixels"],
    ['self.can_move_by("2", 4)', "x needs a number"],
    ['level.create("Star", x=20, height=40)', "no parameter named “height”"],
    ["self.move_to(3, x=4)", "already gave a value for x"],
    ["random.randint(3)", "value for b"],
    ["helper(1)", "value for other"],
  ] as const) {
    await writeScript(
      page,
      "import random\ndef helper(one, other, extra=4):\n    pass\n" + start + call,
    );
    await expect(warning).toContainText(reason);
    await expect(warning).toContainText("line 5");
    if (call === "self.can_move_by(4)") {
      await expect(warning).toContainText("can_move_by(x, y)");
      await page.screenshot({ path: info.outputPath("parameter-warning.png") });
    }
  }
  await writeScript(page, start + "self.move_to(2)\n    self.flip(1)");
  await expect(page.locator(".cm-lintRange-warning")).toHaveCount(2);
  await expect(warning).toContainText("self.flip");
  await page.keyboard.press("ArrowUp");
  await expect(warning).toContainText("self.move_to");
  await warning.click();
  await expect(page.locator(".cm-activeLine")).toContainText("self.move_to(2)");
  await writeScript(
    page,
    `import random
def helper(one, other, extra=4):
    return one + other
def on_start(self):
    self.flash()
    self.can_move_by(y=0, x=random.randint(1, 6))
    self.move_towards(player)
    helper(self.x, other=10)
    log("Hi", 1, 2)
    broadcast_message("hi", 2)
    self.move_by(*coords)
    log("self.go_to_frame(0)")`,
  );
  await expect(warning).toHaveCount(0);
  await expect(page.locator(".cm-lintRange-warning")).toHaveCount(0);
});
