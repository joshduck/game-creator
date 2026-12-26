import { expect, test } from "@playwright/test";

test("one workspace follows object types and copies without losing the left menus", async ({
  page,
  isMobile,
}) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  const tap = (name: string) => (isMobile ? b(name).tap() : b(name).click());
  await page.goto("/?classic=1&starter=outpost");
  const nav = page.getByRole("navigation");
  await expect(nav).not.toContainText(/Events|Guide/);
  await expect(b("In game")).toHaveCount(0);
  await expect(page.locator(".library")).not.toContainText(/Object types|Copies here/);
  await expect(b("Wizard")).toHaveCount(0);
  await tap("Add from library");
  await expect(page.getByRole("dialog")).toBeVisible();
  await tap("Wizard");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(b("Wizard")).toBeVisible();
  await tap("Security Bot");
  for (const name of ["Pixels", "Python"]) {
    await tap(name);
    await expect(nav).toBeVisible();
    await expect(b("Security Bot")).toBeVisible();
    await expect(page.locator("[data-stage]")).not.toBeVisible();
  }
  await expect(page.locator(".inspector .parts")).toContainText("Patrol");
  await tap("Security Bot 2");
  await expect(page.locator(".codeBar")).toContainText("Security Bot 2");
  await tap("Power Cell");
  await expect(page.locator(".cm-content")).toContainText("on_touch");
  await expect(page.locator(".cm-content")).not.toContainText("Patrol");
  await tap("Vanguard");
  await tap("Add event");
  await expect(page.locator(".reference")).not.toContainText(/on_bonus|on_hurt|on_collect/);
  await tap("Game");
  await expect(page.locator(".scriptTitle")).toContainText("Game · Outpost Dash");
  await tap("Levels");
  await expect(page.locator(".scriptTitle")).toContainText("Level · Launch district");
});

test("canvas shortcuts edit numbered copies, respect text editing and stop play", async ({
  page,
}) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  const press = (key: string) => page.keyboard.press(key);
  const title = page.locator(".inspector h2");
  await page.goto("/?classic=1&starter=outpost");
  await b("Security Bot").click();
  await b("Security Bot 2").click();
  await press("ControlOrMeta+d");
  await expect(title).toHaveText("Security Bot 4");
  const x = page.getByLabel("X", { exact: true });
  const initial = Number(await x.inputValue());
  await press("Shift+ArrowRight");
  await expect(x).toHaveValue(String(initial + 10));
  await press("ControlOrMeta+z");
  await expect(x).toHaveValue(String(initial));
  await press("ControlOrMeta+Shift+z");
  await expect(x).toHaveValue(String(initial + 10));
  await press("ControlOrMeta+c");
  await press("ControlOrMeta+v");
  await expect(title).toHaveText("Security Bot 5");
  await press("Delete");
  await expect(title).toHaveCount(0);
  await b("Security Bot").click();
  await press("2");
  const script = page.locator(".cm-content");
  await script.click();
  await press("ControlOrMeta+a");
  await page.keyboard.insertText('def on_start(self):\n    log("1234")');
  await press("End");
  await press("1");
  await press("Backspace");
  await expect(script).toBeVisible();
  await press("ControlOrMeta+Enter");
  await expect(page.locator(".hud")).toContainText("HP 4");
  await press("Escape");
  await expect(page.locator(".player")).toHaveCount(0);
  await b("Canvas").click();
  await press("g");
  await expect(b("Snap to grid")).toHaveAttribute("aria-pressed", "true");
  await press("3");
  await b("Duplicate frame").click();
  await press("ControlOrMeta+z");
  await expect(b("Redo stroke")).toBeEnabled();
  await press("ControlOrMeta+s");
  await expect(b("Canvas")).toHaveAttribute("aria-pressed", "true");
});
