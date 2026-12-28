import { defineConfig } from "@playwright/test";

// Design checks use current sources. Production checks must always start a
// fresh preview of the artifact that will be deployed.
const dev = process.env.STUDIO_DEV === "1";
const port = dev ? 5174 : 4173;
const baseURL = "http://localhost:" + port;
export default defineConfig({
  testDir: "tests",
  webServer: {
    command: dev
      ? "npm run dev -- --port 5174 --strictPort --bypass-lock"
      : "npm run preview -- --port 4173 --strictPort --bypass-lock",
    url: baseURL,
  },
  timeout: 50_000,
  use: { baseURL, trace: dev ? "off" : "retain-on-failure", screenshot: "only-on-failure" },
  projects: [
    {
      name: "desktop",
      use: {
        browserName: "chromium",
        launchOptions: { executablePath: process.env.CHROMIUM_PATH },
      },
    },
    {
      name: "tablet",
      use: {
        browserName: "webkit",
        hasTouch: true,
        isMobile: true,
        viewport: { width: 1024, height: 768 },
      },
    },
  ],
});
