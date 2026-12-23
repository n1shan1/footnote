import { expect, it } from "vitest";
import { checkSettings } from "@/lib/settings";

const good = { SUPABASE_URL: "https://x.supabase.co", SUPABASE_SECRET_KEY: "sb_secret_x", SUPABASE_PUBLISHABLE_KEY: "sb_publishable_x", EMBED_KEY: "x".repeat(24), MODEL_PROVIDER: "claude", ANTHROPIC_API_KEY: "x", CLIENT_IP_HEADER: "x-real-ip", NODE_ENV: "production" };

it("accepts a full set of settings", () => expect(checkSettings(good)).toEqual({ problems: [], warnings: [] }));
it("stops the server for settings that are missing, unsafe or wrong", () => {
  expect(checkSettings({}).problems).toHaveLength(4);
  for (const bad of [{ SUPABASE_PUBLISHABLE_KEY: "sb_secret_y" }, { EMBED_KEY: "short" }, { AI_MONTHLY_CAP_USD: "ten" }, { MODEL_PROVIDER: "other" }]) expect(checkSettings({ ...good, ...bad }).problems).toHaveLength(1);
});
it("only warns about settings that may be intended", () => {
  for (const odd of [{ MODEL_PROVIDER: "scripted" }, { ANTHROPIC_API_KEY: "" }, { CLIENT_IP_HEADER: "" }]) expect(checkSettings({ ...good, ...odd })).toMatchObject({ problems: [], warnings: [expect.any(String)] });
});
