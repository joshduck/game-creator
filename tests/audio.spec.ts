import { expect, test } from "@playwright/test";

test("Stop never starts audio, denied playback can retry, and replay stays usable", async ({
  page,
  isMobile,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    class TestAudioContext {
      state = "suspended";
      async resume() {
        sessionStorage.setItem("resumes", String(Number(sessionStorage.getItem("resumes")) + 1));
        throw new DOMException("Audio unavailable", "InvalidStateError");
      }
      async close() {
        sessionStorage.setItem("closed", "yes");
        throw new DOMException("Audio already closed", "InvalidStateError");
      }
    }
    Object.defineProperty(window, "AudioContext", { value: TestAudioContext });
  });
  const press = (name: string) => {
    const button = page.getByRole("button", { name, exact: true });
    return isMobile ? button.tap() : button.click();
  };
  const play = async () => {
    await press("Play level");
    await expect(page.locator(".hud")).toContainText("⚡ 0");
  };
  const attempts = () => page.evaluate(() => Number(sessionStorage.getItem("resumes")));
  await page.goto("/?starter=outpost");
  await play();
  await press("Stop");
  expect(await attempts()).toBe(0);
  await play();
  await press("Pause");
  await press("Resume");
  expect(await attempts()).toBe(2);
  await press("Stop");
  await press("Replay");
  await expect(page.locator(".replayStage")).toBeVisible();
  await press("Close editor");
  expect(await attempts()).toBe(2);
  expect(await page.evaluate(() => sessionStorage.getItem("closed"))).toBe("yes");
  expect(errors).toEqual([]);
});
