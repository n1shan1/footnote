import { defineConfig } from "@playwright/test";

const PORT = 3120;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  use: { baseURL: `http://localhost:${PORT}`, actionTimeout: 10_000, trace: "retain-on-failure" },
  webServer: {
    command: `npm run start -- --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    env: { DEMO_START_LIMIT: "100000", SEARCH_LIMIT: "100000", MODEL_PROVIDER: "scripted", ANSWERS_PER_VISITOR: "100000", ANSWERS_PER_DAY: "100000" },
  },
});
