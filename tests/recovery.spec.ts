import { expect, test } from "@playwright/test";

test("older fractional positions reopen on the pixel grid without replacing the original", async ({
  page,
}) => {
  await page.goto("/?starter=outpost");
  const saved = page.locator(".gameTitle small");
  await expect(saved).toHaveText("Saved in this browser");
  const coordinate = (write?: number) =>
    page.evaluate(async (value) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open("studio-projects");
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      try {
        return await new Promise<number>((resolve, reject) => {
          const tx = db.transaction("projects", "readwrite");
          const store = tx.objectStore("projects");
          const request = store.get("playtest_outpost");
          tx.onabort = () => reject(tx.error);
          request.onsuccess = () => {
            const revision = request.result;
            const bot = revision.game.levels[0].items.find(
              (item: { object: string }) => item.object === "SecurityBot",
            );
            if (value !== undefined) {
              bot.x = value;
              store.put(revision, revision.game.id);
            }
            tx.oncomplete = () => resolve(bot.x);
          };
        });
      } finally {
        db.close();
      }
    }, write);
  await coordinate(284.75);
  await page.reload();
  await expect(saved).toHaveText("Saved in this browser");
  expect(await coordinate()).toEqual(284.75);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("Open level Launch district").click();
  await button("Inspect Security Bot 1 in Launch district").click();
  const x = page.getByLabel("X", { exact: true });
  await expect(x).toHaveValue("285");
  await x.fill("286");
  await x.press("Enter");
  await expect.poll(() => coordinate()).toBe(286);
});
