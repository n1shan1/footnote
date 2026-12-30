import { defineConfig } from "@playwright/test";

const PORT = 3120;
/** The same build, connected to a pretend NVIDIA in e2e/pretend-nim.ts. No test uses the real one. */
export const NIM_PORT = 3121;
const PRETEND_PORT = 3122;

const limits = { DEMO_START_LIMIT: "100000", SEARCH_LIMIT: "100000", ANSWERS_PER_VISITOR: "100000", ANSWERS_PER_DAY: "100000" };

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  use: { baseURL: `http://localhost:${PORT}`, actionTimeout: 10_000, trace: "retain-on-failure" },
  globalSetup: "./tests/index-samples.ts",
  webServer: [
    {
      command: `npm run start -- --port ${PORT}`,
      url: `http://localhost:${PORT}`,
      env: { ...limits, MODEL_PROVIDER: "scripted", EMBED_PROVIDER: "supabase", NVIDIA_API_KEY: "" },
    },
    { command: `node e2e/pretend-nim.ts ${PRETEND_PORT}`, url: `http://localhost:${PRETEND_PORT}` },
    {
      command: `npm run start -- --port ${NIM_PORT}`,
      url: `http://localhost:${NIM_PORT}`,
      env: { ...limits, MODEL_PROVIDER: "nim", EMBED_PROVIDER: "nim", NVIDIA_API_KEY: "nvapi-pretend", NVIDIA_BASE_URL: `http://localhost:${PRETEND_PORT}/v1`, NVIDIA_EMBED_MODEL: "pretend/embed", NVIDIA_CHAT_MODEL: "pretend/chat" },
    },
  ],
});
