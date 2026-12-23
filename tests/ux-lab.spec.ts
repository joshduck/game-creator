import { expect, type Page, test } from "@playwright/test";

const paths: Record<string, string[]> = {
  "1A": ["Patrol", "Bounce"],
  "1B": ["Patrol", "On touch", "Bounce"],
  "2A": ["Movement", "Patrol", "On touch", "Bounce"],
  "2B": ["Patrol", "Bounce"],
  "3A": ["Slime 1 Movement", "Patrol", "Slime 1 On touch", "Bounce"],
  "3B": ["Patrol", "When the cat touches me", "Bounce"],
  "4A": ["Patrol", "Bounce"],
  "4B": ["Slime 1", "Patrol", "On touch", "Bounce", "Run again"],
  "5A": ["Next", "Patrol", "Next", "Bounce", "Next", "Next"],
  "5B": ["Bouncy guard"],
};
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
async function press(page: Page, name: string) {
  const target = button(page, name);
  if (await page.evaluate(() => navigator.maxTouchPoints)) await target.tap();
  else await target.click();
}
for (const [id, steps] of Object.entries(paths)) {
  test(`Studio Lab ${id} edits behaviours and plays`, async ({ page }, info) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`/ux/#${id}`);
    await expect(page.locator(".editorNav [aria-current]")).toContainText(id);
    await page.screenshot({ path: info.outputPath("demo.png") });
    for (const step of steps) await press(page, step);
    await press(page, "Test task");
    await expect(page.locator(".progress .lucide-check")).toHaveCount(2);
    await press(page, "Close");
    await press(page, id === "5A" ? "Play game" : "Play");
    await expect(page.locator(".hud")).toContainText("Shields 3");
    await press(page, "jump");
    await press(page, "Stop");
    await press(page, "Test task");
    await expect(page.locator(".progress .lucide-check")).toHaveCount(3);
    expect(errors).toEqual([]);
  });
}
test("Studio Lab navigation, ratings and projects are independent", async ({ page }, info) => {
  await page.goto("/ux/");
  await page.screenshot({ path: info.outputPath("gallery.png") });
  // The gallery thumbnails also contain Patrol. Wait for the actual
  // editor after each hash change before checking this demo's controls.
  await page.getByRole("link", { name: "Open Side panels" }).click();
  await expect(page.locator(".editorNav [aria-current]")).toContainText("Side panels");
  await press(page, "Patrol");
  await press(page, "Favourite Side panels");
  await press(page, "Rate");
  await press(page, "5 stars");
  await page.locator(".modal textarea").fill("I found Patrol easily");
  await press(page, "Save rating");
  await page.getByRole("link", { name: /Bottom dock/ }).click();
  await expect(page.locator(".editorNav [aria-current]")).toContainText("Bottom dock");
  await expect(button(page, "Patrol")).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("link", { name: "All demos" }).click();
  await page.getByRole("link", { name: /Compare/ }).click();
  await page.reload();
  await expect(page.locator(".compareRow").first()).toContainText("I found Patrol easily");
  await page.getByRole("link", { name: "Open Side panels" }).click();
  await expect(page.locator(".editorNav [aria-current]")).toContainText("Side panels");
  await expect(button(page, "Patrol")).toHaveAttribute("aria-pressed", "true");
  await press(page, "Reset");
  await press(page, "Reset demo");
  await expect(button(page, "Patrol")).toHaveAttribute("aria-pressed", "false");
  await press(page, "Undo");
  await expect(button(page, "Patrol")).toHaveAttribute("aria-pressed", "true");
});
test("Studio Lab tap placement, object tools, Python and portrait", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto("/ux/#2B");
  await press(page, "Add object");
  await press(page, "Spring");
  const canvas = page.getByLabel("Island Run map");
  await canvas.click({ position: { x: 140, y: 130 } });
  await press(page, "Object tools for Spring 1");
  await press(page, "Duplicate");
  await press(page, "Object tools for Spring 2");
  await press(page, "Move by tap");
  await canvas.click({ position: { x: 540, y: 90 } });
  await press(page, "Change backdrop");
  await press(page, "Tundra");
  await press(page, "Edit Python");
  await press(page, "on_start");
  await press(page, "Save & play");
  await expect(page.getByRole("status")).toHaveText("Ready to run!", { timeout: 12000 });
  await press(page, "Stop");
  await expect(button(page, "Object tools for Spring 2")).toBeVisible();
});

test("Studio Lab freezes the tapped object for editing", async ({ page }) => {
  await page.goto("/ux/#4B");
  await expect(button(page, "Simulator jump")).toBeEnabled();
  const map = page.getByLabel("Live game");
  const box = await map.boundingBox();
  if (!box) throw Error("Missing simulator");
  const position = { x: (box.width * 94) / 384, y: (box.height * 110) / 216 };
  if (await page.evaluate(() => navigator.maxTouchPoints)) await map.tap({ position });
  else await map.click({ position });
  await expect(button(page, "Object tools for Star 1")).toBeVisible();
  await expect(button(page, "Simulator jump")).toBeDisabled();
  await press(page, "On touch");
  await expect(button(page, "Collect")).toHaveAttribute("aria-pressed", "true");
  await press(page, "Bounce");
  await press(page, "Run again");
  await expect(button(page, "Simulator jump")).toBeEnabled();
  await press(page, "Star 1");
  await expect(button(page, "Bounce")).toHaveAttribute("aria-pressed", "true");
});

test("Studio Lab can stop a playtest when sound is unavailable", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    class UnavailableAudio {
      state = "suspended";
      resume() {
        return Promise.reject(new DOMException("Output unavailable", "InvalidStateError"));
      }
      close() {
        return Promise.reject(new DOMException("Output closed", "InvalidStateError"));
      }
    }
    Object.defineProperty(window, "AudioContext", { value: UnavailableAudio });
  });
  await page.goto("/ux/#3B");
  await press(page, "Play");
  await expect(page.locator(".hud")).toContainText("Shields 3");
  await press(page, "jump");
  await press(page, "Stop");
  await press(page, "Patrol");
  await expect(button(page, "Patrol")).toHaveAttribute("aria-pressed", "true");
  expect(errors).toEqual([]);
});
