import { expect, test } from "@playwright/test";

// Give the worker ample real time, while the game sees exactly 15 frames in
// half a simulated second. The first key event requires a Python round trip.
test("a Python player covers 60 pixels in half a second on a 30 Hz display", {
  tag: ["@stack"],
}, async ({ page }) => {
  const press = (name: string) => page.getByRole("button", { name, exact: true }).click();
  await page.addInitScript(() => {
    const request = window.requestAnimationFrame.bind(window);
    let frozen = 0;
    window.requestAnimationFrame = (callback) =>
      request((now) => {
        if (!document.documentElement.hasAttribute("data-frames")) frozen = now;
        callback(frozen + (Number(document.documentElement.dataset.frames ?? 0) * 1000) / 30);
      });
  });
  await page.goto("/");
  await press("Open level Sunny Meadow");
  await press("Inspect Cat 1 in Sunny Meadow");
  await press("Edit Type Code");
  await press("Edit as Python");
  await press("Play level");
  await expect(page.locator(".hud")).toContainText("Shields 3", { timeout: 10000 });
  await page.evaluate(async () => {
    const frames = document.documentElement.dataset;
    const wait = () =>
      new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 95)));
    await new Promise((resolve) => setTimeout(resolve, 800));
    frames.frames = "0";
    await wait();
    const args = { key: "ArrowRight", code: "ArrowRight" };
    window.dispatchEvent(new KeyboardEvent("keydown", args));
    for (let i = 1; i <= 15; i++) {
      frames.frames = String(i);
      await wait();
    }
    window.dispatchEvent(new KeyboardEvent("keyup", args));
    // Allow the final Python command to take effect.
    frames.frames = "16";
    await wait();
  });
  await press("Replay");
  await page.locator(".eventRow").filter({ hasText: "Cat released right" }).first().click();
  await page.getByLabel("Replay time").press("End");
  const position = page
    .getByLabel("Recorded properties")
    .locator("dl > div")
    .filter({
      has: page.locator("dt", { hasText: /^x$/ }),
    });
  const distance = Number(await position.locator("dd").innerText()) - 48;
  expect(Math.abs(distance - 60)).toBeLessThanOrEqual(4);
});
