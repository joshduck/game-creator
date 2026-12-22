import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  webServer: {
    command: "npm run preview -- --port 4173 --strictPort --bypass-lock",
    url: "http://localhost:4173",
  },
  use: { baseURL: "http://localhost:4173", trace: "retain-on-failure", screenshot: "on" },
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
        browserName: process.env.CHROMIUM_PATH && !process.env.CI ? "chromium" : "webkit",
        launchOptions: { executablePath: process.env.CI ? undefined : process.env.CHROMIUM_PATH },
        hasTouch: true,
        isMobile: true,
        viewport: { width: 1024, height: 768 },
      },
    },
  ],
});
