import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { expect, test } from "@playwright/test";

test("a Pages fallback cannot replace a working offline build", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "Playwright service worker control requires Chromium");
  const worker = await readFile("scripts/service-worker.js", "utf8");
  const digest = (s: string) => "sha256-" + createHash("sha256").update(s).digest("base64");
  const html = "<title>Studio</title>",
    js = "console.log('ready')";
  const files = JSON.stringify({ "/": digest(html), "/app.js": digest(js) });
  let phase = "original";
  // A real local origin lets the worker itself encounter the rollout, even when
  // the browser automation cannot intercept a service worker's own requests.
  const server = createServer((req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (req.url === "/sw.js") {
      res.setHeader("Content-Type", "application/javascript");
      res.end("const version='game-studio-" + phase + "'\nconst files=" + files + "\n" + worker);
    } else if (req.url === "/app.js" && phase !== "partial") {
      res.setHeader("Content-Type", "application/javascript");
      res.end(js);
    } else {
      res.setHeader("Content-Type", "text/html");
      res.end(html);
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const addr = server.address();
    if (!addr || typeof addr === "string") throw Error("Missing server address");
    await page.goto("http://127.0.0.1:" + addr.port);
    await page.evaluate(async () => {
      await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
    });
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    const update = () =>
      page.evaluate(async () => {
        const registration = await navigator.serviceWorker.ready;
        const result = new Promise<string>((resolve) => {
          registration.addEventListener(
            "updatefound",
            () => {
              const next = registration.installing!;
              next.addEventListener("statechange", () => {
                if (next.state === "redundant" || next.state === "installed") resolve(next.state);
              });
            },
            { once: true },
          );
        });
        await registration.update();
        return result;
      });
    phase = "partial";
    expect(await update()).toBe("redundant");
    expect(await page.evaluate(async () => (await fetch("/app.js")).text())).toBe(js);
    phase = "complete";
    expect(await update()).toBe("installed");
  } finally {
    server.close();
    server.closeAllConnections();
  }
});
