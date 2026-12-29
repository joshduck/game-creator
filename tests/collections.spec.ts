import { expect, type Page, test } from "@playwright/test";
import { pickSheet, writeScript } from "./code";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
async function add(page: Page, name: string, kind: string, text: string) {
  await button(page, "Add property").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Property name").fill(name);
  await dialog.getByLabel("Property type").selectOption(kind);
  const value = dialog.getByLabel("Starting value");
  if (kind === "reference") await value.selectOption({ label: text });
  else await value.fill(text);
  await button(page, "Create property").click();
}
test("independent inventories, puzzle state, undo, reload and replay", async ({ page }, info) => {
  await page.goto("/");
  await add(page, "puzzle", "dictionary", '{"digits":[1,2]}');
  await button(page, "Edit Code").click();
  await pickSheet(page, "Star");
  await add(page, "bag", "list", '["key"]');
  const bag = page.locator(".propertySchema").filter({ hasText: "Bag" });
  await expect(bag).toContainText("List");
  await button(page, "Undo").click();
  await expect(bag).toHaveCount(0);
  await button(page, "Redo").click();
  await expect(page.locator(".gameTitle small")).toHaveText("Saved in this browser");
  await page.reload();
  await button(page, "Edit Code").click();
  await writeScript(
    page,
    `def on_start(self):
    self.code = [1, 2, 3]
    self.puzzle["digits"].append(3)
    stars = level.get_objects("Star")
    stars[0].bag.append("gem")
    assert stars[1].bag == ["key"]
    self.start_timer("check", 0.2)

def on_timer(self, timer):
    assert level.get_objects("Star")[0].bag == ["key", "gem"]
    assert self.puzzle["digits"] == self.code
    self.puzzle["solved"] = True
    show_message("Unlocked")`,
  );
  await button(page, "Play level").click();
  await expect(page.locator(".gameMessage")).toHaveText("Unlocked", { timeout: 10000 });
  await button(page, "Stop").click();
  await button(page, "Replay").click();
  await page
    .locator(".eventRow")
    .filter({ hasText: "set puzzle" })
    .filter({ hasText: "solved" })
    .first()
    .click();
  const props = page.getByLabel("Recorded properties");
  await expect(props).toContainText("solved");
  await page.screenshot({ path: info.outputPath("inventory.png") });
  await page.getByLabel("Replay time").press("Home");
  await expect(props).not.toContainText("solved");
});
test("an explicit link reaches scenery and becomes None after removal", async ({ page }) => {
  await page.goto("/");
  await add(page, "tree", "reference", "Pine 1");
  await button(page, "Edit Code").click();
  await writeScript(
    page,
    `def on_start(self):
    assert self.tree.instance_name == "Pine 1"
    self.tree.rotation = 90
    self.tree.destroy()
    assert self.tree is None
    show_message("Gone")`,
  );
  await button(page, "Play level").click();
  await expect(page.locator(".gameMessage")).toHaveText("Gone", { timeout: 10000 });
});

test("list, text and dictionary methods suggest matching calls and arguments", async ({ page }) => {
  await page.goto("/");
  await add(page, "bag", "list", "[]");
  await button(page, "Edit Code").click();
  for (const [body, method] of [
    ["self.bag.ap", "append(item)"],
    ["animals = level.get_objects()\n    animals.ap", "append(item)"],
    ["items = {}\n    items.ge", "get(key, default=None)"],
    ['code = "abc"\n    code.upp', "upper()"],
    ["enu", "enumerate("],
  ] as const) {
    await writeScript(page, "def on_start(self):\n    " + body);
    await button(page, "Suggest").click();
    await expect(page.locator(".cm-tooltip-autocomplete")).toContainText(method);
    await page.keyboard.press("Escape");
  }
  await writeScript(page, "def on_start(self):\n    self.bag.append(");
  await expect(page.locator(".argumentHint mark")).toHaveText("item");
  await writeScript(page, "def on_start(self):\n    self.bag.append()");
  await expect(page.locator(".note")).toContainText("item");
});

test("game inventory travels to the next level, local links do not", async ({ page }) => {
  await page.goto("/");
  await add(page, "tree", "reference", "Pine 1");
  await button(page, "Edit Code").click();
  await writeScript(
    page,
    `def on_start(self):
    self.inventory = {"keys": ["blue"]}
    self.inventory["keys"].append("green")
    game.next_level()

def on_update(self):
    if level.name == "Sunset Grove":
        assert self.tree is None
        assert self.inventory["keys"] == ["blue", "green"]
        show_message("Two keys")`,
  );
  await button(page, "Play level").click();
  await expect(page.locator(".gameMessage")).toHaveText("Two keys", { timeout: 10000 });
});

test("duplicating a level links its copy to its own door", async ({ page }) => {
  await page.goto("/");
  await button(page, "Open level Sunny Meadow").click();
  await add(page, "door", "reference", "Door 1");
  await button(page, "Duplicate Level").click();
  await button(page, "Edit Code").click();
  await writeScript(
    page,
    `def on_start(self):
    assert self.door is level.get_object("Door 1")
    assert self.door is not None
    show_message("Linked")`,
  );
  await button(page, "Play level").click();
  await expect(page.locator(".gameMessage")).toHaveText("Linked", { timeout: 10000 });
});
