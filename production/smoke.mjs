import assert from "node:assert/strict";
import { expect, webkit } from "@playwright/test";

const origin = "https://gamecreator.joshduck.com";
const root = await fetch(origin, { redirect: "manual" });
assert.equal(root.status, 302);
assert.match(root.headers.get("cache-control") ?? "", /\bno-store\b/);
const path = root.headers.get("location");
assert.match(path ?? "", /^\/v[1-9]\d*\/$/);
const url = origin + path;
const receipt = await fetch(`${url}release.json`, { redirect: "error" });
assert.equal(receipt.status, 200);
const info = await receipt.json();
assert.equal(info.version, path.slice(1, -1));
console.log("HTTPS root 302 no-store", url, info);
const short = await fetch(url.slice(0, -1), { redirect: "manual" });
assert.equal(short.status, 302);
assert.equal(short.headers.get("location"), path);
assert.equal((await fetch(`${origin}/v1/`, { redirect: "error" })).status, 200);

const browser = await webkit.launch();
try {
  const context = await browser.newContext({
    viewport: { width: 1024, height: 768 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  page.on("pageerror", (error) => console.error(error.message));
  const button = (name) => page.getByRole("button", { name, exact: true });
  async function play() {
    await button("Play level").tap();
    await expect(page.locator(".hud")).toBeVisible({ timeout: 15000 });
    await button("Stop").tap();
    await expect(button("Play level")).toBeVisible();
  }
  await page.goto(url);
  await play();
  console.log("Online play and stop passed");
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 45000 });
  assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.ready).scope), url);
  await context.setOffline(true);
  await page.reload();
  assert.equal(await page.evaluate(() => navigator.onLine), false);
  await play();
  console.log("Offline touch WebKit reload, play and stop passed");
} finally {
  await browser.close();
}
