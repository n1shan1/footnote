import { expect, it } from "vitest";
import { checkSettings } from "@/lib/settings";

const good = { SUPABASE_URL: "https://x.supabase.co", SUPABASE_SECRET_KEY: "sb_secret_x", SUPABASE_PUBLISHABLE_KEY: "sb_publishable_x", EMBED_PROVIDER: "supabase", EMBED_KEY: "x".repeat(24), MODEL_PROVIDER: "claude", ANTHROPIC_API_KEY: "x", CLIENT_IP_HEADER: "x-real-ip", NODE_ENV: "production", RAZORPAY_KEY_ID: "rzp_live_x", RAZORPAY_KEY_SECRET: "x", RAZORPAY_WEBHOOK_SECRET: "x", EMAIL_LINKS: "on" };

it("accepts a full set of settings", () => expect(checkSettings(good)).toEqual({ problems: [], warnings: [] }));
it("stops the server for settings that are missing, unsafe or wrong", () => {
  expect(checkSettings({}).problems).toHaveLength(4);
  expect(checkSettings({ EMBED_PROVIDER: "nim" }).problems).toHaveLength(3); // It needs no EMBED_KEY.
  for (const bad of [{ SUPABASE_PUBLISHABLE_KEY: "sb_secret_y" }, { EMBED_KEY: "short" }, { AI_MONTHLY_CAP_USD: "ten" }, { MODEL_PROVIDER: "other" }, { EMBED_PROVIDER: "other" }, { NVIDIA_BASE_URL: "localhost:8000" }, { RAZORPAY_KEY_SECRET: "" }, { RAZORPAY_KEY_ID: "sb_x" }, { EMAIL_LINKS: "yes" }]) expect(checkSettings({ ...good, ...bad }).problems).toHaveLength(1);
});
it("only warns about settings that may be intended", () => {
  for (const odd of [{ MODEL_PROVIDER: "scripted" }, { ANTHROPIC_API_KEY: "" }, { CLIENT_IP_HEADER: "" }, { RAZORPAY_KEY_ID: "", RAZORPAY_KEY_SECRET: "" }, { RAZORPAY_WEBHOOK_SECRET: "" }, { EMAIL_LINKS: "" }]) expect(checkSettings({ ...good, ...odd })).toMatchObject({ problems: [], warnings: [expect.any(String)] });
});
it("names what stops working without an NVIDIA key, and says that a free key isn't for a public site", () => {
  const nim = { ...good, NODE_ENV: "development", EMBED_PROVIDER: "nim", EMBED_KEY: "", MODEL_PROVIDER: "" };
  expect(checkSettings(nim)).toEqual({ problems: [], warnings: ["NVIDIA_API_KEY is empty, so these won't work: search by meaning and uploads, written answers."] });
  expect(checkSettings({ ...nim, NVIDIA_API_KEY: "nvapi-x" })).toEqual({ problems: [], warnings: [] });
  expect(checkSettings({ ...nim, NVIDIA_API_KEY: "nvapi-x", NODE_ENV: "production" }).warnings).toEqual([expect.stringContaining("not for a public site")]);
  expect(checkSettings({ ...nim, NVIDIA_BASE_URL: "http://10.0.0.5:8000/v1", NODE_ENV: "production" }).warnings).toEqual([]);
});
