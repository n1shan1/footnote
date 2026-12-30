import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { afterAll, expect, it } from "vitest";
import type { Database } from "@/lib/database.types";

const client = (key: string) => createClient<Database>(process.env.SUPABASE_URL!, process.env[key]!, { auth: { persistSession: false } });
const admin = client("SUPABASE_SECRET_KEY");
const names = [randomUUID(), randomUUID()];
afterAll(async () => { await admin.from("ai_use").delete().in("client", names).throwOnError(); });
const NO_LIMIT = 1e9;
const begin = async (more = {}) =>
  (await admin.rpc("begin_ai_use", { p_client: names[0], p_reserve: 100, p_client_limit: NO_LIMIT, p_day_limit: NO_LIMIT, p_month_cap: 1e12, ...more }).single().throwOnError()).data;

it("stops at each limit, even when requests arrive together", async () => {
  const many = await Promise.all(Array.from({ length: 6 }, () => begin({ p_client_limit: 4 })));
  expect(many.map((r) => r.refused).sort()).toEqual(["client", "client", null, null, null, null]);
  expect((await begin({ p_client: names[1], p_client_limit: 4 })).refused).toBeNull();
  expect((await begin({ p_day_limit: 1 })).refused).toBe("day");
  expect((await begin({ p_month_cap: 450 })).refused).toBe("month");
});
it("swaps the amount set aside for the real cost", async () => {
  const { id } = await begin();
  await admin.rpc("finish_ai_use", { p_id: id, p_cost: 7 }).throwOnError();
  expect((await admin.from("ai_use").select("cost_micros").eq("id", id).single().throwOnError()).data.cost_micros).toBe(7);
});
it("is closed to everyone but the server", async () => {
  const visitor = client("SUPABASE_PUBLISHABLE_KEY");
  expect((await visitor.from("ai_use").select("*")).error?.code).toBe("42501");
  expect((await visitor.rpc("finish_ai_use", { p_id: 1, p_cost: 0 })).error?.code).toBe("42501");
});
