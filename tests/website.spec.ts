import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { strFromU8, unzipSync } from "fflate";
import { writeScript } from "./code";

test("website ZIP plays from the root or a nested folder with no editor or external files", async ({
  page,
  context,
  isMobile,
}) => {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/?starter=outpost");
  await button("Edit Code").click();
  await writeScript(
    page,
    'def on_start(self):\n    self.bag = [20, 22]\n    self.inventory = {"coins": sum(self.bag)}\n    game.cells = self.inventory["coins"]\n    show_message("</script> & 🔑")',
  );
  await button("Files").click();
  await expect(button("Export website")).toHaveAccessibleDescription(/ZIP/);
  const pending = page.waitForEvent("download");
  if (isMobile) await button("Export website").tap();
  else await button("Export website").click();
  const download = await pending;
  expect(download.suggestedFilename()).toMatch(/^Outpost[ _]Dash-website\.zip$/);
  await expect(page.getByRole("dialog")).toContainText("index.html");
  const path = await download.path();
  const contents = unzipSync(await readFile(path));
  expect(Object.keys(contents)).toEqual(["index.html"]);
  const entry = contents["index.html"];
  if (!entry) throw Error("Missing home page");
  const html = strFromU8(entry);
  expect(html).toContain("<!doctype html>");
  const game = await context.newPage();
  const requests: string[] = [];
  await game.route(/^https?:/, async (route) => {
    const url = route.request().url();
    requests.push(url);
    if (route.request().isNavigationRequest())
      await route.fulfill({ contentType: "text/html; charset=utf-8", body: html });
    else await route.abort();
  });
  const urls = ["https://play.example/", "https://play.example/games/outpost/"];
  for (const url of urls) {
    await game.goto(url);
    await expect(game).toHaveTitle("Outpost Dash");
    await expect(game.locator(".editor")).toHaveCount(0);
    await expect(game.locator(".player")).toHaveCount(0);
    await game.getByRole("button", { name: "Play game" }).click();
    await expect(game.locator(".hud")).toContainText("⚡ 42", { timeout: 9000 });
    await expect(game.locator(".gameMessage")).toHaveText("</script> & 🔑");
    await game.keyboard.down("ArrowRight");
    await expect(game.locator(".hud")).toContainText("⚡ 43");
    await game.keyboard.up("ArrowRight");
    await expect(game.getByText("What happened?")).toHaveCount(0);
    await game.getByRole("button", { name: "Pause" }).click();
    await expect(game.locator(".historyPanel")).toHaveCount(0);
    await game.getByRole("button", { name: "Resume", exact: true }).first().click();
  }
  expect(requests).toEqual(urls);
  await page.getByLabel("Import project").setInputFiles({
    name: "game-website.zip",
    mimeType: "application/zip",
    buffer: await readFile(path),
  });
  await expect(page.getByRole("alert")).toContainText("That file is for playing");
  await button("Close").click();
  await expect(page.locator(".cm-content")).toContainText('game.cells = self.inventory["coins"]');
});

test("a missing player gives a retry and leaves editable backups available", async ({ page }) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await page.evaluate(() => {
    const fetchPlayer = window.fetch;
    window.fetch = (input, init) =>
      typeof input === "string" && new URL(input, location.href).pathname === "/bin/player.txt"
        ? Promise.resolve(new Response("Missing", { status: 503 }))
        : fetchPlayer(input, init);
  });
  await b("Files").click();
  await b("Export website").click();
  await expect(page.getByRole("alert")).toContainText("Export project");
  await expect(b("Export website")).toBeEnabled();
  const pending = page.waitForEvent("download");
  await b("Export project").click();
  expect((await pending).suggestedFilename()).toMatch(/\.gamestudio$/);
  await expect(page.getByRole("alert")).toHaveCount(0);
});
