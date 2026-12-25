import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  timeout: 15000,
  projects: [
    { name: "móvil", use: { viewport: { width: 390, height: 844 } } },
    { name: "escritorio", use: { viewport: { width: 1366, height: 860 } } },
  ],
  use: {
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
    timezoneId: "America/Argentina/Buenos_Aires",
  },
});
