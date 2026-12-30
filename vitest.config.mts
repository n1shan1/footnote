import { fileURLToPath } from "node:url";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

export default defineConfig(({ mode }) => ({
  resolve: { alias: {
    "@": fileURLToPath(new URL("./src", import.meta.url)),
    // Next.js provides this check. Outside it there is no browser bundle to protect.
    "server-only": fileURLToPath(new URL("./tests/server-only.ts", import.meta.url)),
  } },
  test: {
    include: ["tests/**/*.test.ts"], globalSetup: "tests/index-samples.ts",
    // Tests use the free model inside Supabase, and never see the NVIDIA key.
    env: { ...loadEnv(mode, process.cwd(), ["SUPABASE_", "EMBED_"]), EMBED_PROVIDER: "supabase" },
  },
}));
